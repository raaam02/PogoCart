"use server";

import {
  addToCart, availablePayments, cancelOrder, CheckoutError, checkoutInput, getOrder, getPaymentProvider, isDemo, placeOrder, restoreCart, setPaymentSession, setQuantity,
} from "@pogocart/core";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCartId, setCartId } from "@/server/cart";
import { getDb } from "@/server/db";
import { getBaseUrl } from "@/server/env";
import { notify } from "@/server/orders";
import { getUser } from "@/server/session";
import { config } from "@/store-config";

export async function addItem(variantId: string): Promise<{ error?: string }> {
  try {
    await setCartId(await addToCart(await getDb(), await getCartId(), z.uuid().parse(variantId)));
  } catch (error) {
    return { error: (error as Error).message };
  }
  refresh();
  return {};
}

export async function changeQuantity(variantId: string, quantity: number): Promise<void> {
  const cartId = await getCartId();
  if (cartId) await setQuantity(await getDb(), cartId, z.uuid().parse(variantId), z.int().min(0).max(999).parse(quantity));
  refresh();
}

export interface CheckoutState { error?: string; fields?: Record<string, string>; values?: Record<string, string> }

export async function checkout(_state: CheckoutState, form: FormData): Promise<CheckoutState> {
  const values = Object.fromEntries([...form].flatMap(([key, value]) => (typeof value === "string" && !key.startsWith("$") ? [[key, value]] : [])));
  const customer = checkoutInput(config).safeParse(values);
  if (!customer.success) {
    const fields = Object.fromEntries(customer.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
    return { error: "Please check the highlighted fields.", fields, values };
  }
  const paymentMethod = availablePayments(config, isDemo()).find((method) => method === values.payment);
  if (!paymentMethod) return { error: "Choose how you'd like to pay.", values };
  const cartId = await getCartId();
  if (!cartId) return { error: "Your cart is empty", values };

  const db = await getDb();
  const user = await getUser();
  let order;
  try {
    order = await placeOrder(db, config, { cartId, customer: customer.data, userId: user?.id ?? null, paymentMethod });
  } catch (error) {
    if (error instanceof CheckoutError) return { error: error.message, values };
    console.error("Checkout failed", error);
    return { error: "Something went wrong and you were not charged. Please try again.", values };
  }

  // The header keeps its cart between pages, so tell it that the cart is now empty.
  revalidatePath("/", "layout");

  if (paymentMethod !== "stripe") {
    await notify(order.id, "confirmed");
    redirect(`/order/${order.id}?placed=1`);
  }
  let url: string;
  try {
    const session = await getPaymentProvider()!.createSession(order, await getBaseUrl());
    await setPaymentSession(db, order.id, session.id);
    url = session.url;
  } catch (error) {
    console.error("Could not open the payment page", error);
    await cancelOrder(db, order.id, ["pending"]);
    await restoreCart(db, cartId, order.items);
    return { error: "The payment page could not be opened. Your cart is safe, so please try again.", values };
  }
  redirect(url);
}

/** Reopens the payment page of an unfinished order. */
export async function resumePayment(orderId: string): Promise<void> {
  const order = await getOrder(await getDb(), orderId);
  const url = order?.status === "pending" && order.paymentSessionId ? await getPaymentProvider()?.resumeUrl(order.paymentSessionId) : null;
  redirect(url ?? `/order/${orderId}`);
}

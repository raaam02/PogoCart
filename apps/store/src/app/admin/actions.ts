"use server";

import { deleteCategory, deliverOrder, logActivity, ROLES, saveCategory, saveProduct, schema, shipOrder, type ProductInput, type Role } from "@pogocart/core";
import { count, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/server/db";
import { cancelAndRefund, notify, refundOrder } from "@/server/orders";
import { requirePermission } from "@/server/session";

export type ActionResult = { error?: string; message?: string };
const id = z.uuid();

function explain(error: unknown): string {
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? "Please check the form";
  // Database errors contain SQL, which is no help to staff.
  if (error instanceof Error && !error.message.startsWith("Failed query")) return error.message;
  console.error(error);
  return "That didn't work. Please try again.";
}

const TOO_LATE = { error: "This order changed in the meantime. Here is its latest state." };

export async function ship(orderId: string, tracking: string): Promise<ActionResult> {
  try {
    const user = await requirePermission("orders:write");
    const db = await getDb();
    const order = await shipOrder(db, id.parse(orderId), tracking.trim().slice(0, 200) || null);
    refresh();
    if (!order) return TOO_LATE;
    await logActivity(db, user, "Shipped", `Order #${order.number}`);
    await notify(order.id, "shipped");
    return { message: "Marked as shipped" };
  } catch (error) {
    return { error: explain(error) };
  }
}

export async function deliver(orderId: string): Promise<ActionResult> {
  try {
    const user = await requirePermission("orders:write");
    const db = await getDb();
    const order = await deliverOrder(db, id.parse(orderId));
    refresh();
    if (!order) return TOO_LATE;
    await logActivity(db, user, "Delivered", `Order #${order.number}`);
    return { message: "Marked as delivered" };
  } catch (error) {
    return { error: explain(error) };
  }
}

export async function cancel(orderId: string): Promise<ActionResult> {
  try {
    const user = await requirePermission("orders:write");
    const result = await cancelAndRefund(id.parse(orderId));
    refresh();
    if (!result) return TOO_LATE;
    await logActivity(await getDb(), user, result.refundError ? "Cancelled, refund failed" : "Cancelled", `Order #${result.number}`);
    return result.refundError ? { error: `Cancelled and restocked, but the refund failed: ${result.refundError}` } : { message: "Cancelled and restocked" };
  } catch (error) {
    return { error: explain(error) };
  }
}

export async function retryRefund(orderId: string): Promise<ActionResult> {
  try {
    const user = await requirePermission("orders:write");
    const error = await refundOrder(id.parse(orderId));
    refresh();
    if (error) return { error };
    await logActivity(await getDb(), user, "Refunded", `Order ${orderId}`);
    return { message: "Refunded" };
  } catch (error) {
    return { error: explain(error) };
  }
}

export async function saveProductAction(productId: string | null, input: ProductInput): Promise<ActionResult> {
  let saved;
  try {
    const user = await requirePermission("products:write");
    const db = await getDb();
    saved = await saveProduct(db, productId && id.parse(productId), input);
    await logActivity(db, user, productId ? "Edited product" : "Added product", input.name);
  } catch (error) {
    return { error: explain(error) };
  }
  // Reloads the form with the stored values, so the next stock change starts from fresh numbers.
  redirect(`/admin/products/${saved.id}?saved=${Date.now()}`);
}

export async function addCategory(_state: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const user = await requirePermission("products:write");
    const db = await getDb();
    const { name } = await saveCategory(db, z.string().max(60).parse(form.get("name")));
    await logActivity(db, user, "Added category", name);
    refresh();
    return { message: `Added ${name}` };
  } catch (error) {
    return { error: explain(error) };
  }
}

export async function removeCategory(categoryId: string, name: string): Promise<ActionResult> {
  try {
    const user = await requirePermission("products:write");
    const db = await getDb();
    await deleteCategory(db, id.parse(categoryId));
    await logActivity(db, user, "Deleted category", name);
    refresh();
    return { message: `Deleted ${name}` };
  } catch (error) {
    return { error: explain(error) };
  }
}

export async function setRole(userId: string, role: Role): Promise<ActionResult> {
  try {
    const actor = await requirePermission("team:write");
    const next = z.enum(ROLES).parse(role);
    const db = await getDb();
    const target = await db.transaction(async (tx) => {
      // Locks every owner row, so two owners cannot demote each other at the same moment.
      await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.role, "owner")).for("update");
      const [changed] = await tx.update(schema.user).set({ role: next }).where(eq(schema.user.id, userId)).returning();
      const [owners] = await tx.select({ n: count() }).from(schema.user).where(eq(schema.user.role, "owner"));
      if (!owners?.n) throw new Error("A store needs at least one owner. Make someone else an owner first.");
      return changed;
    });
    if (target) await logActivity(db, actor, `Changed role to ${next}`, target.name);
    refresh();
    return { message: "Role updated" };
  } catch (error) {
    return { error: explain(error) };
  }
}

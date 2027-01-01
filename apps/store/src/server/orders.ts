import "server-only";
import { cancelOrder, getOrder, getPaymentProvider, logActivity, markPaid, markRefunded, newOrderEmail, orderEmail, sendEmail, type PaymentEvent } from "@pogocart/core";
import { config } from "@/store-config";
import { getDb } from "./db";
import { getBaseUrl } from "./env";

/** Emails must never undo or block an order, so problems are logged instead of thrown. */
export async function notify(orderId: string, kind: "confirmed" | "shipped" | "cancelled"): Promise<void> {
  try {
    const order = await getOrder(await getDb(), orderId);
    if (!order) return;
    const baseUrl = await getBaseUrl();
    await sendEmail(config, orderEmail(config, kind, order, baseUrl));
    if (kind === "confirmed") await sendEmail(config, newOrderEmail(config, order, baseUrl));
  } catch (error) {
    console.error(`Could not send the "${kind}" email for order ${orderId}`, error);
  }
}

export async function handlePaymentEvent(event: PaymentEvent): Promise<void> {
  const db = await getDb();
  const order = await getOrder(db, event.orderId);
  if (!order) return;
  if (event.type === "failed") {
    await cancelOrder(db, order.id, ["pending"]);
    return;
  }
  if (event.amount !== order.total || event.currency !== order.currency) {
    await logActivity(db, null, "Payment amount does not match", `Order #${order.number}`);
    throw new Error(`Payment for order ${order.number} does not match its total`);
  }
  const paid = await markPaid(db, order.id, event.reference);
  if (!paid) return;
  if (paid.status === "cancelled") {
    await logActivity(db, null, "Paid after cancellation, refund needed", `Order #${paid.number}`);
    return;
  }
  await notify(paid.id, "confirmed");
}

/**
 * Cancels an order, then closes its payment page or returns the money. If the refund fails the order stays cancelled
 * and marked as paid, so staff can see that money is still owed and try again.
 */
export async function cancelAndRefund(orderId: string): Promise<{ number: number; refundError: string | null } | null> {
  const db = await getDb();
  const cancelled = await cancelOrder(db, orderId);
  if (!cancelled) return null;
  const provider = cancelled.paymentMethod === "stripe" ? getPaymentProvider() : null;
  if (provider && cancelled.paymentStatus === "unpaid" && cancelled.paymentSessionId) {
    await provider.expireSession(cancelled.paymentSessionId).catch((error) => console.error("Could not close the payment page", error));
  }
  const refundError = cancelled.paymentStatus === "paid" ? await refundOrder(orderId) : null;
  await notify(orderId, "cancelled");
  return { number: cancelled.number, refundError };
}

/** Returns the money for a cancelled order. Answers with a reason when it could not. */
export async function refundOrder(orderId: string): Promise<string | null> {
  const db = await getDb();
  const order = await getOrder(db, orderId);
  if (!order || order.status !== "cancelled" || order.paymentStatus !== "paid") return "This order has nothing to refund";
  if (order.paymentMethod === "stripe") {
    const provider = getPaymentProvider();
    if (!provider) return "Stripe is not set up";
    try {
      await provider.refund(order);
    } catch (error) {
      return (error as Error).message;
    }
  }
  await markRefunded(db, orderId);
  return null;
}

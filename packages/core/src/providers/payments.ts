import Stripe from "stripe";
import type { StoreConfig } from "../config";
import { currencyDigits } from "../money";
import type { Order, OrderItem } from "../orders";

/** What an online payment provider must be able to do. Add a provider by implementing this. */
export interface PaymentProvider {
  /** Opens a hosted payment page for the order. */
  createSession(order: Order & { items: OrderItem[] }, baseUrl: string): Promise<{ id: string; url: string }>;
  /** Link to an unfinished payment page, or null when it can no longer be used. */
  resumeUrl(sessionId: string): Promise<string | null>;
  /** Closes an unfinished payment page so a cancelled order cannot be paid. */
  expireSession(sessionId: string): Promise<void>;
  refund(order: Order): Promise<void>;
  /** Verifies a webhook signature and translates it. Throws when the signature is wrong. */
  parseWebhook(body: string, signature: string): Promise<PaymentEvent | null>;
}

export type PaymentEvent =
  | { type: "paid"; orderId: string; reference: string; amount: number; currency: string }
  | { type: "failed"; orderId: string };

/** Currencies Stripe always handles with two decimals even though they have none in everyday use. */
const STRIPE_TWO_DECIMAL = new Set(["ISK", "UGX"]);
const stripeFactor = (currency: string) => (STRIPE_TWO_DECIMAL.has(currency) && currencyDigits(currency) === 0 ? 100 : 1);

export function stripeProvider(secretKey: string, webhookSecret: string | undefined): PaymentProvider {
  const stripe = new Stripe(secretKey);
  return {
    async createSession(order, baseUrl) {
      const line = (name: string, amount: number, quantity = 1) => ({
        quantity,
        price_data: { currency: order.currency.toLowerCase(), unit_amount: amount * stripeFactor(order.currency), product_data: { name } },
      });
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: order.email,
        client_reference_id: order.id,
        metadata: { orderId: order.id },
        payment_intent_data: { metadata: { orderId: order.id } },
        line_items: [
          ...order.items.map((item) => line(item.variantName === "Default" ? item.productName : `${item.productName} (${item.variantName})`, item.unitPrice, item.quantity)),
          ...(order.shipping ? [line("Shipping", order.shipping)] : []),
          ...(order.tax && !order.taxInclusive ? [line(order.taxLabel, order.tax)] : []),
        ],
        // Stock is held while this page is open. Stripe's minimum is 30 minutes.
        expires_at: Math.floor(Date.now() / 1000) + 35 * 60,
        success_url: `${baseUrl}/order/${order.id}?placed=1`,
        cancel_url: `${baseUrl}/order/${order.id}`,
      }, { idempotencyKey: `order-${order.id}` });
      return { id: session.id, url: session.url! };
    },
    async resumeUrl(sessionId) {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      return session.status === "open" ? session.url : null;
    },
    async expireSession(sessionId) {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.status === "open") await stripe.checkout.sessions.expire(sessionId);
    },
    async refund(order) {
      if (!order.paymentReference) throw new Error("This order has no Stripe payment to refund");
      await stripe.refunds.create({ payment_intent: order.paymentReference }, { idempotencyKey: `refund-${order.id}` });
    },
    async parseWebhook(body, signature) {
      if (!webhookSecret) throw new Error("STRIPE_WEBHOOK_SECRET is not set");
      const event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
      switch (event.type) {
        case "checkout.session.completed":
        case "checkout.session.async_payment_succeeded": {
          const session = event.data.object;
          const orderId = session.metadata?.orderId;
          // Bank debits complete the page before the money arrives; those wait for async_payment_succeeded.
          if (!orderId || session.payment_status === "unpaid") return null;
          const intent = session.payment_intent;
          const currency = (session.currency ?? "").toUpperCase();
          return {
            type: "paid",
            orderId,
            reference: typeof intent === "string" ? intent : (intent?.id ?? session.id),
            amount: (session.amount_total ?? 0) / stripeFactor(currency),
            currency,
          };
        }
        case "checkout.session.expired":
        case "checkout.session.async_payment_failed": {
          const orderId = event.data.object.metadata?.orderId;
          return orderId ? { type: "failed", orderId } : null;
        }
        default:
          return null;
      }
    },
  };
}

export function getPaymentProvider(): PaymentProvider | null {
  const key = process.env.STRIPE_SECRET_KEY;
  return key ? stripeProvider(key, process.env.STRIPE_WEBHOOK_SECRET) : null;
}

/** Payment choices shoppers see. A method that still needs keys is hidden, so nobody reaches a broken checkout. */
export function availablePayments(config: StoreConfig, demo: boolean): ("stripe" | "cod" | "test")[] {
  const ready = config.payments.filter((method) =>
    method === "cod" || (process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET));
  return demo && !ready.includes("stripe") ? ["test", ...ready] : ready;
}

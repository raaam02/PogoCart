import { getPaymentProvider, type PaymentEvent } from "@pogocart/core";
import { handlePaymentEvent } from "@/server/orders";

export async function POST(request: Request) {
  const provider = getPaymentProvider();
  if (!provider) return new Response("Stripe is not set up", { status: 404 });
  let event: PaymentEvent | null;
  try {
    event = await provider.parseWebhook(await request.text(), request.headers.get("stripe-signature") ?? "");
  } catch (error) {
    console.error("Rejected a Stripe webhook", error);
    return new Response("Invalid signature", { status: 400 });
  }
  // An error here answers 500, and Stripe tries again later.
  if (event) await handlePaymentEvent(event);
  return new Response("ok");
}

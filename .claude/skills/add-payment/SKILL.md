---
name: add-payment
description: Turn on payments in a PogoCart store (Stripe, cash on delivery) or add a new payment provider such as Razorpay or PayPal.
---

# Payments

## Turn on a built-in method

Add `"stripe"` or `"cod"` to `payments` in `store.config.json`.

Stripe needs `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Until both are set, card payment stays hidden at checkout.
- Live: create a webhook for `<store address>/api/webhooks/stripe` with `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded` and `checkout.session.async_payment_failed`.
- On your computer: `stripe listen --forward-to localhost:3000/api/webhooks/stripe` prints a secret to use. Pay with card 4242 4242 4242 4242.

## Add a provider

1. Implement `PaymentProvider` from `packages/core/src/providers/payments.ts` in a new file beside it.
2. Add its name to `PAYMENT_METHODS` in `config.ts`, to `paymentMethod` in `schema.ts`, and to `availablePayments`.
3. Many places assume Stripe is the only online provider. Search for `"stripe"` and `getPaymentProvider` and choose the provider from the order's `paymentMethod` instead.
4. Add a webhook route beside `apps/store/src/app/api/webhooks/stripe` that verifies the signature and passes the event to `handlePaymentEvent`.
5. Describe its keys in `setup.ts`, test them in `checks.ts`, and list them in `.env.example`.
6. Add its label in `apps/store/src/app/(shop)/checkout/page.tsx` and the admin order page.

Never mark an order paid from the page a shopper returns to, since anyone can open that address. Only a verified webhook may do it. Add tests for a valid event, a forged signature, a repeated event and a wrong amount.

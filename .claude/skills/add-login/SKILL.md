---
name: add-login
description: Turn on or change login methods in a PogoCart store: email and password, Google, phone code, Clerk, or the built-in self-hosted login.
---

# Change login

Settings are under `auth` in `store.config.json`.

- `methods`: any of `"email"`, `"google"`, `"phone"`
- `provider`: `"auto"` uses Clerk when both Clerk keys are set and the built-in login otherwise. `"clerk"` or `"better-auth"` fixes the choice. For a live store, set it explicitly.

**Clerk**: needs `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`. The owner must also switch the same methods on in the Clerk dashboard; this project's `methods` list does not change Clerk. SMS codes need a paid Clerk plan.

**Built-in login**
- Email: needs `BETTER_AUTH_SECRET`. Password resets need a working email provider.
- Google: needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, with `<store address>/api/auth/callback/google` as a redirect URI.
- Phone: needs the three `TWILIO_` values. Without them, codes are printed in the terminal during development and the option is hidden in production. For another SMS company, edit `sendSms` in `packages/core/src/providers/messages.ts`.

Warn the owner before switching a store that already has customers: passwords don't move between providers. Customers keep their orders if they log in to Clerk with the same verified email.

Roles always live in this store's database and are managed in Admin, People.

Finish with `npm run doctor`, then log in once with each method.

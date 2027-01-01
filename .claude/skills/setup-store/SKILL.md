---
name: setup-store
description: Set up a PogoCart store from scratch through a short conversation. Use when the owner wants to start, configure or launch their store, or asks what is left to do.
---

# Set up the store

1. Run `npm run doctor` to see the current state.
2. Ask the owner, a few questions at a time, offering a sensible default for each:
   - Store name, one-line tagline, support email
   - Currency, and which countries they ship to
   - Brand colours or a style they like (then follow `change-theme`)
   - Login: email, Google, phone. Clerk (hosted) or built-in login (self-hosted)?
   - Payments: cards through Stripe, cash on delivery, or both?
   - Shipping price, a free shipping threshold, and tax: what percentage, and do prices include it?
   - Where they'll host it. This decides storage: `local` needs a permanent disk, so use `r2`, `s3` or `cloudinary` on Vercel.
3. Write the answers to `store.config.json`. The allowed values are in `packages/core/store.schema.json`.
4. For each service that needs keys, tell the owner where to get them (doctor prints the link) and which names to add to `.env`. They type the values themselves. Never ask them to paste keys into the chat.
5. Run `npm run doctor` again and repeat until nothing says FIX.
6. Update `apps/store/src/content/pages.ts` with their shipping, returns, privacy and terms. Say clearly that these need checking by someone who knows their local law.
7. Once a real database is connected, have the owner create an account in the store, then run `npm run pogo -- owner their@email`.
8. Summarise what works and what is still in demo mode. To go live, follow `deploy-store`.

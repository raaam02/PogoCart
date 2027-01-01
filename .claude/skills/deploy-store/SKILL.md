---
name: deploy-store
description: Put a PogoCart store online with Docker, Vercel or a Node.js server, and check that it is ready for real customers.
---

# Go live

Never deploy or push without the owner's clear go-ahead.

## Before you start
- `npm run doctor`, `npm run typecheck` and `npm test` all pass.
- `DATABASE_URL`, `STORE_URL` (the real https address), and the keys for login, payments and email are ready.
- `auth.provider` is set to `clerk` or `better-auth`, not `auto`.
- `email` is not `console`.
- The policy pages in `apps/store/src/content/pages.ts` have been rewritten and checked by the owner.

## Docker, on any server
`docker compose up -d --build` starts the store with its own PostgreSQL. Set `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `STORE_URL` and `SEED_SAMPLE_PRODUCTS=0` in `.env` before the first start. Put a reverse proxy with HTTPS, such as Caddy, in front. Back up the `database` and `uploads` volumes.

## Vercel
Import the repository and set the root directory to `apps/store`. Add the environment variables. Use `r2`, `s3` or `cloudinary` for storage, because Vercel has no permanent disk. Vercel's free plan is for non-commercial use, so a real store needs a paid plan.

## Any Node.js 22+ server
`npm ci && npm run build && npm start`, with a process manager and HTTPS proxy.

## After it's online
1. Create an account in the live store, then run `npm run pogo -- owner their@email` with the live `DATABASE_URL`.
2. Point the Stripe webhook at the live address.
3. Place one real order for a cheap product, check the email arrives, then cancel it in the admin and confirm the refund.

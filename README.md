# PogoCart

**Jump into selling.** A free, open-source online store that you fully own. MIT licensed, with no paid tier and no locked features.

> **Early version.** See [what has and hasn't been tested](#status) before you take real orders.

## Try it in two minutes

You need [Node.js 22 or newer](https://nodejs.org). No database, no keys.

```bash
git clone https://github.com/raaam02/PogoCart.git
cd PogoCart
npm install
npm run dev
```

Open http://localhost:3000. Demo mode comes with sample products, a test payment method and ready-made accounts on the login page, including one for the admin.

## Make it yours

```bash
npm run setup     # a few questions: name, colours, login, payments…
npm run doctor    # tests every service and tells you what to fix
```

Or open the folder in an AI coding agent and say what you want: *"Set up my store"*, *"Make it luxury, dark green and gold"*, *"Add Google login"*. The instructions agents need are in [`AGENTS.md`](AGENTS.md) and [`.claude/skills`](.claude/skills).

Settings live in `store.config.json`. Secrets live in `.env`, which is never committed.

## What's included

- **Store:** search, filters, options and stock, cart, guest checkout, order tracking, accounts, SEO
- **Admin:** sales dashboard, orders, refunds, products, picture upload, staff roles, activity log
- **Login:** email, Google and phone, through [Clerk](https://clerk.com) or the built-in self-hosted login
- **Payments:** Stripe and cash on delivery
- **Pictures:** your server, Amazon S3, Cloudflare R2 or Cloudinary
- **Email:** Resend
- **Theme:** two colours, four fonts, light and dark

The software is free. You only pay for the services you choose, such as hosting or card fees.

## Go live

With Docker, including PostgreSQL:

```bash
npm run setup
docker compose up -d --build
```

For Vercel or your own server, see [the deployment guide](.claude/skills/deploy-store/SKILL.md).

Then create an account in your store and make it the owner:

```bash
npm run pogo -- owner you@example.com
```

## Status

This is the first version. It has been tested by driving a real browser through it, plus automated tests for stock, orders and payments.

| Tested | Not tested yet |
|---|---|
| Browsing, cart, guest checkout, cash on delivery | A real Stripe payment or refund (only simulated Stripe messages and failures) |
| Built-in login by email and password, password reset | Clerk and Google login with real accounts |
| Phone login, with the code printed to the terminal | Real texts through Twilio |
| Admin: orders, products, picture upload, staff roles | Real email through Resend |
| Pictures on your own server | Amazon S3, Cloudflare R2 and Cloudinary |
| PostgreSQL 17 and Docker | Vercel |

Before you take real orders, run `npm run doctor`, then place and refund one small order yourself. Replace the sample shipping, returns, privacy and terms text in `apps/store/src/content/pages.ts` too.

**Planned:** web setup wizard, Razorpay, WhatsApp, coupons, reviews, AI shopping assistant, more languages.

## Contributing

`npm test` and `npm run typecheck` should pass. [`AGENTS.md`](AGENTS.md) explains the structure for people too.

## Licence

[MIT](LICENSE)

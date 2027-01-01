# PogoCart: guide for AI agents

An open-source store: Next.js storefront and admin, PostgreSQL, TypeScript, npm workspaces with Turborepo.

## Where things are

| Path | What it holds |
|---|---|
| `store.config.json` | Every setting that isn't secret: name, colours, login, payments, storage, email, shipping, tax |
| `.env` | Secrets. Listed in `.env.example` |
| `apps/store/src/app/(shop)` | Storefront pages and their server actions |
| `apps/store/src/app/admin` | Admin pages and their server actions |
| `apps/store/src/content/pages.ts` | Shipping, returns, privacy and terms text |
| `packages/core/src` | Commerce logic, with no Next.js code: orders, cart, catalogue, theme, providers |
| `packages/core/src/providers` | Payments, storage and messages, each behind a small interface |
| `packages/cli/src` | `setup`, `doctor`, `theme`, `owner`, `migrate` |

## Commands

```
npm run dev            start the store; demo mode needs no keys or database
npm run doctor         test every enabled service
npm run typecheck      check types
npm test               run the tests
npm run db:generate    create a migration after editing packages/core/src/schema.ts
```

## Rules

1. **Never read, print or ask for secret values.** Don't open `.env`. To see what's set, run `npm run doctor`, which prints names only. Ask the owner to type keys into `.env` or `npm run setup` themselves.
2. Change settings in `store.config.json` first. Edit code only when no setting does the job.
3. Money is an integer in the smallest unit (cents). Convert with `toMinor` and show with `money()`.
4. Stock, orders and payments change only through `packages/core/src/orders.ts`. Those functions lock rows and run in transactions. Add a test when you change them.
5. Every admin page calls `requirePage`, and every admin action calls `requirePermission`.
6. Use the theme's colour names (`bg-primary`, `text-muted`, `border-line`…), never fixed colours, so themes keep working.
7. Never edit an existing migration. Create a new one.
8. Finish with `npm run typecheck` and `npm test`.

Step-by-step guides for common jobs are in `.claude/skills/*/SKILL.md`. Any agent can follow them.

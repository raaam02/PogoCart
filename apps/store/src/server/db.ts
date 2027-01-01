import "server-only";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { connectEmbedded, connectPostgres, isDemo, migrate, schema, seedCatalog, seedDemoOrders, type Db } from "@pogocart/core";
import { hashPassword } from "better-auth/crypto";
import { config } from "@/store-config";
import { dataDir } from "./env";

export const DEMO_PASSWORD = "pogocart-demo";
export const DEMO_ACCOUNTS = [
  { email: "owner@demo.test", name: "Demo Owner", role: "owner" },
  { email: "editor@demo.test", name: "Demo Editor", role: "catalog" },
  { email: "shopper@demo.test", name: "Demo Shopper", role: "customer" },
] as const;

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { db } = await connectPostgres(url);
    if (process.env.AUTO_MIGRATE !== "0") await migrate(db);
    if (process.env.SEED_SAMPLE_PRODUCTS === "1") await seedCatalog(db, config);
    return db;
  }
  if (!isDemo()) throw new Error("DATABASE_URL is not set. Add a PostgreSQL connection string, or set POGOCART_DEMO=1 to try the demo.");
  const dir = join(/* turbopackIgnore: true */ dataDir, "demo-db");
  mkdirSync(dataDir, { recursive: true });
  const { db } = await connectEmbedded(dir);
  await migrate(db);
  if (await seedCatalog(db, config)) {
    await seedDemoOrders(db, config);
    const password = await hashPassword(DEMO_PASSWORD);
    for (const account of DEMO_ACCOUNTS) {
      const id = crypto.randomUUID();
      await db.insert(schema.user).values({ id, ...account, emailVerified: true });
      await db.insert(schema.account).values({ id: crypto.randomUUID(), userId: id, accountId: id, providerId: "credential", password });
    }
  }
  return db;
}

// Kept on globalThis so hot reloading reuses the connection.
const store = globalThis as unknown as { pogocartDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  store.pogocartDb ??= connect().catch((error) => {
    store.pogocartDb = undefined;
    throw error;
  });
  return store.pogocartDb;
}

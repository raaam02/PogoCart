import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { migrations } from "./migrations";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const MIGRATION_LOCK = 7_064_601;

/** Applies pending migrations. Safe to run from several servers at once. */
export async function migrate(db: Db): Promise<string[]> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${MIGRATION_LOCK})`);
    await tx.execute(sql`create table if not exists _pogocart_migrations (name text primary key, applied_at timestamptz not null default now())`);
    const applied: string[] = [];
    for (const { name, statements } of migrations) {
      const claimed = await tx.execute(sql`insert into _pogocart_migrations (name) values (${name}) on conflict do nothing returning name`);
      // postgres-js returns an array, PGlite returns { rows }.
      const rows = Array.isArray(claimed) ? claimed : (claimed as { rows: unknown[] }).rows;
      if (rows.length === 0) continue;
      for (const statement of statements) await tx.execute(sql.raw(statement));
      applied.push(name);
    }
    return applied;
  });
}

/** Connects to PostgreSQL. */
export async function connectPostgres(url: string): Promise<{ db: Db; close: () => Promise<void> }> {
  const [{ default: postgres }, { drizzle }] = await Promise.all([import("postgres"), import("drizzle-orm/postgres-js")]);
  // prepare: false keeps transaction poolers (Supabase, Neon, PgBouncer) working.
  const client = postgres(url, { max: Number(process.env.DATABASE_POOL_SIZE ?? 10), prepare: false, onnotice: () => {} });
  return { db: drizzle(client, { schema }) as unknown as Db, close: () => client.end() };
}

/** Starts the embedded database used by demo mode and tests. Omit `dir` for an in-memory one. */
export async function connectEmbedded(dir?: string): Promise<{ db: Db; close: () => Promise<void> }> {
  const [{ PGlite }, { drizzle }] = await Promise.all([import("@electric-sql/pglite"), import("drizzle-orm/pglite")]);
  const client = await PGlite.create(dir);
  return { db: drizzle(client, { schema }) as unknown as Db, close: () => client.close() };
}

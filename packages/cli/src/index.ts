import { join } from "node:path";
import { existsSync } from "node:fs";
import { connectPostgres, migrate, schema } from "@pogocart/core";
import { FONTS } from "@pogocart/core/config";
import { eq } from "drizzle-orm";
import { doctor } from "./doctor";
import { readConfig, readRawConfig, root, writeConfig, type RawConfig } from "./files";
import { setup } from "./setup";

const HELP = `PogoCart

  npm run setup                     Answer a few questions to set up your store
  npm run doctor                    Test every service and key
  npm run pogo -- theme [options]   Change the look
      --primary "#1F4BFF"  --accent "#FF7A45"  --radius 14
      --font ${FONTS.join("|")}  --mode light|dark|system
  npm run pogo -- owner <email>     Make an account the store owner
  npm run pogo -- migrate           Update the database tables now`;

async function theme(args: string[]): Promise<void> {
  const config = readRawConfig();
  const brand: Record<string, unknown> = { ...config.brand };
  const names = ["primary", "accent", "radius", "font", "mode"];
  if (args.length === 0) {
    console.log(readConfig().brand);
    return;
  }
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i]!.replace(/^--/, "");
    const value = args[i + 1];
    if (!names.includes(name) || value === undefined) throw new Error(`Use ${names.map((n) => `--${n} <value>`).join(", ")}`);
    brand[name] = name === "radius" ? Number(value) : value;
  }
  writeConfig({ ...config, brand: brand as RawConfig["brand"] });
  console.log("Saved. Restart or rebuild the store if the change doesn't appear.");
}

async function database() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set. The built-in demo already has an owner: see the login page.");
  return connectPostgres(process.env.DATABASE_URL);
}

async function owner(email: string | undefined): Promise<void> {
  if (!email) throw new Error("Which account? For example: npm run pogo -- owner you@example.com");
  const { db, close } = await database();
  try {
    await migrate(db);
    const [changed] = await db.update(schema.user).set({ role: "owner" }).where(eq(schema.user.email, email.toLowerCase())).returning();
    if (!changed) throw new Error(`No account uses ${email}. Create it in your store first, then run this again.`);
    console.log(`${changed.name} is now an owner. Open /admin to get started.`);
  } finally {
    await close();
  }
}

async function main([command, ...args]: string[]): Promise<void> {
  const env = join(root, ".env");
  if (existsSync(env)) process.loadEnvFile(env);
  switch (command) {
    case "setup":
      return setup();
    case "doctor":
      if (!(await doctor())) process.exitCode = 1;
      return;
    case "theme":
      return theme(args);
    case "owner":
      return owner(args[0]);
    case "migrate": {
      const { db, close } = await database();
      const applied = await migrate(db).finally(close);
      console.log(applied.length ? `Applied ${applied.join(", ")}` : "Already up to date");
      return;
    }
    default:
      console.log(HELP);
  }
}

main(process.argv.slice(2)).catch((error: Error) => {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
});

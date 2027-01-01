import "server-only";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { headers } from "next/headers";

/** Folder for the demo database and local uploads, at the top of the project. */
export const dataDir = process.env.POGOCART_DATA_DIR
  ?? join(/* turbopackIgnore: true */ process.cwd(), existsSync(/* turbopackIgnore: true */ "../../store.config.json") ? "../../.data" : ".data");
export const uploadsDir = join(/* turbopackIgnore: true */ dataDir, "uploads");

/**
 * The store's public address. In production it must come from settings: trusting the Host header there would let an
 * attacker put their own domain in password reset emails.
 */
export async function getBaseUrl(): Promise<string> {
  const configured = process.env.STORE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production" && process.env.POGOCART_DEMO !== "1") throw new Error("Set STORE_URL to your store's public address");
  return `http://${(await headers()).get("host") ?? "localhost:3000"}`;
}

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { configSchema, parseConfig, type StoreConfig } from "@pogocart/core/config";
import type { z } from "zod";

export const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
export const uploadsDir = join(process.env.POGOCART_DATA_DIR ?? join(root, ".data"), "uploads");
const configFile = join(root, "store.config.json");
const envFile = join(root, ".env");

export type RawConfig = z.input<typeof configSchema>;
export const readRawConfig = () => JSON.parse(readFileSync(configFile, "utf8")) as RawConfig;
export const readConfig = (): StoreConfig => parseConfig(readRawConfig());

export function writeConfig(config: RawConfig): void {
  parseConfig(config); // never save something the store could not start with
  writeFileSync(configFile, `${JSON.stringify(config, null, 2)}\n`);
}

export function readEnv(): string {
  return existsSync(envFile) ? readFileSync(envFile, "utf8") : "";
}

/** Changes only the given names and keeps comments, order and every other value. */
export function mergeEnv(text: string, values: Record<string, string>): string {
  let result = text;
  for (const [name, value] of Object.entries(values)) {
    if (/[\r\n]/.test(value)) throw new Error(`${name} must be a single line`);
    // Quotes stop "#" and spaces from ending the value early; "\$" stops "$" from being read as a variable.
    const quote = value.includes('"') ? "'" : '"';
    const line = `${name}=${/^[\w.:/@+,=-]*$/.test(value) ? value : `${quote}${value.replaceAll("$", "\\$")}${quote}`}`;
    const existing = new RegExp(`^${name}=.*$`, "m");
    result = existing.test(result) ? result.replace(existing, () => line) : `${result}${result && !result.endsWith("\n") ? "\n" : ""}${line}\n`;
  }
  return result;
}

export function saveEnv(values: Record<string, string>): void {
  writeFileSync(envFile, mergeEnv(readEnv(), values), { mode: 0o600 });
  Object.assign(process.env, values);
}

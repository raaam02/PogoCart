import { checkLive } from "@pogocart/core/checks";
import { setupReport } from "@pogocart/core/setup";
import { readConfig, uploadsDir } from "./files";

const [green, yellow, red, dim, reset] = process.stdout.isTTY ? ["\x1b[32m", "\x1b[33m", "\x1b[31m", "\x1b[2m", "\x1b[0m"] : ["", "", "", "", ""];

/** Tests every service against the real thing. Prints names and states only, so its output is safe to share. */
export async function doctor(): Promise<boolean> {
  const config = readConfig();
  const items = setupReport(config);
  const errors = await Promise.all(items.map(async ({ id, state }) => {
    if (state !== "ready") return null;
    try {
      await checkLive(id, config, uploadsDir);
      return null;
    } catch (error) {
      const cause = (error as Error).cause;
      return (cause instanceof Error && cause.message) || (error as Error).message;
    }
  }));
  let healthy = true;
  console.log(`\n${config.store.name}\n`);
  for (const [i, { label, using, state, env, note, link }] of items.entries()) {
    const error = errors[i];
    const missing = env.filter((e) => !e.set).map((e) => e.name);
    if (error || state === "missing") healthy = false;
    const mark = error || state === "missing" ? `${red}FIX ${reset}` : state === "demo" ? `${yellow}DEMO${reset}` : `${green}OK  ${reset}`;
    console.log(`${mark}  ${label}: ${using}`);
    if (error) console.log(`      ${error}`);
    if (state === "missing") console.log(`      Add to .env: ${missing.join(", ")}`);
    if (error || state !== "ready") console.log(`      ${dim}${note}${link ? ` ${link}` : ""}${reset}`);
  }
  const demo = items.some((item) => item.state === "demo");
  console.log(!healthy ? "\nShoppers won't see login or payment options marked FIX until they work." : demo ? "\nWorks on this computer. Replace the DEMO items before you go live." : "\nEverything works. You're ready to go live.");
  return healthy;
}

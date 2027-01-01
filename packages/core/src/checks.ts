import type { StoreConfig } from "./config";
import { connectPostgres } from "./db";
import { getStorage } from "./providers/storage";

async function expectOk(url: string, authorization: string, hint: string) {
  const response = await fetch(url, { headers: { authorization }, signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Answered ${response.status}. ${hint}`);
}

/** Calls the real service behind a setup item. Resolves when it works and throws a readable reason when it does not. */
export async function checkLive(id: string, config: StoreConfig, uploadsDir: string): Promise<void> {
  const env = process.env;
  switch (id) {
    case "database": {
      if (!env.DATABASE_URL) return;
      const { sql } = await import("drizzle-orm");
      const { db, close } = await connectPostgres(env.DATABASE_URL);
      try {
        await db.execute(sql`select 1`);
      } finally {
        await close();
      }
      return;
    }
    case "url": {
      const url = new URL(env.STORE_URL!);
      if (url.protocol !== "https:" && url.hostname !== "localhost") throw new Error("STORE_URL should start with https:// so logins and payments are secure");
      return;
    }
    case "auth":
      if (env.CLERK_SECRET_KEY) await expectOk("https://api.clerk.com/v1/users?limit=1", `Bearer ${env.CLERK_SECRET_KEY}`, "Check CLERK_SECRET_KEY.");
      return;
    case "stripe":
      if (!env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")) throw new Error("STRIPE_WEBHOOK_SECRET should start with whsec_");
      return expectOk("https://api.stripe.com/v1/checkout/sessions?limit=1", `Bearer ${env.STRIPE_SECRET_KEY}`, "Check STRIPE_SECRET_KEY.");
    case "sms":
      return expectOk(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}.json`,
        `Basic ${Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64")}`, "Check the Twilio SID and token.");
    case "storage":
      return getStorage(config, uploadsDir).check();
    case "email": {
      if (config.email !== "resend") return;
      // Sending-only keys may not list domains. Resend answers those with this specific error.
      const response = await fetch("https://api.resend.com/domains", { headers: { authorization: `Bearer ${env.RESEND_API_KEY}` }, signal: AbortSignal.timeout(10_000) });
      if (!response.ok && !(await response.text()).includes("restricted_api_key")) throw new Error(`Answered ${response.status}. Check RESEND_API_KEY.`);
      return;
    }
  }
}

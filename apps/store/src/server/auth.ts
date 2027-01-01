import "server-only";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isDemo, passwordResetEmail, schema, sendEmail, sendSms } from "@pogocart/core";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { phoneNumber } from "better-auth/plugins";
import { config } from "@/store-config";
import { getDb } from "./db";
import { dataDir, getBaseUrl } from "./env";

const { methods } = config.auth;

/** Login buttons that can actually work right now. */
export const loginMethods = {
  email: methods.includes("email"),
  google: methods.includes("google") && Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  phone: methods.includes("phone") && (process.env.NODE_ENV !== "production" || Boolean(process.env.TWILIO_ACCOUNT_SID)),
};
export type LoginMethods = typeof loginMethods;

function getSecret(): string {
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET;
  if (!isDemo()) throw new Error("BETTER_AUTH_SECRET is not set. Run `npm run setup` to create one.");
  const file = join(/* turbopackIgnore: true */ dataDir, "demo-secret");
  if (!existsSync(file)) {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(file, randomBytes(32).toString("hex"));
  }
  return readFileSync(file, "utf8");
}

async function create() {
  const baseURL = await getBaseUrl();
  return betterAuth({
    appName: config.store.name,
    baseURL,
    secret: getSecret(),
    database: drizzleAdapter(await getDb(), { provider: "pg", schema }),
    user: { additionalFields: { role: { type: "string", defaultValue: "customer", input: false } } },
    emailAndPassword: {
      enabled: loginMethods.email,
      minPasswordLength: 8,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => sendEmail(config, passwordResetEmail(config, user.email, url)),
    },
    socialProviders: loginMethods.google
      ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! } }
      : {},
    plugins: loginMethods.phone
      ? [phoneNumber({
          sendOTP: ({ phoneNumber: to, code }) => sendSms(to, `${code} is your ${config.store.name} login code.`),
          phoneNumberValidator: (value) => /^\+[1-9]\d{7,14}$/.test(value),
          signUpOnVerification: {
            getTempEmail: (phone) => `${phone.slice(1)}@phone.invalid`,
            getTempName: (phone) => phone,
          },
        })]
      : [],
  });
}

const store = globalThis as unknown as { pogocartAuth?: ReturnType<typeof create> };
export function getAuth() {
  store.pogocartAuth ??= create().catch((error) => {
    store.pogocartAuth = undefined;
    throw error;
  });
  return store.pogocartAuth;
}

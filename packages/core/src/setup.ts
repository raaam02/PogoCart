import type { StoreConfig } from "./config";

export type AuthProvider = "clerk" | "better-auth";

const has = (name: string) => Boolean(process.env[name]);

export function resolveAuthProvider(config: StoreConfig): AuthProvider {
  if (config.auth.provider !== "auto") return config.auth.provider;
  return has("CLERK_SECRET_KEY") && has("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY") ? "clerk" : "better-auth";
}

/** Demo mode: no database configured, outside production unless it was asked for explicitly. */
export const isDemo = () => !has("DATABASE_URL") && (process.env.NODE_ENV !== "production" || process.env.POGOCART_DEMO === "1");

export interface SetupItem {
  id: string;
  label: string;
  using: string;
  /** ready: works. demo: works on this computer only. missing: turned on but its keys are not set. */
  state: "ready" | "demo" | "missing";
  env: { name: string; set: boolean }[];
  note: string;
  link?: string;
}

/** Describes every integration the config turns on. Reports only whether keys are set, never their values. */
export function setupReport(config: StoreConfig): SetupItem[] {
  const item = (id: string, label: string, using: string, names: string[], note: string, link?: string): SetupItem => {
    const env = names.map((name) => ({ name, set: has(name) }));
    return { id, label, using, state: env.every((e) => e.set) ? "ready" : "missing", env, note, link };
  };
  const items: SetupItem[] = [
    has("DATABASE_URL")
      ? item("database", "Database", "PostgreSQL", ["DATABASE_URL"], "Tables are created and updated automatically.")
      : { id: "database", label: "Database", using: "Built-in demo database", state: "demo", env: [{ name: "DATABASE_URL", set: false }], note: "Add a PostgreSQL connection string before you go live.", link: "https://neon.com" },
    { ...item("url", "Store address", process.env.STORE_URL || "localhost", ["STORE_URL"], "Your public address, such as https://shop.example.com. Used in emails and payment links."), ...(has("STORE_URL") ? {} : { state: "demo" as const }) },
  ];

  if (resolveAuthProvider(config) === "clerk") {
    items.push(item("auth", "Login", "Clerk", ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY"],
      `Also switch on ${config.auth.methods.join(", ")} in the Clerk dashboard under User & authentication.`, "https://dashboard.clerk.com"));
  } else {
    items.push(has("BETTER_AUTH_SECRET")
      ? item("auth", "Login", "Better Auth (self-hosted)", ["BETTER_AUTH_SECRET"], "Accounts are stored in your own database.")
      : { id: "auth", label: "Login", using: "Better Auth (self-hosted)", state: isDemo() ? "demo" : "missing", env: [{ name: "BETTER_AUTH_SECRET", set: false }], note: "Any random text of 32+ characters. `npm run setup` creates one." });
    if (config.auth.methods.includes("google")) {
      items.push(item("google", "Google login", "Google", ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
        "Add <your store address>/api/auth/callback/google as a redirect URI.", "https://console.cloud.google.com/apis/credentials"));
    }
    if (config.auth.methods.includes("phone")) {
      const sms = item("sms", "Phone login", "Twilio", ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM"], "Codes are printed in the terminal during development.", "https://console.twilio.com");
      items.push(sms.state === "missing" && isDemo() ? { ...sms, state: "demo" } : sms);
    }
  }

  if (config.payments.includes("stripe")) {
    items.push(item("stripe", "Card payments", "Stripe", ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
      "Webhook: <your store address>/api/webhooks/stripe with the checkout.session.completed, .expired, .async_payment_succeeded and .async_payment_failed events.", "https://dashboard.stripe.com/apikeys"));
  }
  if (config.payments.includes("cod")) {
    items.push({ id: "cod", label: "Cash on delivery", using: "Built in", state: "ready", env: [], note: "No keys needed." });
  }

  const storage = {
    local: { ...item("storage", "Images", "This server's disk", [], "Fine for one server with a permanent disk. Use R2, S3 or Cloudinary on Vercel."), state: isDemo() ? "demo" as const : "ready" as const },
    s3: item("storage", "Images", "Amazon S3", ["S3_BUCKET", "S3_REGION", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_PUBLIC_URL"], "S3_PUBLIC_URL is where the images can be viewed.", "https://console.aws.amazon.com/s3"),
    r2: item("storage", "Images", "Cloudflare R2", ["R2_ACCOUNT_ID", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_PUBLIC_URL"], "S3_PUBLIC_URL is the bucket's public address or custom domain.", "https://dash.cloudflare.com/?to=/:account/r2"),
    cloudinary: item("storage", "Images", "Cloudinary", ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"], "Keys are on the Cloudinary dashboard.", "https://console.cloudinary.com"),
  }[config.storage];
  items.push(storage);

  items.push(config.email === "resend"
    ? item("email", "Email", "Resend", ["RESEND_API_KEY", "EMAIL_FROM"], "EMAIL_FROM looks like: My Shop <orders@example.com>, on a domain verified in Resend.", "https://resend.com/api-keys")
    : { id: "email", label: "Email", using: "Printed in the terminal", state: "demo", env: [], note: "Customers receive nothing yet. Set \"email\": \"resend\" before you go live." });
  return items;
}

import { randomBytes } from "node:crypto";
import * as p from "@clack/prompts";
import { FONTS, type AUTH_PROVIDERS, type EMAIL_PROVIDERS, type LOGIN_METHODS, type PAYMENT_METHODS, type STORAGE_PROVIDERS } from "@pogocart/core/config";
import { setupReport } from "@pogocart/core/setup";
import { doctor } from "./doctor";
import { readConfig, readRawConfig, saveEnv, writeConfig } from "./files";

function answer<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) {
    p.cancel("Setup stopped. Run `npm run setup` to continue any time.");
    process.exit(1);
  }
  return value as Exclude<T, symbol>;
}

const SECRET = /KEY|SECRET|TOKEN|DATABASE_URL/;
const isPublic = (name: string) => name.startsWith("NEXT_PUBLIC_") || name.endsWith("_ID");

export async function setup(): Promise<void> {
  const config = readRawConfig();
  const current = readConfig();
  p.intro("PogoCart setup");
  p.log.info("Press Enter to keep what's shown. Anything you skip can be added later.");

  const text = async (message: string, initialValue: string, validate?: (value: string | undefined) => string | undefined) =>
    answer(await p.text({ message, initialValue, validate })) ?? "";
  const filled = (value: string | undefined) => (value?.trim() ? undefined : "Please type something");
  const hex = (value: string | undefined) => (/^#[0-9a-f]{6}$/i.test(value ?? "") ? undefined : "Use a colour code such as #1F4BFF");

  config.store = {
    ...config.store,
    name: await text("What is your store called?", current.store.name, filled),
    tagline: await text("A short line for the home page", current.store.tagline),
    supportEmail: await text("Which email should customers write to?", current.store.supportEmail, (v) => (/^\S+@\S+\.\S+$/.test(v ?? "") ? undefined : "Enter an email address")),
    currency: (await text("Currency code", current.store.currency, (v) => (/^[a-z]{3}$/i.test(v ?? "") ? undefined : "Three letters, such as USD, EUR or INR"))).toUpperCase(),
    countries: (await text("Countries you ship to, as two-letter codes", current.store.countries.join(", "), (v) => (/^\s*[a-z]{2}(\s*,\s*[a-z]{2})*\s*$/i.test(v ?? "") ? undefined : "For example: US, CA, GB"))).toUpperCase().split(",").map((c) => c.trim()),
  };
  config.brand = {
    ...config.brand,
    primary: await text("Main brand colour", current.brand.primary, hex),
    accent: await text("Accent colour", current.brand.accent, hex),
    font: answer(await p.select<(typeof FONTS)[number]>({
      message: "Lettering style", initialValue: current.brand.font,
      options: [{ value: "bricolage", label: "Bricolage", hint: "bold and friendly" }, { value: "figtree", label: "Figtree", hint: "clean and simple" }, { value: "fraunces", label: "Fraunces", hint: "classic serif" }, { value: "geist", label: "Geist", hint: "precise and technical" }],
    })),
  };
  config.auth = {
    provider: answer(await p.select<(typeof AUTH_PROVIDERS)[number]>({
      message: "How should people log in?", initialValue: current.auth.provider,
      options: [{ value: "auto", label: "Clerk when its keys are set, built-in login until then", hint: "recommended" }, { value: "clerk", label: "Clerk only", hint: "hosted service" }, { value: "better-auth", label: "Built-in login", hint: "self-hosted, no account needed" }],
    })),
    methods: answer(await p.multiselect<(typeof LOGIN_METHODS)[number]>({
      message: "Login methods (space to choose)", initialValues: current.auth.methods,
      options: [{ value: "email", label: "Email and password" }, { value: "google", label: "Google" }, { value: "phone", label: "Phone code" }],
    })),
  };
  config.payments = answer(await p.multiselect<(typeof PAYMENT_METHODS)[number]>({
    message: "Payment methods", initialValues: current.payments,
    options: [{ value: "stripe", label: "Cards and wallets", hint: "Stripe" }, { value: "cod", label: "Cash on delivery" }],
  }));
  config.storage = answer(await p.select<(typeof STORAGE_PROVIDERS)[number]>({
    message: "Where should product pictures be kept?", initialValue: current.storage,
    options: [{ value: "local", label: "On this server", hint: "no keys; not for Vercel" }, { value: "r2", label: "Cloudflare R2" }, { value: "s3", label: "Amazon S3" }, { value: "cloudinary", label: "Cloudinary" }],
  }));
  config.email = answer(await p.select<(typeof EMAIL_PROVIDERS)[number]>({
    message: "How should order emails be sent?", initialValue: current.email,
    options: [{ value: "console", label: "Print them in the terminal", hint: "for trying things out" }, { value: "resend", label: "Resend" }],
  }));
  writeConfig(config);
  p.log.success("Saved store.config.json");

  if (!process.env.BETTER_AUTH_SECRET) saveEnv({ BETTER_AUTH_SECRET: randomBytes(32).toString("hex") });

  const ask = answer(await p.confirm({ message: "Add your keys now? You can skip any of them.", initialValue: false }));
  if (ask) {
    for (const item of setupReport(readConfig())) {
      const missing = item.env.filter((e) => !e.set);
      if (missing.length === 0) continue;
      p.log.step(`${item.label}: ${item.using}\n${item.note}${item.link ? `\n${item.link}` : ""}`);
      for (const { name } of missing) {
        const value = SECRET.test(name) && !isPublic(name) ? await p.password({ message: name }) : await p.text({ message: name });
        const clean = (answer(value) ?? "").trim();
        if (clean) saveEnv({ [name]: clean });
      }
    }
    p.log.success("Saved .env");
  }
  await doctor();
  p.outro("Start your store with: npm run dev");
}

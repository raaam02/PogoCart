import { z } from "zod";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour such as #1F4BFF");

export const FONTS = ["bricolage", "figtree", "fraunces", "geist"] as const;
export const LOGIN_METHODS = ["email", "google", "phone"] as const;
export const PAYMENT_METHODS = ["stripe", "cod"] as const;
export const STORAGE_PROVIDERS = ["local", "s3", "r2", "cloudinary"] as const;
export const EMAIL_PROVIDERS = ["console", "resend"] as const;
export const AUTH_PROVIDERS = ["auto", "clerk", "better-auth"] as const;

/** Everything about a store that is not a secret. Secrets live in `.env`. */
export const configSchema = z.strictObject({
  $schema: z.string().optional(),
  store: z.strictObject({
    name: z.string().min(1).describe("Shown in the header, emails and page titles"),
    tagline: z.string().default(""),
    description: z.string().default("").describe("Used by search engines"),
    supportEmail: z.email(),
    currency: z.string().regex(/^[A-Z]{3}$/).default("USD").describe("ISO 4217 code"),
    locale: z.string().default("en-US").describe("Controls number and date formatting"),
    countries: z.array(z.string().regex(/^[A-Z]{2}$/)).min(1).default(["US"]).describe("Countries you ship to"),
  }),
  brand: z.strictObject({
    primary: hex.default("#1F4BFF"),
    accent: hex.default("#FF7A45"),
    font: z.enum(FONTS).default("bricolage"),
    radius: z.number().min(0).max(32).default(14).describe("Corner radius in pixels"),
    mode: z.enum(["light", "dark", "system"]).default("light"),
  }),
  auth: z.strictObject({
    provider: z.enum(AUTH_PROVIDERS).default("auto")
      .describe("auto uses Clerk when its keys are set and Better Auth otherwise"),
    methods: z.array(z.enum(LOGIN_METHODS)).min(1).default(["email"]),
  }),
  payments: z.array(z.enum(PAYMENT_METHODS)).default(["cod"]),
  storage: z.enum(STORAGE_PROVIDERS).default("local"),
  email: z.enum(EMAIL_PROVIDERS).default("console"),
  shipping: z.strictObject({
    flatRate: z.number().min(0).default(0).describe("In your currency, e.g. 5.99"),
    freeOver: z.number().min(0).nullable().default(null).describe("Free shipping from this subtotal"),
  }),
  tax: z.strictObject({
    rate: z.number().min(0).max(100).default(0).describe("Percent"),
    inclusive: z.boolean().default(true).describe("true when product prices already include tax"),
    label: z.string().default("Tax"),
  }),
});

export type StoreConfig = z.infer<typeof configSchema>;

export function parseConfig(input: unknown): StoreConfig {
  const result = configSchema.safeParse(input);
  if (result.success) return result.data;
  throw new Error(`store.config.json is not valid:\n${z.prettifyError(result.error)}`);
}

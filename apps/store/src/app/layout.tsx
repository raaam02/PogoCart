import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/geist";
import "./globals.css";
import { themeCss } from "@pogocart/core/theme";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { authProvider } from "@/server/session";
import { config } from "@/store-config";

const { name, tagline, description, locale } = config.store;

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(process.env.STORE_URL || "http://localhost:3000"),
    title: { default: tagline ? `${name}: ${tagline}` : name, template: `%s | ${name}` },
    description: description || tagline,
    openGraph: { siteName: name, type: "website" },
  };
}

export const viewport: Viewport = { themeColor: config.brand.primary };
// Carts, prices and login state are read on every request.
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  let content = children;
  if (authProvider === "clerk") {
    const { ClerkProvider } = await import("@clerk/nextjs");
    const key = "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"; // read at run time, not baked in at build time
    content = <ClerkProvider publishableKey={process.env[key]} signInUrl="/login" appearance={{ variables: { colorPrimary: config.brand.primary } }}>{children}</ClerkProvider>;
  }
  return (
    <html lang={locale}>
      <head><style dangerouslySetInnerHTML={{ __html: themeCss(config.brand) }} /></head>
      <body>{content}</body>
    </html>
  );
}

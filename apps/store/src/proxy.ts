import { clerkMiddleware } from "@clerk/nextjs/server";
import { resolveAuthProvider } from "@pogocart/core/setup";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { config as store } from "@/store-config";

// Read by name at run time: Next.js would otherwise bake NEXT_PUBLIC_ values in when the app is built.
// Clerk reads CLERK_SECRET_KEY itself; passing it here would demand an extra encryption key.
const publishableKey = "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY";

const clerk = resolveAuthProvider(store) === "clerk"
  ? clerkMiddleware({ publishableKey: process.env[publishableKey], signInUrl: "/login" })
  : null;

export function proxy(request: NextRequest, event: NextFetchEvent) {
  return clerk ? clerk(request, event) : NextResponse.next();
}

export const config = { matcher: ["/((?!_next|uploads|demo|.*\\.(?:svg|png|jpg|ico|webp|txt|xml)$).*)"] };

import { isDemo } from "@pogocart/core";
import { ROLE_INFO } from "@pogocart/core/permissions";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForms } from "@/components/auth-forms";
import { loginMethods } from "@/server/auth";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/server/db";
import { authProvider, getUser } from "@/server/session";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

/** Only paths on this site, so a crafted link cannot send people elsewhere after login. */
const safePath = (path: string | undefined) => (path && /^\/(?![/\\])[^\\]*$/.test(path) ? path : "/account");

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const target = safePath(Array.isArray(next) ? next[0] : next);
  if (await getUser()) redirect(target);
  if (authProvider === "clerk") {
    const { SignIn } = await import("@clerk/nextjs");
    return <div className="grid place-items-center px-4 pt-16"><SignIn path="/login" withSignUp forceRedirectUrl={target} signUpForceRedirectUrl={target} /></div>;
  }
  const demo = isDemo() && loginMethods.email ? DEMO_ACCOUNTS.map(({ email, role }) => ({ email, password: DEMO_PASSWORD, role: ROLE_INFO[role].label })) : [];
  return (
    <div className="mx-auto max-w-md px-4 pt-14">
      <h1 className="mb-8 text-4xl font-extrabold">Log in</h1>
      <LoginForms methods={loginMethods} next={target} demo={demo} />
    </div>
  );
}

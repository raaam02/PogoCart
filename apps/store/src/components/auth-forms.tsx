"use client";

import { createAuthClient } from "better-auth/react";
import { phoneNumberClient } from "better-auth/client/plugins";
import { useState, useTransition, type FormEvent } from "react";
import type { LoginMethods } from "@/server/auth";

const client = createAuthClient({ plugins: [phoneNumberClient()] });
type Result = { error: { message?: string; status: number } | null };
const explain = ({ error }: Result) => (error ? (error.status === 429 ? "Too many tries. Wait a minute, then try again." : (error.message ?? "That didn't work. Please try again.")) : null);
// A full page load makes the header, cart and server pages pick up the new session.
const go = (path: string) => window.location.assign(path);

function useSubmit(run: (data: Record<string, string>) => Promise<string | null | void>) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    start(async () => setError((await run(data)) ?? null));
  };
  const alert = error && <p role="alert" className="rounded-control bg-danger-soft p-3 text-danger">{error}</p>;
  return { pending, onSubmit, alert, clear: () => setError(null) };
}

export function LoginForms({ methods, next, demo }: { methods: LoginMethods; next: string; demo: { email: string; password: string; role: string }[] }) {
  const [tab, setTab] = useState<"email" | "phone">(methods.email ? "email" : "phone");
  return (
    <div className="grid gap-5">
      {methods.google && <button onClick={() => client.signIn.social({ provider: "google", callbackURL: next })} className="btn btn-quiet min-h-12 w-full">Continue with Google</button>}
      {methods.email && methods.phone && (
        <div className="grid grid-cols-2 rounded-control bg-surface p-1">
          {(["email", "phone"] as const).map((id) => <button key={id} onClick={() => setTab(id)} aria-pressed={tab === id} className={`min-h-10 rounded-[inherit] font-semibold ${tab === id ? "bg-bg" : "text-muted"}`}>{id === "email" ? "Email" : "Phone"}</button>)}
        </div>
      )}
      {methods.email && tab === "email" && <EmailForm next={next} />}
      {methods.phone && tab === "phone" && <PhoneForm next={next} />}
      {demo.length > 0 && (
        <div className="rounded-control bg-accent-soft p-4">
          <p className="font-semibold">Demo accounts</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {demo.map(({ email, password, role }) => (
              <button key={email} onClick={async () => { await client.signIn.email({ email, password }); go(role === "Customer" ? next : "/admin"); }} className="btn btn-quiet">Log in as {role.toLowerCase()}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function EmailForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [sent, setSent] = useState(false);
  const { pending, onSubmit, alert, clear } = useSubmit(async ({ name = "", email = "", password = "" }) => {
    if (mode === "forgot") {
      const message = explain(await client.requestPasswordReset({ email, redirectTo: "/reset-password" }));
      setSent(!message);
      return message;
    }
    const message = explain(mode === "signup" ? await client.signUp.email({ name, email, password }) : await client.signIn.email({ email, password }));
    if (!message) go(next);
    return message;
  });
  if (sent) return <p role="status" className="rounded-control bg-good-soft p-4 text-good">If that address has an account, a reset link is on its way.</p>;
  const link = (to: typeof mode, label: string) => <button type="button" onClick={() => { clear(); setMode(to); }} className="font-semibold text-primary-text underline">{label}</button>;
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      {mode === "signup" && <label className="font-medium">Name<input name="name" required autoComplete="name" className="field mt-1" /></label>}
      <label className="font-medium">Email<input name="email" type="email" required autoComplete="email" className="field mt-1" /></label>
      {mode !== "forgot" && <label className="font-medium">Password<input name="password" type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} className="field mt-1" />{mode === "signup" && <span className="mt-1 block text-sm font-normal text-muted">At least 8 characters</span>}</label>}
      {alert}
      <button disabled={pending} className="btn btn-primary min-h-12">{pending ? "One moment…" : { login: "Log in", signup: "Create account", forgot: "Email me a reset link" }[mode]}</button>
      <p className="flex flex-wrap justify-between gap-2">{mode === "login" ? <>{link("signup", "Create an account")}{link("forgot", "Forgot password?")}</> : link("login", "Back to log in")}</p>
    </form>
  );
}

function PhoneForm({ next }: { next: string }) {
  const [phone, setPhone] = useState<string>();
  const { pending, onSubmit, alert, clear } = useSubmit(async ({ number = "", code = "" }) => {
    if (!phone) {
      const clean = number.replace(/[\s().-]/g, "");
      const message = explain(await client.phoneNumber.sendOtp({ phoneNumber: clean }));
      if (!message) setPhone(clean);
      return message;
    }
    const message = explain(await client.phoneNumber.verify({ phoneNumber: phone, code: code.trim() }));
    if (!message) go(next);
    return message;
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      {phone ? (
        <label key="code" className="font-medium">Code sent to {phone}<input name="code" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" className="field mt-1 text-xl tracking-[0.3em]" /></label>
      ) : (
        <label key="number" className="font-medium">Phone number<input name="number" type="tel" required autoComplete="tel" placeholder="+1 555 010 0199" className="field mt-1" /><span className="mt-1 block text-sm font-normal text-muted">Start with + and your country code</span></label>
      )}
      {alert}
      <button disabled={pending} className="btn btn-primary min-h-12">{pending ? "One moment…" : phone ? "Log in" : "Text me a code"}</button>
      {phone && <button type="button" onClick={() => { clear(); setPhone(undefined); }} className="justify-self-start font-semibold text-primary-text underline">Use a different number</button>}
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { pending, onSubmit, alert } = useSubmit(async ({ password = "" }) => {
    const message = explain(await client.resetPassword({ newPassword: password, token }));
    if (!message) go("/login");
    return message;
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <label className="font-medium">New password<input name="password" type="password" required minLength={8} autoComplete="new-password" className="field mt-1" /><span className="mt-1 block text-sm font-normal text-muted">At least 8 characters</span></label>
      {alert}
      <button disabled={pending} className="btn btn-primary min-h-12">{pending ? "Saving…" : "Save password"}</button>
    </form>
  );
}

export function SignOutButton() {
  return <button onClick={async () => { await client.signOut(); go("/"); }} className="btn btn-quiet">Log out</button>;
}

import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "New password", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <div className="mx-auto max-w-md px-4 pt-14">
      <h1 className="mb-8 text-4xl font-extrabold">{token ? "Choose a new password" : "This link has expired"}</h1>
      {token ? <ResetForm token={token} /> : <Link href="/login" className="btn btn-primary">Ask for a new link</Link>}
    </div>
  );
}

import { listCustomerOrders } from "@pogocart/core";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth-forms";
import { date, money } from "@/components/format";
import { ProductImage } from "@/components/product-image";
import { StatusBadge } from "@/components/status";
import { getDb } from "@/server/db";
import { authProvider, getUser } from "@/server/session";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

async function AccountMenu() {
  if (authProvider !== "clerk") return <SignOutButton />;
  const { UserButton } = await import("@clerk/nextjs");
  return <UserButton />;
}

export default async function AccountPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/account");
  const orders = await listCustomerOrders(await getDb(), user.id);
  return (
    <div className="wrap max-w-5xl pt-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="text-5xl font-extrabold">Your orders</h1><p className="mt-2 text-muted">{[user.name, user.email].filter(Boolean).join(", ")}</p></div>
        <AccountMenu />
      </div>
      {orders.length === 0 ? (
        <div className="mt-10 rounded-box bg-surface px-6 py-16 text-center"><p className="text-lg">You haven't ordered anything yet.</p><Link href="/products" className="btn btn-primary mt-4">Browse products</Link></div>
      ) : (
        <ul className="mt-10 divide-y divide-line border-y border-line">
          {orders.map((order) => (
            <li key={order.id}>
              <Link href={`/order/${order.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5 hover:bg-surface">
                <div className="flex -space-x-3">{order.items.slice(0, 3).map((item) => <span key={item.id} className="block size-14 overflow-hidden rounded-control border-2 border-bg bg-surface"><ProductImage src={item.image} alt="" sizes="56px" /></span>)}</div>
                <div className="mr-auto"><p className="font-semibold">Order #{order.number}</p><p className="text-sm text-muted">{date(order.createdAt)}</p></div>
                <StatusBadge status={order.status} customer />
                <span className="w-24 text-right font-semibold tabular-nums">{money(order.total, order.currency)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

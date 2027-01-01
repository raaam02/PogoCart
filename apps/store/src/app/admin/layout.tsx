import { can, isDemo, isStaff, ROLE_INFO, type Permission } from "@pogocart/core";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminNav, type NavItem } from "@/components/admin/nav";
import { getUser } from "@/server/session";
import { config } from "@/store-config";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false } };

const ITEMS: (NavItem & { permission: Permission })[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard", permission: "dashboard:read" },
  { href: "/admin/orders", label: "Orders", icon: "orders", permission: "orders:read" },
  { href: "/admin/products", label: "Products", icon: "products", permission: "products:read" },
  { href: "/admin/people", label: "People", icon: "people", permission: "customers:read" },
  { href: "/admin/activity", label: "Activity", icon: "activity", permission: "activity:read" },
  { href: "/admin/setup", label: "Setup", icon: "setup", permission: "setup:read" },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login?next=/admin");
  if (!isStaff(user.role)) notFound();
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="flex flex-col gap-4 border-line bg-surface p-4 max-md:border-b md:sticky md:top-0 md:h-dvh md:border-r">
        <div className="flex items-center justify-between px-3 pt-1">
          <p className="truncate font-display text-lg font-extrabold">{config.store.name}</p>
          <Link href="/" className="text-sm font-medium underline">View store</Link>
        </div>
        <AdminNav items={ITEMS.filter((item) => can(user.role, item.permission)).map(({ permission: _, ...item }) => item)} />
        <div className="mt-auto px-3 pb-1 text-sm max-md:hidden">
          {isDemo() && <p className="mb-3 rounded-control bg-accent-soft p-3">Demo mode. The order history is sample data.</p>}
          <p className="font-semibold">{user.name}</p>
          <p className="text-muted">{ROLE_INFO[user.role].label}</p>
          <Link href="/account" className="mt-1 inline-block underline">Account</Link>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-8 md:px-10">{children}</main>
    </div>
  );
}

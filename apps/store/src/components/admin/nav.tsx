"use client";

import { Activity, Boxes, ChartNoAxesColumn, PlugZap, ReceiptText, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS = { dashboard: ChartNoAxesColumn, orders: ReceiptText, products: Boxes, people: UsersRound, activity: Activity, setup: PlugZap };
export interface NavItem { href: string; label: string; icon: keyof typeof ICONS }

export function AdminNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map(({ href, label, icon }) => {
        const Icon = ICONS[icon];
        const active = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-3 rounded-control px-3 font-medium transition-colors ${active ? "bg-primary text-on-primary" : "hover:bg-bg"}`}>
            <Icon aria-hidden className="size-[1.1rem]" />{label}
          </Link>
        );
      })}
    </nav>
  );
}

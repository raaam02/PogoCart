import { adminListOrders, type OrderStatus } from "@pogocart/core";
import type { Metadata } from "next";
import Link from "next/link";
import { date, money } from "@/components/format";
import { StatusBadge } from "@/components/status";
import { getDb } from "@/server/db";
import { requirePage } from "@/server/session";

export const metadata: Metadata = { title: "Orders" };

const TABS: [value: OrderStatus | "", label: string][] = [["", "All"], ["confirmed", "To ship"], ["shipped", "Shipped"], ["delivered", "Delivered"], ["pending", "Awaiting payment"], ["cancelled", "Cancelled"]];

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; search?: string }> }) {
  await requirePage("orders:read");
  const query = await searchParams;
  const status = TABS.find(([value]) => value && value === query.status)?.[0] || undefined;
  const search = typeof query.search === "string" ? query.search.trim() : "";
  const orders = await adminListOrders(await getDb(), { status, search });
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Orders</h1>
        <form className="w-full max-w-xs">{status && <input type="hidden" name="status" value={status} />}<input type="search" name="search" defaultValue={search} aria-label="Search orders" placeholder="Order number or email" className="field" /></form>
      </div>
      <nav aria-label="Filter orders" className="mt-6 flex gap-1 overflow-x-auto">
        {TABS.map(([value, label]) => <Link key={value} href={`/admin/orders${value ? `?status=${value}` : ""}`} aria-current={(status ?? "") === value ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center rounded-full px-4 font-medium ${(status ?? "") === value ? "bg-fg text-bg" : "hover:bg-surface"}`}>{label}</Link>)}
      </nav>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[42rem] text-left">
          <thead className="text-sm text-muted"><tr className="border-b border-line"><th className="py-3 font-medium">Order</th><th className="font-medium">Customer</th><th className="font-medium">Date</th><th className="font-medium">Items</th><th className="font-medium">Payment</th><th className="font-medium">Status</th><th className="text-right font-medium">Total</th></tr></thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="relative border-b border-line hover:bg-surface">
                <td className="py-3 font-semibold tabular-nums"><Link href={`/admin/orders/${order.id}`} className="after:absolute after:inset-0">#{order.number}</Link></td>
                <td className="max-w-52 truncate pr-4">{order.address.name}</td><td className="whitespace-nowrap pr-4">{date(order.createdAt)}</td>
                <td className="tabular-nums">{order.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
                <td className="capitalize">{order.paymentMethod === "cod" && order.paymentStatus === "unpaid" ? "On delivery" : order.paymentStatus}</td>
                <td><StatusBadge status={order.status} /></td><td className="text-right tabular-nums">{money(order.total, order.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && <p className="py-16 text-center text-muted">{search || status ? "No orders match." : "Your first order will show up here."}</p>}
        {orders.length === 200 && <p className="py-4 text-sm text-muted">Showing the latest 200. Search to find older orders.</p>}
      </div>
    </>
  );
}

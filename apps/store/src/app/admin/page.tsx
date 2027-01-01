import { adminListOrders, can, dashboardStats } from "@pogocart/core";
import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { money } from "@/components/format";
import { StatusBadge } from "@/components/status";
import { getDb } from "@/server/db";
import { getUser, requirePage } from "@/server/session";
import { config } from "@/store-config";

function Change({ now, before }: { now: number; before: number }) {
  if (!before) return <p className="text-sm text-muted">No sales in the 30 days before</p>;
  const percent = Math.round(((now - before) / before) * 100);
  const Icon = percent < 0 ? ArrowDown : ArrowUp;
  return <p className="flex items-center gap-1 text-sm text-muted">{percent !== 0 && <Icon aria-hidden className={`size-4 ${percent < 0 ? "text-danger" : "text-good"}`} />}{percent === 0 ? "Same as" : `${Math.abs(percent)}% ${percent < 0 ? "below" : "above"}`} the 30 days before</p>;
}

export default async function DashboardPage() {
  const user = await getUser();
  // Roles without sales figures start on the page they work with.
  if (user && !can(user.role, "dashboard:read")) redirect(can(user.role, "orders:read") ? "/admin/orders" : "/admin/products");
  await requirePage("dashboard:read");
  const db = await getDb();
  const [{ current, previous, series, top, lowStock, toShip }, orders] = await Promise.all([dashboardStats(db), adminListOrders(db)]);
  const average = (s: { revenue: number; orders: number }) => (s.orders ? Math.round(s.revenue / s.orders) : 0);
  const label = new Intl.DateTimeFormat(config.store.locale, { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl font-extrabold">Last 30 days</h1></div>
        {toShip > 0 && <Link href="/admin/orders?status=confirmed" className="btn btn-primary">{toShip} {toShip === 1 ? "order" : "orders"} to ship <ArrowRight aria-hidden className="size-4" /></Link>}
      </div>
      <section className="mt-6 rounded-box border border-line p-5 sm:p-7">
        <div className="mb-8 flex flex-wrap gap-x-14 gap-y-6">
          <div><h2 className="font-body text-sm font-medium tracking-normal text-muted">Revenue</h2><p className="my-1 font-display text-4xl font-extrabold tracking-tight">{money(current.revenue)}</p><Change now={current.revenue} before={previous.revenue} /></div>
          <div><h2 className="font-body text-sm font-medium tracking-normal text-muted">Orders</h2><p className="my-1 font-display text-4xl font-extrabold tracking-tight">{current.orders}</p><Change now={current.orders} before={previous.orders} /></div>
          <div><h2 className="font-body text-sm font-medium tracking-normal text-muted">Average order</h2><p className="my-1 font-display text-4xl font-extrabold tracking-tight">{money(average(current))}</p><Change now={average(current)} before={average(previous)} /></div>
        </div>
        <h2 className="mb-6 text-lg font-bold">Revenue per day</h2>
        <RevenueChart days={series.map((d) => ({ ...d, label: label.format(new Date(d.day)) }))} />
      </section>
      <div className="mt-10 grid gap-10 xl:grid-cols-[1.6fr_1fr]">
        <section>
          <div className="mb-3 flex items-baseline justify-between"><h2 className="text-xl font-bold">Latest orders</h2><Link href="/admin/orders" className="font-medium underline">All orders</Link></div>
          <ul className="divide-y divide-line border-y border-line">
            {orders.slice(0, 7).map((order) => (
              <li key={order.id}><Link href={`/admin/orders/${order.id}`} className="flex items-center gap-4 py-3 hover:bg-surface"><span className="w-14 font-semibold tabular-nums">#{order.number}</span><span className="min-w-0 flex-1 truncate">{order.address.name}</span><StatusBadge status={order.status} /><span className="w-20 text-right tabular-nums">{money(order.total, order.currency)}</span></Link></li>
            ))}
            {orders.length === 0 && <li className="py-8 text-center text-muted">Your first order will show up here.</li>}
          </ul>
        </section>
        <div className="grid content-start gap-10">
          <section>
            <h2 className="mb-3 text-xl font-bold">Running low</h2>
            <ul className="divide-y divide-line border-y border-line">
              {lowStock.map((item) => <li key={`${item.productId}${item.variant}`}><Link href={`/admin/products/${item.productId}`} className="flex justify-between gap-4 py-3 hover:bg-surface"><span>{item.product}{item.variant !== "Default" && <span className="text-muted"> {item.variant}</span>}</span><span className={`font-semibold ${item.stock ? "text-warn" : "text-danger"}`}>{item.stock ? `${item.stock} left` : "Sold out"}</span></Link></li>)}
              {lowStock.length === 0 && <li className="py-3 text-muted">Everything is well stocked.</li>}
            </ul>
          </section>
          <section>
            <h2 className="mb-3 text-xl font-bold">Best sellers</h2>
            <ol className="divide-y divide-line border-y border-line">
              {top.map((item) => <li key={item.name} className="flex justify-between gap-4 py-3"><span>{item.name}</span><span className="tabular-nums text-muted">{item.sold} sold</span></li>)}
              {top.length === 0 && <li className="py-3 text-muted">No sales in this period.</li>}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}

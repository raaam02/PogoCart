import { can, getOrder } from "@pogocart/core";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderActions } from "@/components/admin/order-actions";
import { countryName, dateTime, money, optionName } from "@/components/format";
import { ProductImage } from "@/components/product-image";
import { StatusBadge } from "@/components/status";
import { TotalsTable } from "@/components/totals";
import { getDb } from "@/server/db";
import { requirePage } from "@/server/session";

export const metadata: Metadata = { title: "Order" };
const METHOD = { stripe: "Stripe", cod: "Cash on delivery", test: "Test payment" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("orders:read");
  const order = await getOrder(await getDb(), (await params).id);
  if (!order) notFound();
  const { address } = order;
  return (
    <>
      <Link href="/admin/orders" className="font-medium underline">All orders</Link>
      <h1 className="mt-3 flex flex-wrap items-center gap-3 text-3xl font-extrabold">Order #{order.number} <span className="font-body tracking-normal"><StatusBadge status={order.status} /></span></h1>
      <p className="mt-1 text-muted">{dateTime(order.createdAt)}</p>
      <div className="mt-8 grid gap-10 xl:grid-cols-[1.6fr_1fr]">
        <div>
          <ul className="divide-y divide-line border-y border-line">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center gap-4 py-3"><div className="size-16 shrink-0 overflow-hidden rounded-control bg-surface"><ProductImage src={item.image} alt="" sizes="64px" /></div><div className="flex-1"><p className="font-semibold">{item.productName}</p><p className="text-sm text-muted">{optionName(item.variantName)}</p></div><span className="tabular-nums">{item.quantity} × {money(item.unitPrice, order.currency)}</span></li>
            ))}
          </ul>
          <div className="ml-auto mt-6 max-w-xs"><TotalsTable {...order} /></div>
        </div>
        <div className="grid content-start gap-6">
          {can(user.role, "orders:write") && <OrderActions id={order.id} status={order.status} paymentStatus={order.paymentStatus} />}
          <dl className="grid gap-5 rounded-box bg-surface p-6">
            <div><dt className="text-sm text-muted">Customer</dt><dd className="font-semibold">{address.name}</dd><dd><a href={`mailto:${order.email}`} className="break-all underline">{order.email}</a></dd><dd><a href={`tel:${address.phone}`} className="underline">{address.phone}</a></dd></div>
            <div><dt className="text-sm text-muted">Deliver to</dt><dd>{[address.line1, address.line2, [address.city, address.region, address.postalCode].filter(Boolean).join(", "), countryName(address.country)].filter(Boolean).map((text, i) => <span key={i} className="block">{text}</span>)}</dd></div>
            <div><dt className="text-sm text-muted">Payment</dt><dd>{METHOD[order.paymentMethod]}, {order.paymentStatus}</dd></div>
            {order.tracking && <div><dt className="text-sm text-muted">Tracking</dt><dd className="break-all">{order.tracking}</dd></div>}
          </dl>
        </div>
      </div>
    </>
  );
}

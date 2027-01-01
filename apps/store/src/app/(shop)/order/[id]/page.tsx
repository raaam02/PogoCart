import { getOrder } from "@pogocart/core";
import { Check } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { countryName, date, money, optionName } from "@/components/format";
import { ProductImage } from "@/components/product-image";
import { StatusBadge } from "@/components/status";
import { TotalsTable } from "@/components/totals";
import { getDb } from "@/server/db";
import { resumePayment } from "../../actions";

// The link is the key to this page, so it stays out of search engines and is not sent to other sites.
export const metadata: Metadata = { title: "Your order", robots: { index: false }, referrer: "no-referrer" };

const STEPS = ["confirmed", "shipped", "delivered"] as const;
const STEP_LABEL = { confirmed: "Order received", shipped: "Shipped", delivered: "Delivered" };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ placed?: string }> }) {
  const [{ id }, { placed }] = await Promise.all([params, searchParams]);
  const order = await getOrder(await getDb(), id);
  if (!order) notFound();
  const confirming = order.status === "pending" && placed === "1";
  const title = confirming ? "Confirming your payment" : order.status === "pending" ? "Payment not finished" : order.status === "cancelled" ? "This order was cancelled" : placed ? `Thanks, ${order.address.name.split(" ")[0]}!` : `Order #${order.number}`;
  const reached = STEPS.indexOf(order.status as (typeof STEPS)[number]);

  return (
    <div className="wrap max-w-5xl pt-12">
      {confirming && <AutoRefresh />}
      <h1 className="text-5xl font-extrabold">{title}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-3 text-muted">Order #{order.number}, placed {date(order.createdAt)} <StatusBadge status={order.status} customer /></p>
      {placed && !confirming && reached >= 0 && <p className="mt-3">We've sent the details to <strong>{order.email}</strong>. Keep this page's link to check on your order.</p>}
      {confirming && <p role="status" className="mt-3">This usually takes a few seconds. This page updates by itself.</p>}
      {order.status === "pending" && !confirming && order.paymentSessionId && (
        <form action={resumePayment.bind(null, order.id)} className="mt-6"><p className="mb-3">Your items are held for about 30 minutes from when you ordered.</p><button className="btn btn-primary">Finish paying</button></form>
      )}
      {reached >= 0 && (
        <ol className="mt-10 grid grid-cols-3 gap-2">
          {STEPS.map((step, i) => (
            <li key={step} aria-current={i === reached ? "step" : undefined}>
              <div className={`h-1.5 rounded-full ${i <= reached ? "bg-primary" : "bg-line"}`} />
              <p className={`mt-2 flex items-center gap-1.5 text-sm ${i <= reached ? "font-semibold" : "text-muted"}`}>{i <= reached && <Check aria-hidden className="size-4" />}{STEP_LABEL[step]}</p>
            </li>
          ))}
        </ol>
      )}
      {order.tracking && <p className="mt-6">Tracking: <strong className="break-all">{order.tracking}</strong></p>}
      <div className="mt-10 grid gap-10 md:grid-cols-[1.5fr_1fr]">
        <ul className="h-fit divide-y divide-line border-y border-line">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center gap-4 py-4">
              <div className="size-20 shrink-0 overflow-hidden rounded-control bg-surface"><ProductImage src={item.image} alt="" sizes="80px" /></div>
              <div className="flex-1"><p className="font-semibold">{item.productName}</p><p className="text-sm text-muted">{[optionName(item.variantName), `Qty ${item.quantity}`].filter(Boolean).join(", ")}</p></div>
              <span className="tabular-nums">{money(item.unitPrice * item.quantity, order.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="h-fit rounded-box bg-surface p-6">
          <TotalsTable {...order} />
          <p className="mt-4 text-sm text-muted">{order.paymentStatus === "refunded" ? "Refunded" : order.paymentStatus === "paid" ? "Paid" : order.paymentMethod === "cod" && order.status !== "cancelled" ? "Pay on delivery" : "Not paid"}</p>
          <address className="mt-6 border-t border-line pt-5 not-italic leading-relaxed">
            <strong>{order.address.name}</strong><br />{order.address.line1}<br />{order.address.line2 && <>{order.address.line2}<br /></>}
            {[order.address.city, order.address.region, order.address.postalCode].filter(Boolean).join(", ")}<br />{countryName(order.address.country)}
          </address>
        </div>
      </div>
    </div>
  );
}

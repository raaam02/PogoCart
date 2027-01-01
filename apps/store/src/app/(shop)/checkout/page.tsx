import { availablePayments, calculateTotals, isDemo } from "@pogocart/core";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckoutForm } from "@/components/checkout-form";
import { countryName, money, optionName } from "@/components/format";
import { ProductImage } from "@/components/product-image";
import { TotalsTable } from "@/components/totals";
import { getCart } from "@/server/cart";
import { getUser } from "@/server/session";
import { config } from "@/store-config";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

const PAYMENTS = {
  test: { label: "Test payment", note: "Demo only. No money moves." },
  stripe: { label: "Card or wallet", note: "You'll finish on Stripe's secure payment page." },
  cod: { label: "Cash on delivery", note: "Pay the courier when your order arrives." },
};

export default async function CheckoutPage() {
  const [lines, user] = await Promise.all([getCart(), getUser()]);
  if (lines.length === 0) {
    return (
      <div className="wrap grid justify-items-center gap-4 pt-24 text-center">
        <h1 className="text-4xl font-extrabold">Your cart is empty</h1>
        <Link href="/products" className="btn btn-primary">Browse products</Link>
      </div>
    );
  }
  return (
    <div className="wrap grid gap-12 pt-10 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
      <div>
        <h1 className="mb-8 text-5xl font-extrabold">Checkout</h1>
        {!user && <p className="mb-8">Have an account? <Link href="/login?next=/checkout" className="font-semibold text-primary-text underline">Log in</Link> to keep this order in your history. You can also check out as a guest.</p>}
        <CheckoutForm
          countries={config.store.countries.map((code) => ({ code, name: countryName(code) }))}
          payments={availablePayments(config, isDemo()).map((id) => ({ id, ...PAYMENTS[id] }))}
          defaults={{ email: user?.email ?? "", name: user && !user.name.startsWith("+") ? user.name : "" }} />
      </div>
      <aside aria-label="Order summary" className="h-fit rounded-box bg-surface p-6 max-lg:order-first lg:sticky lg:top-24">
        <ul className="mb-6 grid gap-4">
          {lines.map((line) => (
            <li key={line.variantId} className="flex items-center gap-4">
              <div className="size-16 shrink-0 overflow-hidden rounded-control bg-bg"><ProductImage src={line.image} alt="" sizes="64px" /></div>
              <div className="min-w-0 flex-1"><p className="font-semibold">{line.productName}</p><p className="text-sm text-muted">{[optionName(line.variantName), `Qty ${line.quantity}`].filter(Boolean).join(", ")}</p></div>
              <span className="tabular-nums">{money(line.unitPrice * line.quantity)}</span>
            </li>
          ))}
        </ul>
        <TotalsTable {...calculateTotals(lines, config)} taxLabel={config.tax.label} taxInclusive={config.tax.inclusive} />
      </aside>
    </div>
  );
}

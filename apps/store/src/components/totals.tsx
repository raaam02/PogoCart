import { money } from "./format";

interface Props { subtotal: number; shipping: number; tax: number; taxLabel: string; taxInclusive: boolean; total: number; currency?: string }

export function TotalsTable({ subtotal, shipping, tax, taxLabel, taxInclusive, total, currency }: Props) {
  const row = (label: string, value: string, className = "") => <div className={`flex justify-between gap-4 ${className}`}><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>;
  return (
    <dl className="grid gap-2">
      {row("Subtotal", money(subtotal, currency))}
      {row("Shipping", shipping ? money(shipping, currency) : "Free")}
      {tax > 0 && !taxInclusive && row(taxLabel, money(tax, currency))}
      {row("Total", money(total, currency), "mt-2 border-t border-line pt-4 text-xl font-bold")}
      {tax > 0 && taxInclusive && row(`Includes ${taxLabel}`, money(tax, currency), "text-sm text-muted")}
    </dl>
  );
}

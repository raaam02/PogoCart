import type { StoreConfig } from "./config";

/** All amounts are integers in the currency's smallest unit (cents, pence, yen). */
export function currencyDigits(currency: string): number {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

export const toMinor = (major: number, currency: string) => Math.round(major * 10 ** currencyDigits(currency));
export const toMajor = (minor: number, currency: string) => minor / 10 ** currencyDigits(currency);

export function formatMoney(minor: number, { currency, locale }: { currency: string; locale: string }): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(toMajor(minor, currency));
}

export interface Totals {
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
}

export function calculateTotals(lines: { unitPrice: number; quantity: number }[], config: StoreConfig): Totals {
  const { currency } = config.store;
  const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const { freeOver, flatRate } = config.shipping;
  const isFree = subtotal === 0 || (freeOver !== null && subtotal >= toMinor(freeOver, currency));
  const shipping = isFree ? 0 : toMinor(flatRate, currency);
  const taxable = subtotal + shipping;
  const { rate, inclusive } = config.tax;
  const tax = Math.round(inclusive ? (taxable * rate) / (100 + rate) : (taxable * rate) / 100);
  return { subtotal, shipping, tax, total: inclusive ? taxable : taxable + tax };
}

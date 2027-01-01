import { formatMoney } from "@pogocart/core/money";
import json from "../../../../store.config.json";

// Read directly rather than through the validator, which would add its whole library to the browser download.
const store: { currency?: string; locale?: string } = json.store;
const currencyCode = store.currency ?? "USD";
const locale = store.locale ?? "en-US";

export const money = (amount: number, currency = currencyCode) => formatMoney(amount, { currency, locale });
export const date = (value: Date) => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(value);
export const dateTime = (value: Date) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(value);
export const countryName = (code: string) => new Intl.DisplayNames(locale, { type: "region" }).of(code) ?? code;
/** Products without options have a single variant called "Default", which shoppers never need to see. */
export const optionName = (name: string) => (name === "Default" ? null : name);

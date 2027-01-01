import type { StoreConfig } from "../config";
import { formatMoney } from "../money";
import type { Order, OrderItem } from "../orders";
import { readableOn } from "../theme";

interface Email { to: string; subject: string; html: string; text: string }

/** Sends an email. Without a provider it is printed to the terminal, which is how demo mode works. */
export async function sendEmail(config: StoreConfig, email: Email): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (config.email === "console" || !key) {
    console.info(`\n[email] To: ${email.to}\n[email] Subject: ${email.subject}\n${email.text}\n`);
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ ...email, from: process.env.EMAIL_FROM || `${config.store.name} <onboarding@resend.dev>`, reply_to: config.store.supportEmail }),
  });
  if (!response.ok) throw new Error(`Resend answered ${response.status}: ${await response.text()}`);
}

/** Sends a login code by SMS through Twilio, or prints it in development. */
export async function sendSms(to: string, body: string): Promise<void> {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM: from } = process.env;
  if (!sid || !token || !from) {
    if (process.env.NODE_ENV === "production") throw new Error("SMS is not set up");
    console.info(`\n[sms] To: ${to}\n[sms] ${body}\n`);
    return;
  }
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}` },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
  });
  if (!response.ok) throw new Error(`Twilio answered ${response.status}`);
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function layout(config: StoreConfig, heading: string, body: string, button?: { label: string; url: string }): string {
  const { primary } = config.brand;
  return `<!doctype html><html><body style="margin:0;background:#f4f5f7;padding:32px 16px;font-family:system-ui,sans-serif;color:#14161b">
<div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:32px">
<p style="margin:0 0 24px;font-weight:700">${escapeHtml(config.store.name)}</p>
<h1 style="font-size:24px;margin:0 0 12px">${escapeHtml(heading)}</h1>${body}
${button ? `<p style="margin:28px 0 0"><a href="${escapeHtml(button.url)}" style="background:${primary};color:${readableOn(primary)};padding:13px 22px;border-radius:10px;text-decoration:none;font-weight:600;display:inline-block">${escapeHtml(button.label)}</a></p>` : ""}
<p style="margin:32px 0 0;font-size:13px;color:#5d636f">Questions? Write to ${escapeHtml(config.store.supportEmail)}</p></div></body></html>`;
}

export function orderEmail(config: StoreConfig, kind: "confirmed" | "shipped" | "cancelled", order: Order & { items: OrderItem[] }, baseUrl: string): Email {
  const money = (amount: number) => formatMoney(amount, { currency: order.currency, locale: config.store.locale });
  const url = `${baseUrl}/order/${order.id}`;
  const copy = {
    confirmed: { subject: `Order #${order.number} confirmed`, heading: "Thanks, your order is in", intro: "We'll email you again when it ships." },
    shipped: { subject: `Order #${order.number} is on its way`, heading: "Your order has shipped", intro: order.tracking ? `Tracking: ${order.tracking}` : "It's on its way to you." },
    cancelled: { subject: `Order #${order.number} was cancelled`, heading: "Your order was cancelled", intro: "If you already paid, the refund goes back to your original payment method." },
  }[kind];
  const name = (item: OrderItem) => (item.variantName === "Default" ? item.productName : `${item.productName} (${item.variantName})`);
  const rows = order.items.map((item) =>
    `<tr><td style="padding:8px 0">${escapeHtml(name(item))} × ${item.quantity}</td><td align="right">${money(item.unitPrice * item.quantity)}</td></tr>`).join("");
  const sums: [string, string][] = [
    ["Shipping", order.shipping ? money(order.shipping) : "Free"],
    ...(order.tax ? [[order.taxInclusive ? `Includes ${order.taxLabel}` : order.taxLabel, money(order.tax)] as [string, string]] : []),
  ];
  const sumRows = sums.map(([label, value]) => `<tr style="color:#5d636f"><td style="padding:4px 0">${escapeHtml(label)}</td><td align="right">${value}</td></tr>`).join("");
  return {
    to: order.email,
    subject: copy.subject,
    html: layout(config, copy.heading,
      `<p style="margin:0 0 20px;color:#5d636f">${escapeHtml(copy.intro)}</p><table width="100%" style="border-collapse:collapse;font-size:15px">${rows}${sumRows}<tr style="font-weight:700"><td style="padding:12px 0;border-top:1px solid #e1e4e9">Total</td><td align="right" style="border-top:1px solid #e1e4e9">${money(order.total)}</td></tr></table>`,
      { label: "View your order", url }),
    text: `${copy.heading}\n${copy.intro}\n\n${order.items.map((item) => `${name(item)} x ${item.quantity}`).join("\n")}\n${sums.map((sum) => sum.join(": ")).join("\n")}\nTotal: ${money(order.total)}\n\n${url}`,
  };
}

/** Tells the shop about a new order. Goes to the support address. */
export function newOrderEmail(config: StoreConfig, order: Order & { items: OrderItem[] }, baseUrl: string): Email {
  const total = formatMoney(order.total, { currency: order.currency, locale: config.store.locale });
  const url = `${baseUrl}/admin/orders/${order.id}`;
  const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const summary = `${order.address.name} ordered ${count} ${count === 1 ? "item" : "items"} for ${total}${order.paymentMethod === "cod" ? ", to be paid on delivery" : ""}.`;
  return {
    to: config.store.supportEmail,
    subject: `New order #${order.number}: ${total}`,
    html: layout(config, `New order #${order.number}`, `<p style="margin:0">${escapeHtml(summary)}</p>`, { label: "Open the order", url }),
    text: `${summary}\n\n${url}`,
  };
}

export function passwordResetEmail(config: StoreConfig, to: string, url: string): Email {
  return {
    to,
    subject: `Reset your ${config.store.name} password`,
    html: layout(config, "Reset your password", `<p style="margin:0;color:#5d636f">This link works for one hour. If you didn't ask for it, you can ignore this email.</p>`, { label: "Choose a new password", url }),
    text: `Reset your password: ${url}\nThis link works for one hour. If you didn't ask for it, ignore this email.`,
  };
}

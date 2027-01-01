import type { Order } from "@pogocart/core";

const STATUS: Record<Order["status"], [label: string, tone: string]> = {
  pending: ["Awaiting payment", "bg-warn-soft text-warn"],
  confirmed: ["To ship", "bg-primary-soft text-primary-text"],
  shipped: ["Shipped", "bg-accent-soft text-fg"],
  delivered: ["Delivered", "bg-good-soft text-good"],
  cancelled: ["Cancelled", "bg-surface text-muted"],
};

export function StatusBadge({ status, customer }: { status: Order["status"]; customer?: boolean }) {
  const [label, tone] = STATUS[status];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{customer && status === "confirmed" ? "Getting ready" : label}</span>;
}

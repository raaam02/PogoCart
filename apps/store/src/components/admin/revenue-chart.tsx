"use client";

import { useState } from "react";
import { money } from "../format";

interface Day { day: string; label: string; revenue: number; orders: number }

/** One series, so the heading names it and no legend is needed. Every bar's column is a hover and focus target. */
export function RevenueChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  // The floor keeps the axis readable when there are no sales yet.
  const highest = Math.max(...days.map((d) => d.revenue), 1000);
  const step = 10 ** Math.floor(Math.log10(highest));
  const top = [1, 2, 2.5, 5, 10].map((n) => n * step).find((n) => n >= highest)!;
  const shown = active === null ? null : days[active]!;
  return (
    <div>
      <div className="relative ml-16 h-56" onMouseLeave={() => setActive(null)}>
        {[1, 0.5, 0].map((share) => (
          <div key={share} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ bottom: `${share * 100}%` }}>
            <span className="absolute right-full -translate-y-1/2 pr-3 text-xs tabular-nums text-muted">{money(Math.round(top * share)).replace(/[.,]00$/, "")}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex" role="group" aria-label="Revenue per day">
          {days.map((d, i) => (
            <button key={d.day} type="button" aria-label={`${d.label}: ${money(d.revenue)}, ${d.orders} orders`} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
              className="flex h-full min-w-0 flex-1 cursor-default items-end px-px">
              <span className={`block w-full rounded-t-[4px] bg-primary-text transition-opacity ${active !== null && active !== i ? "opacity-40" : ""}`} style={{ height: `${(d.revenue / top) * 100}%` }} />
            </button>
          ))}
        </div>
        {shown && active !== null && (
          <div role="presentation" className="pointer-events-none absolute -top-3 z-10 whitespace-nowrap rounded-control bg-fg px-3 py-2 text-sm text-bg"
            style={active < days.length / 2 ? { left: `${((active + 1) / days.length) * 100}%` } : { right: `${(1 - active / days.length) * 100}%` }}>
            <strong className="block tabular-nums">{money(shown.revenue)}</strong>{shown.label}, {shown.orders} {shown.orders === 1 ? "order" : "orders"}
          </div>
        )}
      </div>
      <div aria-hidden className="ml-16 mt-2 flex justify-between text-xs text-muted">{[0, Math.floor(days.length / 2), days.length - 1].map((i) => <span key={i}>{days[i]!.label}</span>)}</div>
      <details className="mt-4 text-sm">
        <summary className="w-fit font-medium underline">Show as a table</summary>
        <div className="mt-3 max-h-64 overflow-auto">
          <table className="w-full text-left"><thead><tr><th className="py-1">Day</th><th className="text-right">Orders</th><th className="text-right">Revenue</th></tr></thead>
            <tbody>{days.toReversed().map((d) => <tr key={d.day} className="border-t border-line"><td className="py-1.5">{d.label}</td><td className="text-right tabular-nums">{d.orders}</td><td className="text-right tabular-nums">{money(d.revenue)}</td></tr>)}</tbody></table>
        </div>
      </details>
    </div>
  );
}

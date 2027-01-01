import { money } from "./format";

export function Price({ price, was, from }: { price: number; was?: number | null; from?: boolean }) {
  const onSale = was != null && was > price;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 tabular-nums">
      <span>{from && <span className="text-muted">From </span>}{money(price)}</span>
      {onSale && <><span className="sr-only">Was</span><s className="text-[0.9em] text-muted">{money(was)}</s></>}
    </span>
  );
}

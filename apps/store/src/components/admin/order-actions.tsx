"use client";

import type { Order } from "@pogocart/core";
import { useRef, useState, useTransition } from "react";
import { cancel, deliver, retryRefund, ship, type ActionResult } from "@/app/admin/actions";

export function OrderActions({ id, status, paymentStatus }: Pick<Order, "id" | "status" | "paymentStatus">) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult>({});
  const [tracking, setTracking] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const run = (action: () => Promise<ActionResult>) => start(async () => setResult(await action()));
  return (
    <div className="grid gap-4">
      {status === "confirmed" && (
        <form onSubmit={(event) => { event.preventDefault(); run(() => ship(id, tracking)); }} className="grid gap-3">
          <label className="font-medium">Tracking number or link (optional)<input value={tracking} onChange={(event) => setTracking(event.target.value)} className="field mt-1" /></label>
          <button disabled={pending} className="btn btn-primary">Mark as shipped</button>
        </form>
      )}
      {status === "shipped" && <button disabled={pending} onClick={() => run(() => deliver(id))} className="btn btn-primary">Mark as delivered</button>}
      {(status === "confirmed" || status === "pending") && <button disabled={pending} onClick={() => dialog.current?.showModal()} className="btn btn-danger">Cancel order</button>}
      {status === "cancelled" && paymentStatus === "paid" && (
        <div className="rounded-control bg-warn-soft p-4 text-warn"><p className="font-semibold">This customer has paid and needs a refund.</p><button disabled={pending} onClick={() => run(() => retryRefund(id))} className="btn btn-primary mt-3">Refund now</button></div>
      )}
      <p role="status" className={result.error ? "text-danger" : "text-good"}>{result.error ?? result.message}</p>
      <dialog ref={dialog} aria-labelledby="cancel-title" className="m-auto max-w-sm rounded-box bg-bg p-6 backdrop:bg-[rgb(10_12_18_/_0.45)]">
        <h2 id="cancel-title" className="text-xl font-bold">Cancel this order?</h2>
        <p className="mt-2">The items go back in stock{paymentStatus === "paid" ? ", the payment is refunded" : ""} and the customer gets an email. This can't be undone.</p>
        <form method="dialog" className="mt-5 flex justify-end gap-2"><button className="btn btn-quiet">Keep order</button><button onClick={() => run(() => cancel(id))} className="btn btn-danger">Cancel order</button></form>
      </dialog>
    </div>
  );
}

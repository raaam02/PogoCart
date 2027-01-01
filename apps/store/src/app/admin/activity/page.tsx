import { listActivity } from "@pogocart/core";
import type { Metadata } from "next";
import { dateTime } from "@/components/format";
import { getDb } from "@/server/db";
import { requirePage } from "@/server/session";

export const metadata: Metadata = { title: "Activity" };

export default async function ActivityPage() {
  await requirePage("activity:read");
  const entries = await listActivity(await getDb());
  return (
    <>
      <h1 className="text-3xl font-extrabold">Activity</h1>
      <p className="mt-1 text-muted">The latest 200 changes made by your team.</p>
      <ul className="mt-6 max-w-3xl divide-y divide-line border-y border-line">
        {entries.map((entry) => <li key={entry.id} className="flex flex-wrap justify-between gap-x-6 py-3"><span><strong>{entry.actorName}</strong> {entry.action.charAt(0).toLowerCase() + entry.action.slice(1)}: {entry.subject}</span><time dateTime={entry.createdAt.toISOString()} className="text-muted">{dateTime(entry.createdAt)}</time></li>)}
        {entries.length === 0 && <li className="py-10 text-center text-muted">Nothing yet. Shipping an order or editing a product shows up here.</li>}
      </ul>
    </>
  );
}

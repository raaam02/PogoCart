import { setupReport } from "@pogocart/core";
import { CircleAlert, CircleCheck, FlaskConical } from "lucide-react";
import type { Metadata } from "next";
import { requirePage } from "@/server/session";
import { config } from "@/store-config";

export const metadata: Metadata = { title: "Setup" };
const STATE = {
  ready: { label: "Keys set", Icon: CircleCheck, tone: "text-good" },
  demo: { label: "Demo only", Icon: FlaskConical, tone: "text-warn" },
  missing: { label: "Needs keys", Icon: CircleAlert, tone: "text-danger" },
};

export default async function SetupPage() {
  await requirePage("setup:read");
  const items = setupReport(config);
  return (
    <>
      <h1 className="text-3xl font-extrabold">Setup</h1>
      <p className="mt-1 max-w-2xl text-muted">Choose services in <code>store.config.json</code> and put their keys in <code>.env</code>. Run <code>npm run doctor</code> to test every key against the real service.</p>
      <ul className="mt-6 max-w-4xl divide-y divide-line border-y border-line">
        {items.map(({ id, label, using, state, env, note, link }) => {
          const { label: stateLabel, Icon, tone } = STATE[state];
          const missing = env.filter((e) => !e.set);
          return (
            <li key={id} className="grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[14rem_1fr]">
              <div><h2 className="font-body font-semibold tracking-normal">{label}</h2><p className={`mt-1 flex items-center gap-1.5 text-sm font-semibold ${tone}`}><Icon aria-hidden className="size-4" />{stateLabel}</p></div>
              <div><p>{using}</p><p className="text-muted">{note}</p>
                {missing.length > 0 && <p className="mt-2">Not set: {missing.map((e) => <code key={e.name} className="mr-2 break-all rounded bg-surface px-1.5 py-0.5 text-sm">{e.name}</code>)}</p>}
                {link && state !== "ready" && <a href={link} target="_blank" rel="noreferrer" className="mt-2 inline-block font-medium text-primary-text underline">Get {using.startsWith("Built") ? "a database" : "keys"}</a>}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

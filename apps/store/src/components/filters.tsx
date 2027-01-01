"use client";

import { SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useTransition, type ReactNode } from "react";

/** Applies filters as soon as they change. Without JavaScript the form still works with its button. */
export function Filters({ children }: { children: ReactNode }) {
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const [pending, start] = useTransition();
  const apply = () => {
    const query = new URLSearchParams();
    for (const [key, value] of new FormData(form.current!)) if (typeof value === "string" && value) query.append(key, value);
    start(() => router.replace(`/products?${query}`, { scroll: false }));
  };
  return (
    <form ref={form} action="/products" aria-busy={pending} onSubmit={(event) => { event.preventDefault(); apply(); }}
      onChange={(event) => { if (!(event.target instanceof HTMLInputElement && ["search", "number"].includes(event.target.type))) apply(); }}
      className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
      {children}
      <button className="btn btn-quiet"><SlidersHorizontal aria-hidden className="size-4" />{pending ? "Updating…" : "Apply"}</button>
    </form>
  );
}

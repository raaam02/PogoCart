"use client";

import { X } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { addCategory, removeCategory, type ActionResult } from "@/app/admin/actions";

export function Categories({ categories }: { categories: { id: string; name: string; products: number }[] }) {
  const [state, action, adding] = useActionState<ActionResult, FormData>(addCategory, {});
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState<string>();
  return (
    <section className="mt-14">
      <h2 className="text-xl font-bold">Categories</h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {categories.map(({ id, name, products }) => (
          <li key={id} className="flex min-h-11 items-center gap-1 rounded-full border border-line pl-4 pr-1">
            {confirming === id ? (
              <><span className="text-sm">Delete {name}? Its {products} {products === 1 ? "product stays" : "products stay"}.</span>
                <button disabled={pending} onClick={() => start(async () => { await removeCategory(id, name); setConfirming(undefined); })} className="px-2 font-semibold text-danger">Delete</button><button onClick={() => setConfirming(undefined)} className="px-2 font-semibold">Keep</button></>
            ) : (
              <>{name}<button onClick={() => setConfirming(id)} aria-label={`Delete ${name}`} className="grid size-9 place-items-center rounded-full hover:bg-surface"><X className="size-4" /></button></>
            )}
          </li>
        ))}
      </ul>
      <form action={action} className="mt-4 flex max-w-sm gap-2"><input name="name" required maxLength={60} aria-label="New category name" placeholder="New category" className="field" /><button disabled={adding} className="btn btn-quiet">Add</button></form>
      {state.error && <p role="alert" className="mt-2 text-danger">{state.error}</p>}
    </section>
  );
}

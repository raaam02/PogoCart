"use client";

import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { saveProductAction, type ActionResult } from "@/app/admin/actions";
import { ProductImage } from "../product-image";

interface VariantDraft { key: string; id?: string; name: string; sku: string; price: string; compareAt: string; stock: string; previousStock: number; image: string | null }
export interface ProductDraft {
  id: string | null; name: string; slug: string; description: string; details: [string, string][]; images: string[]; categoryId: string | null;
  status: "draft" | "active" | "archived"; featured: boolean; variants: VariantDraft[];
}

const newVariant = (name = ""): VariantDraft => ({ key: crypto.randomUUID(), name, sku: "", price: "", compareAt: "", stock: "0", previousStock: 0, image: null });

export function ProductForm({ initial, categories, currency, digits, saved }: { initial: ProductDraft; categories: { id: string; name: string }[]; currency: string; digits: number; saved: boolean }) {
  const [draft, setDraft] = useState(initial);
  const [result, setResult] = useState<ActionResult>(saved ? { message: "Saved" } : {});
  const [uploading, setUploading] = useState(0);
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<ProductDraft>) => { setDraft((d) => ({ ...d, ...patch })); setResult({}); };
  const setVariant = (key: string, patch: Partial<VariantDraft>) => set({ variants: draft.variants.map((v) => (v.key === key ? { ...v, ...patch } : v)) });
  const minor = (value: string) => Math.round(Number(value) * 10 ** digits);

  async function upload(files: File[]) {
    setUploading((n) => n + files.length);
    setResult({});
    for (const item of files) {
      try {
        const response = await fetch("/api/admin/upload", { method: "POST", body: item });
        const body = (await response.json()) as { url?: string; error?: string };
        if (body.url) setDraft((d) => ({ ...d, images: [...d.images, body.url!] }));
        else setResult({ error: `${item.name}: ${body.error}` });
      } catch {
        setResult({ error: `${item.name} could not be uploaded. Check your connection.` });
      }
      setUploading((n) => n - 1);
    }
  }

  const save = () => start(async () => {
    const response = await saveProductAction(draft.id, {
      name: draft.name, slug: draft.slug, description: draft.description, images: draft.images, categoryId: draft.categoryId, status: draft.status, featured: draft.featured,
      details: Object.fromEntries(draft.details.map(([k, v]) => [k.trim(), v.trim()]).filter(([k, v]) => k && v)),
      variants: draft.variants.map((v) => ({
        id: v.id, name: v.name.trim() || (draft.variants.length === 1 ? "Default" : ""), sku: v.sku.trim() || null, price: minor(v.price), compareAtPrice: v.compareAt ? minor(v.compareAt) : null,
        stock: Number(v.stock), previousStock: v.previousStock, image: v.image && draft.images.includes(v.image) ? v.image : null,
      })),
    });
    if (response) setResult(response);
  });

  return (
    <form onSubmit={(event) => { event.preventDefault(); save(); }} className="mt-8 grid gap-10 xl:grid-cols-[1.8fr_1fr]">
      <div className="grid content-start gap-8">
        <label className="font-medium">Name<input required maxLength={160} value={draft.name} onChange={(e) => set({ name: e.target.value })} className="field mt-1" /></label>
        <label className="font-medium">Description<textarea rows={5} value={draft.description} onChange={(e) => set({ description: e.target.value })} className="field mt-1" /></label>

        <section onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void upload([...e.dataTransfer.files]); }}>
          <h2 className="text-lg font-bold">Pictures</h2>
          <p className="text-sm text-muted">The first one is shown in the store. JPG, PNG, WebP or AVIF, up to 8 MB.</p>
          <ul className="mt-3 flex flex-wrap gap-3">
            {draft.images.map((src, i) => (
              <li key={src} className="relative w-28">
                <div className="overflow-hidden rounded-control bg-surface"><ProductImage src={src} alt={`Picture ${i + 1}`} sizes="112px" /></div>
                <button type="button" onClick={() => set({ images: draft.images.filter((s) => s !== src) })} aria-label={`Remove picture ${i + 1}`} className="absolute right-1 top-1 grid size-8 place-items-center rounded-full bg-bg"><X className="size-4" /></button>
                {i > 0 && <button type="button" onClick={() => set({ images: [src, ...draft.images.filter((s) => s !== src)] })} className="mt-1 w-full text-sm font-medium underline">Show first</button>}
              </li>
            ))}
            <li><button type="button" onClick={() => file.current?.click()} className="grid size-28 place-content-center justify-items-center gap-1 rounded-control border border-dashed border-muted text-sm font-medium hover:bg-surface"><ImagePlus aria-hidden className="size-5" />{uploading ? "Uploading…" : "Add"}</button></li>
          </ul>
          <input ref={file} type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => { void upload([...(e.target.files ?? [])]); e.target.value = ""; }} />
        </section>

        <section>
          <h2 className="text-lg font-bold">Options and prices</h2>
          <p className="text-sm text-muted">Add one option per colour or size. Leave the name empty if there is only one version.</p>
          <div className="mt-3 grid gap-3">
            {draft.variants.map((v, i) => (
              <fieldset key={v.key} className="grid grid-cols-2 items-end gap-3 rounded-box border border-line p-4 sm:grid-cols-6">
                <legend className="sr-only">Option {i + 1}</legend>
                <label className="col-span-2 text-sm font-medium">Name<input required={draft.variants.length > 1} value={v.name} onChange={(e) => setVariant(v.key, { name: e.target.value })} placeholder="e.g. Blue, Large" className="field mt-1" /></label>
                <label className="text-sm font-medium">Price ({currency})<input required type="number" min="0" step={10 ** -digits} value={v.price} onChange={(e) => setVariant(v.key, { price: e.target.value })} className="field mt-1" /></label>
                <label className="text-sm font-medium">Was<input type="number" min="0" step={10 ** -digits} value={v.compareAt} onChange={(e) => setVariant(v.key, { compareAt: e.target.value })} className="field mt-1" /></label>
                <label className="text-sm font-medium">In stock<input required type="number" min="0" step="1" value={v.stock} onChange={(e) => setVariant(v.key, { stock: e.target.value })} className="field mt-1" /></label>
                <label className="text-sm font-medium">SKU<input value={v.sku} onChange={(e) => setVariant(v.key, { sku: e.target.value })} className="field mt-1" /></label>
                <label className="col-span-2 text-sm font-medium sm:col-span-3">Picture
                  <select value={v.image ?? ""} onChange={(e) => setVariant(v.key, { image: e.target.value || null })} className="field mt-1"><option value="">Same as product</option>{draft.images.map((src, n) => <option key={src} value={src}>Picture {n + 1}</option>)}</select>
                </label>
                {draft.variants.length > 1 && <button type="button" onClick={() => set({ variants: draft.variants.filter((other) => other.key !== v.key) })} className="btn btn-quiet col-span-2 sm:col-span-1 sm:col-start-6"><Trash2 aria-hidden className="size-4" /><span className="sr-only">Remove option {v.name}</span></button>}
              </fieldset>
            ))}
          </div>
          <button type="button" onClick={() => set({ variants: [...draft.variants, { ...newVariant(), price: draft.variants.at(-1)?.price ?? "" }] })} className="btn btn-quiet mt-3"><Plus aria-hidden className="size-4" />Add option</button>
        </section>

        <section>
          <h2 className="text-lg font-bold">Details</h2>
          <p className="text-sm text-muted">Short facts such as material, size or care.</p>
          <div className="mt-3 grid gap-2">
            {draft.details.map(([term, value], i) => {
              const change = (next: [string, string]) => set({ details: draft.details.map((row, n) => (n === i ? next : row)) });
              return (
                <div key={i} className="flex gap-2"><input aria-label="Detail name" placeholder="Material" value={term} onChange={(e) => change([e.target.value, value])} className="field max-w-40" /><input aria-label="Detail value" placeholder="Oak" value={value} onChange={(e) => change([term, e.target.value])} className="field" /><button type="button" aria-label={`Remove ${term || "detail"}`} onClick={() => set({ details: draft.details.filter((_, n) => n !== i) })} className="btn btn-quiet"><X className="size-4" /></button></div>
              );
            })}
          </div>
          <button type="button" onClick={() => set({ details: [...draft.details, ["", ""]] })} className="btn btn-quiet mt-3"><Plus aria-hidden className="size-4" />Add detail</button>
        </section>
      </div>

      <div className="h-fit rounded-box bg-surface p-6 xl:sticky xl:top-8">
        <div className="grid gap-5">
          <label className="font-medium">Status
            <select value={draft.status} onChange={(e) => set({ status: e.target.value as ProductDraft["status"] })} className="field mt-1"><option value="active">Active, on sale</option><option value="draft">Draft, hidden</option><option value="archived">Archived, hidden</option></select>
          </label>
          <label className="font-medium">Category<select value={draft.categoryId ?? ""} onChange={(e) => set({ categoryId: e.target.value || null })} className="field mt-1"><option value="">None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="font-medium">Web address<input value={draft.slug} onChange={(e) => set({ slug: e.target.value })} placeholder="Made from the name" className="field mt-1" /></label>
          <label className="flex items-center gap-3 font-medium"><input type="checkbox" checked={draft.featured} onChange={(e) => set({ featured: e.target.checked })} className="size-5 accent-primary" />Show on the home page shelf</label>
          <button disabled={pending || uploading > 0} className="btn btn-primary min-h-12">{pending ? "Saving…" : draft.id ? "Save changes" : "Add product"}</button>
          {(result.error ?? result.message) && <p role={result.error ? "alert" : "status"} className={result.error ? "text-danger" : "font-medium text-good"}>{result.error ?? result.message}</p>}
        </div>
      </div>
    </form>
  );
}

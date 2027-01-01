import { adminGetProduct, currencyDigits, listCategories, toMajor } from "@pogocart/core";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ProductForm, type ProductDraft } from "@/components/admin/product-form";
import { getDb } from "@/server/db";
import { requirePage } from "@/server/session";
import { config } from "@/store-config";

export const metadata: Metadata = { title: "Product" };
const { currency } = config.store;
const EMPTY: ProductDraft = {
  id: null, name: "", slug: "", description: "", details: [], images: [], categoryId: null, status: "active", featured: false,
  variants: [{ key: "first", name: "", sku: "", price: "", compareAt: "", stock: "0", previousStock: 0, image: null }],
};

export default async function ProductEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requirePage("products:write");
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  const db = await getDb();
  const product = id === "new" ? null : z.uuid().safeParse(id).success ? await adminGetProduct(db, id) : undefined;
  if (product === undefined) notFound();
  const amount = (minor: number | null) => (minor === null ? "" : toMajor(minor, currency).toFixed(currencyDigits(currency)));
  const initial: ProductDraft = product ? {
    id: product.id, name: product.name, slug: product.slug, description: product.description, details: Object.entries(product.details), images: product.images,
    categoryId: product.categoryId, status: product.status, featured: product.featured,
    variants: product.variants.map((v) => ({ key: v.id, id: v.id, name: v.name === "Default" ? "" : v.name, sku: v.sku ?? "", price: amount(v.price), compareAt: amount(v.compareAtPrice), stock: String(v.stock), previousStock: v.stock, image: v.image })),
  } : EMPTY;
  return (
    <>
      <p className="flex justify-between gap-4 font-medium"><Link href="/admin/products" className="underline">All products</Link>{product?.status === "active" && <Link href={`/products/${product.slug}`} className="underline">View in store</Link>}</p>
      <h1 className="mt-3 text-3xl font-extrabold">{product?.name ?? "Add a product"}</h1>
      <ProductForm key={`${id}-${saved}`} initial={initial} saved={Boolean(saved)} currency={currency} digits={currencyDigits(currency)} categories={(await listCategories(db)).map((c) => ({ id: c.id, name: c.name }))} />
    </>
  );
}

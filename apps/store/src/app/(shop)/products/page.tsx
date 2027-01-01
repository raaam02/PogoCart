import { listCategories, listProducts, SORTS, toMinor, type Sort } from "@pogocart/core";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Filters } from "@/components/filters";
import { ProductCard } from "@/components/product-card";
import { getDb } from "@/server/db";
import { config } from "@/store-config";

type Query = Partial<Record<"search" | "category" | "sort" | "min" | "max" | "stock" | "page", string | string[]>>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.replaceAll("\0", "").trim() || undefined;
const amount = (value: string | undefined) => (value && Number.isFinite(Number(value)) ? Math.min(toMinor(Math.max(0, Number(value)), config.store.currency), 2 ** 31 - 1) : undefined);

export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }): Promise<Metadata> {
  const query = await searchParams;
  const category = (await listCategories(await getDb())).find((c) => c.slug === first(query.category));
  return {
    title: category?.name ?? "Shop all",
    alternates: { canonical: category ? `/products?category=${category.slug}` : "/products" },
    robots: first(query.search) ? { index: false } : undefined,
  };
}

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const [search, slug, sort, min, max] = [first(query.search), first(query.category), first(query.sort), first(query.min), first(query.max)];
  const db = await getDb();
  const [categories, { products, total, pages, page }] = await Promise.all([
    listCategories(db),
    listProducts(db, {
      search, category: slug, minPrice: amount(min), maxPrice: amount(max), inStock: first(query.stock) === "1",
      sort: sort && sort in SORTS ? (sort as Sort) : undefined, page: Math.min(10_000, Math.floor(Number(first(query.page))) || 1),
    }),
  ]);
  const category = categories.find((c) => c.slug === slug);
  const pageHref = (n: number) => {
    const next = new URLSearchParams(Object.entries(query).flatMap(([key, value]) => (first(value) ? [[key, first(value)!]] : [])));
    next.set("page", String(n));
    return `/products?${next}`;
  };

  if (page > pages) redirect(pageHref(pages));

  return (
    <div className="wrap pt-10">
      <h1 className="text-5xl font-extrabold">{search ? `Results for “${search}”` : (category?.name ?? "Shop all")}</h1>
      <p className="mt-2 text-muted" role="status">{total} {total === 1 ? "product" : "products"}</p>
      <div className="mb-10 mt-6">
        <Filters key={`${search}|${slug}`}>
          <label className="col-span-2 grow basis-52 text-sm font-medium">Search<input type="search" name="search" defaultValue={search} placeholder="What are you looking for?" className="field mt-1" /></label>
          <label className="sm:basis-40 text-sm font-medium">Category
            <select name="category" defaultValue={category?.slug ?? ""} className="field mt-1"><option value="">All</option>{categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select>
          </label>
          <label className="sm:basis-48 text-sm font-medium">Sort by
            <select name="sort" defaultValue={sort ?? "featured"} className="field mt-1">{Object.entries(SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
          </label>
          <label className="sm:w-24 text-sm font-medium">Min {config.store.currency}<input type="number" name="min" min="0" step="any" inputMode="decimal" defaultValue={min} className="field mt-1" /></label>
          <label className="sm:w-24 text-sm font-medium">Max {config.store.currency}<input type="number" name="max" min="0" step="any" inputMode="decimal" defaultValue={max} className="field mt-1" /></label>
          <label className="flex min-h-11 items-center gap-2 font-medium"><input type="checkbox" name="stock" value="1" defaultChecked={first(query.stock) === "1"} className="size-5 accent-primary" />In stock</label>
        </Filters>
      </div>
      {products.length > 0 ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
          {products.map((product, i) => <ProductCard key={product.id} product={product} priority={i < 4} />)}
        </div>
      ) : (
        <div className="rounded-box bg-surface px-6 py-16 text-center">
          <p className="text-lg font-semibold">Nothing matches those filters.</p>
          <Link href="/products" className="btn btn-primary mt-4">Show everything</Link>
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-14 flex items-center justify-center gap-4">
          {page > 1 && <Link href={pageHref(page - 1)} className="btn btn-quiet">Previous</Link>}
          <span className="tabular-nums">Page {page} of {pages}</span>
          {page < pages && <Link href={pageHref(page + 1)} className="btn btn-quiet">Next</Link>}
        </nav>
      )}
    </div>
  );
}

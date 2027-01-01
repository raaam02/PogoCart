import { adminListProducts, can, listCategories } from "@pogocart/core";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Categories } from "@/components/admin/categories";
import { Price } from "@/components/price";
import { ProductImage } from "@/components/product-image";
import { getDb } from "@/server/db";
import { requirePage } from "@/server/session";

export const metadata: Metadata = { title: "Products" };
const TONE = { active: "bg-good-soft text-good", draft: "bg-warn-soft text-warn", archived: "bg-surface text-muted" };

export default async function AdminProductsPage({ searchParams }: { searchParams: Promise<{ search?: string }> }) {
  const user = await requirePage("products:read");
  const query = (await searchParams).search;
  const search = typeof query === "string" ? query.trim() : "";
  const db = await getDb();
  const [products, categories] = await Promise.all([adminListProducts(db, search), listCategories(db)]);
  const canEdit = can(user.role, "products:write");
  return (
    <>
      <div className="flex flex-wrap items-end gap-4">
        <h1 className="mr-auto text-3xl font-extrabold">Products</h1>
        <form className="w-full max-w-xs"><input type="search" name="search" defaultValue={search} aria-label="Search products" placeholder="Search by name" className="field" /></form>
        {canEdit && <Link href="/admin/products/new" className="btn btn-primary"><Plus aria-hidden className="size-4" />Add product</Link>}
      </div>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[38rem] text-left">
          <thead className="text-sm text-muted"><tr className="border-b border-line"><th className="py-3 font-medium">Product</th><th className="font-medium">Status</th><th className="font-medium">Category</th><th className="font-medium">Stock</th><th className="text-right font-medium">Price</th></tr></thead>
          <tbody>
            {products.map((product) => {
              const stock = product.variants.reduce((sum, v) => sum + v.stock, 0);
              const prices = product.variants.map((v) => v.price);
              return (
                <tr key={product.id} className="relative border-b border-line hover:bg-surface">
                  <td className="py-2"><div className="flex items-center gap-4"><div className="size-14 shrink-0 overflow-hidden rounded-control bg-surface"><ProductImage src={product.images[0]} alt="" sizes="56px" /></div>{canEdit ? <Link href={`/admin/products/${product.id}`} className="font-semibold after:absolute after:inset-0">{product.name}</Link> : <span className="font-semibold">{product.name}</span>}</div></td>
                  <td><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${TONE[product.status]}`}>{product.status}</span></td>
                  <td>{product.category?.name ?? <span className="text-muted">None</span>}</td>
                  <td className={`tabular-nums ${stock === 0 ? "font-semibold text-danger" : ""}`}>{stock}</td>
                  <td className="text-right">{prices.length > 0 && <Price price={Math.min(...prices)} from={new Set(prices).size > 1} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {products.length === 0 && <p className="py-16 text-center text-muted">{search ? "No products match." : "Add your first product to open your store."}</p>}
        {products.length === 200 && <p className="py-4 text-sm text-muted">Showing the 200 most recently changed. Search to find the rest.</p>}
      </div>
      {canEdit && <Categories categories={categories.map((c) => ({ id: c.id, name: c.name, products: products.filter((p) => p.categoryId === c.id).length }))} />}
    </>
  );
}

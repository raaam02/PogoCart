import { schema } from "@pogocart/core";
import { desc, eq } from "drizzle-orm";
import type { MetadataRoute } from "next";
import { PAGES } from "@/content/pages";
import { getDb } from "@/server/db";
import { getBaseUrl } from "@/server/env";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [db, base] = await Promise.all([getDb(), getBaseUrl()]);
  const { product, category } = schema;
  const [products, categories] = await Promise.all([
    db.select({ slug: product.slug, updatedAt: product.updatedAt }).from(product).where(eq(product.status, "active")).orderBy(desc(product.updatedAt)).limit(40_000),
    db.select({ slug: category.slug }).from(category),
  ]);
  return [
    { url: base },
    { url: `${base}/products` },
    ...categories.map(({ slug }) => ({ url: `${base}/products?category=${slug}` })),
    ...products.map(({ slug, updatedAt }) => ({ url: `${base}/products/${slug}`, lastModified: updatedAt })),
    ...PAGES.map(({ slug }) => ({ url: `${base}/pages/${slug}` })),
  ];
}

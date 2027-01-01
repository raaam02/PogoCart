import { and, asc, desc, eq, exists, gte, ilike, inArray, lte, notInArray, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "./db";
import { category, product, variant } from "./schema";

export const PAGE_SIZE = 24;
export const SORTS = { featured: "Featured", newest: "Newest", "price-asc": "Price: low to high", "price-desc": "Price: high to low" } as const;
export type Sort = keyof typeof SORTS;

export interface ProductFilter {
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: Sort;
  page?: number;
}

/** Makes typed text safe inside a LIKE pattern. PostgreSQL cannot store the zero character at all. */
export const escapeLike = (text: string) => text.replaceAll("\0", "").replace(/[\\%_]/g, "\\$&");
const lowestPrice = sql<number>`(select min(v.price) from ${variant} v where v."productId" = ${product.id})`;

export async function listProducts(db: Db, filter: ProductFilter = {}) {
  const where: (SQL | undefined)[] = [eq(product.status, "active")];
  if (filter.search) {
    const term = `%${escapeLike(filter.search)}%`;
    where.push(or(ilike(product.name, term), ilike(product.description, term)));
  }
  if (filter.category) {
    where.push(exists(db.select({ one: sql`1` }).from(category).where(and(eq(category.id, product.categoryId), eq(category.slug, filter.category)))));
  }
  const variantMatches = [
    filter.minPrice !== undefined ? gte(variant.price, filter.minPrice) : undefined,
    filter.maxPrice !== undefined ? lte(variant.price, filter.maxPrice) : undefined,
    filter.inStock ? gte(variant.stock, 1) : undefined,
  ];
  // Products without a variant cannot be bought, so they are never listed.
  where.push(exists(db.select({ one: sql`1` }).from(variant).where(and(eq(variant.productId, product.id), ...variantMatches))));

  const order = {
    featured: [desc(product.featured), desc(product.createdAt)],
    newest: [desc(product.createdAt)],
    "price-asc": [asc(lowestPrice)],
    "price-desc": [desc(lowestPrice)],
  }[filter.sort ?? "featured"];

  const page = Math.max(1, filter.page ?? 1);
  const [rows, total] = await Promise.all([
    db.select({ id: product.id }).from(product).where(and(...where)).orderBy(...order, asc(product.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.$count(product, and(...where)),
  ]);
  const ids = rows.map((row) => row.id);
  const found = ids.length
    ? await db.query.product.findMany({ where: inArray(product.id, ids), with: { variants: { orderBy: asc(variant.position) }, category: true } })
    : [];
  const byId = new Map(found.map((item) => [item.id, item]));
  return { products: ids.map((id) => byId.get(id)!), total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), page };
}

export type ProductListItem = Awaited<ReturnType<typeof listProducts>>["products"][number];

export function getProduct(db: Db, slug: string) {
  return db.query.product.findFirst({
    where: and(eq(product.slug, slug), eq(product.status, "active")),
    with: { variants: { orderBy: asc(variant.position) }, category: true },
  });
}

export const listCategories = (db: Db) => db.select().from(category).orderBy(asc(category.position), asc(category.name));

// ------------------------------------------------------------------- admin
export const slugify = (text: string) =>
  text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

/** Uploaded files and https images only, so a stored value can never become a script URL. */
const imageUrl = z.string().regex(/^(\/(?!\/)|https:\/\/)/, "Images must start with / or https://");

/** Keeps order totals far below the database's limit for whole numbers. */
const MAX_PRICE = 50_000_000;

export const productInput = z.object({
  name: z.string().trim().min(1, "Give the product a name").max(160),
  slug: z.string().trim().max(160).default(""),
  description: z.string().trim().max(10_000).default(""),
  details: z.record(z.string(), z.string()).default({}),
  images: z.array(imageUrl).max(12).default([]),
  categoryId: z.uuid().nullable().default(null),
  status: z.enum(["draft", "active", "archived"]),
  featured: z.boolean().default(false),
  variants: z.array(z.object({
    id: z.uuid().optional(),
    name: z.string().trim().min(1, "Name every option").max(80),
    sku: z.string().trim().max(80).nullable().default(null),
    price: z.int().min(0, "Price cannot be negative").max(MAX_PRICE, "That price is too high"),
    compareAtPrice: z.int().min(0).max(MAX_PRICE, "That price is too high").nullable().default(null),
    stock: z.int().min(0, "Stock cannot be negative").max(1_000_000, "That stock number is too high"),
    /** Stock shown when the form was opened; lets sales made meanwhile be kept. */
    previousStock: z.int().min(0).default(0),
    image: imageUrl.nullable().default(null),
  })).min(1, "Add at least one option with a price"),
});
export type ProductInput = z.input<typeof productInput>;

export async function saveProduct(db: Db, id: string | null, raw: ProductInput): Promise<{ id: string; slug: string }> {
  const { variants, ...input } = productInput.parse(raw);
  return db.transaction(async (tx) => {
    const base = slugify(input.slug || input.name) || "product";
    let slug = base;
    for (let n = 2; ; n++) {
      const [clash] = await tx.select({ id: product.id }).from(product).where(eq(product.slug, slug));
      if (!clash || clash.id === id) break;
      slug = `${base}-${n}`;
    }
    const values = { ...input, slug };
    const [saved] = id
      ? await tx.update(product).set(values).where(eq(product.id, id)).returning({ id: product.id })
      : await tx.insert(product).values(values).returning({ id: product.id });
    if (!saved) throw new Error("This product no longer exists");

    const keep = variants.flatMap((item) => item.id ?? []);
    await tx.delete(variant).where(and(eq(variant.productId, saved.id), keep.length ? notInArray(variant.id, keep) : undefined));
    for (const [position, { id: variantId, previousStock, stock, ...item }] of variants.entries()) {
      if (variantId) {
        await tx.update(variant)
          .set({ ...item, position, stock: sql`greatest(0, ${variant.stock} + ${stock - previousStock}::int)` })
          .where(and(eq(variant.id, variantId), eq(variant.productId, saved.id)));
      } else {
        await tx.insert(variant).values({ ...item, stock, position, productId: saved.id });
      }
    }
    return { id: saved.id, slug };
  });
}

export async function saveCategory(db: Db, name: string) {
  const clean = name.trim();
  const slug = slugify(clean);
  if (!slug) throw new Error("Give the category a name");
  const [saved] = await db.insert(category).values({ name: clean, slug }).onConflictDoNothing().returning();
  if (!saved) throw new Error("A category with that name already exists");
  return saved;
}

export const deleteCategory = (db: Db, id: string) => db.delete(category).where(eq(category.id, id));

export function adminListProducts(db: Db, search?: string) {
  return db.query.product.findMany({
    where: search ? ilike(product.name, `%${escapeLike(search)}%`) : undefined,
    with: { variants: { orderBy: asc(variant.position) }, category: true },
    orderBy: desc(product.updatedAt),
    limit: 200,
  });
}

export const adminGetProduct = (db: Db, id: string) =>
  db.query.product.findFirst({ where: eq(product.id, id), with: { variants: { orderBy: asc(variant.position) } } });

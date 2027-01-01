import { and, asc, eq, sql } from "drizzle-orm";
import type { Db } from "./db";
import { cart, cartItem, product, variant } from "./schema";

export const MAX_QUANTITY = 20;

export interface CartLine {
  variantId: string;
  productName: string;
  variantName: string;
  slug: string;
  image: string | null;
  unitPrice: number;
  quantity: number;
  stock: number;
}

/** Lines priced from the live catalogue. Products that are no longer sold are left out. */
export async function getCartLines(db: Db, cartId: string): Promise<CartLine[]> {
  const rows = await db
    .select({ quantity: cartItem.quantity, variant, product })
    .from(cartItem)
    .innerJoin(variant, eq(variant.id, cartItem.variantId))
    .innerJoin(product, and(eq(product.id, variant.productId), eq(product.status, "active")))
    .where(eq(cartItem.cartId, cartId))
    .orderBy(asc(cartItem.createdAt), asc(cartItem.variantId));
  return rows.map(({ quantity, variant: v, product: p }) => ({
    variantId: v.id,
    productName: p.name,
    variantName: v.name,
    slug: p.slug,
    image: v.image ?? p.images[0] ?? null,
    unitPrice: v.price,
    quantity,
    stock: v.stock,
  }));
}

/** Adds to the cart, creating it when needed. Quantity is capped at what is in stock. */
export async function addToCart(db: Db, cartId: string | null, variantId: string, quantity = 1): Promise<string> {
  const [item] = await db.select({ stock: variant.stock }).from(variant)
    .innerJoin(product, and(eq(product.id, variant.productId), eq(product.status, "active")))
    .where(eq(variant.id, variantId));
  if (!item || item.stock < 1) throw new Error("Sorry, this item just sold out");
  const limit = Math.min(item.stock, MAX_QUANTITY);

  let id = cartId;
  if (id) {
    const [existing] = await db.select({ id: cart.id }).from(cart).where(eq(cart.id, id));
    id = existing?.id ?? null;
  }
  id ??= (await db.insert(cart).values({}).returning({ id: cart.id }))[0]!.id;

  await db.insert(cartItem).values({ cartId: id, variantId, quantity: Math.min(quantity, limit) }).onConflictDoUpdate({
    target: [cartItem.cartId, cartItem.variantId],
    set: { quantity: sql`least(${cartItem.quantity} + ${quantity}::int, ${limit}::int)` },
  });
  return id;
}

export async function setQuantity(db: Db, cartId: string, variantId: string, quantity: number): Promise<void> {
  const where = and(eq(cartItem.cartId, cartId), eq(cartItem.variantId, variantId));
  if (quantity < 1) {
    await db.delete(cartItem).where(where);
    return;
  }
  const [item] = await db.select({ stock: variant.stock }).from(variant).where(eq(variant.id, variantId));
  if (!item) return;
  await db.update(cartItem).set({ quantity: Math.max(1, Math.min(quantity, item.stock, MAX_QUANTITY)) }).where(where);
}

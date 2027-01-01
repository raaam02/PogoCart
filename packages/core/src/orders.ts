import { and, asc, desc, eq, gte, ilike, inArray, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getCartLines } from "./cart";
import { escapeLike } from "./catalog";
import type { StoreConfig } from "./config";
import type { Db } from "./db";
import { calculateTotals } from "./money";
import { activity, cart, cartItem, order, orderItem, product, user, variant } from "./schema";

export type Order = typeof order.$inferSelect;
export type OrderItem = typeof orderItem.$inferSelect;
export type OrderStatus = Order["status"];
export type PaymentMethod = Order["paymentMethod"];

/** An error whose message is safe and useful to show to a shopper. */
export class CheckoutError extends Error {}

const line = (max: number) => z.string().trim().max(max);
export const checkoutInput = (config: StoreConfig) => z.object({
  email: z.email("Enter a valid email address").trim().toLowerCase(),
  name: line(120).min(2, "Enter your full name"),
  phone: line(30).regex(/^[+()\d\s.-]{6,}$/, "Enter a phone number the courier can call"),
  line1: line(200).min(3, "Enter your street address"),
  line2: line(200).default(""),
  city: line(100).min(1, "Enter your city"),
  region: line(100).default(""),
  postalCode: line(20).default(""),
  country: z.enum(config.store.countries as [string, ...string[]], "Choose a country we ship to"),
});
export type CheckoutInput = z.infer<ReturnType<typeof checkoutInput>>;

/**
 * Turns a cart into an order. Runs in one transaction that locks the cart and takes stock atomically, so a double
 * click creates one order and two shoppers can never buy the same last item.
 */
export async function placeOrder(db: Db, config: StoreConfig, input: {
  cartId: string;
  customer: CheckoutInput;
  userId: string | null;
  paymentMethod: PaymentMethod;
}): Promise<Order & { items: OrderItem[] }> {
  return db.transaction(async (tx) => {
    const [locked] = await tx.select({ id: cart.id }).from(cart).where(eq(cart.id, input.cartId)).for("update");
    const lines = locked ? await getCartLines(tx as unknown as Db, locked.id) : [];
    if (lines.length === 0) throw new CheckoutError("Your cart is empty");

    // A fixed order prevents two overlapping checkouts from deadlocking.
    for (const item of [...lines].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
      const taken = await tx.update(variant).set({ stock: sql`${variant.stock} - ${item.quantity}::int` })
        .where(and(eq(variant.id, item.variantId), gte(variant.stock, item.quantity))).returning({ id: variant.id });
      if (taken.length === 0) {
        // Read again: another shopper may have bought some since the cart was loaded.
        const [now] = await tx.select({ stock: variant.stock }).from(variant).where(eq(variant.id, item.variantId));
        throw new CheckoutError(now && now.stock > 0
          ? `Only ${now.stock} left of ${item.productName}. Please lower the quantity.`
          : `${item.productName} just sold out. Please remove it to continue.`);
      }
    }

    const { email, ...address } = input.customer;
    const [created] = await tx.insert(order).values({
      ...calculateTotals(lines, config),
      userId: input.userId,
      email,
      address,
      status: input.paymentMethod === "stripe" ? "pending" : "confirmed",
      paymentStatus: input.paymentMethod === "test" ? "paid" : "unpaid",
      paymentMethod: input.paymentMethod,
      currency: config.store.currency,
      taxLabel: config.tax.label,
      taxInclusive: config.tax.inclusive,
    }).returning();
    const items = await tx.insert(orderItem).values(lines.map((item) => ({
      orderId: created!.id,
      variantId: item.variantId,
      productName: item.productName,
      variantName: item.variantName,
      image: item.image,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
    }))).returning();
    await tx.delete(cartItem).where(eq(cartItem.cartId, input.cartId));
    return { ...created!, items };
  });
}

export const getOrder = (db: Db, id: string) =>
  z.uuid().safeParse(id).success ? db.query.order.findFirst({ where: eq(order.id, id), with: { items: true } }) : Promise.resolve(undefined);

export const listCustomerOrders = (db: Db, userId: string) =>
  db.query.order.findMany({ where: eq(order.userId, userId), with: { items: true }, orderBy: desc(order.createdAt), limit: 100 });

export const setPaymentSession = (db: Db, id: string, paymentSessionId: string) =>
  db.update(order).set({ paymentSessionId }).where(eq(order.id, id));

/**
 * Records a successful online payment. Returns the order only the first time, so repeated webhooks are harmless.
 * Money that arrives for a cancelled order is recorded as paid, keeping it visible so staff can refund it.
 */
export async function markPaid(db: Db, id: string, paymentReference: string): Promise<Order | undefined> {
  const [paid] = await db.update(order).set({
    paymentStatus: "paid",
    paymentReference,
    status: sql`case when ${order.status} = 'pending' then 'confirmed' else ${order.status} end`,
  }).where(and(eq(order.id, id), eq(order.paymentStatus, "unpaid"))).returning();
  return paid;
}

/** Cancels an order that has not shipped and puts its items back in stock. Returns undefined if it was too late. */
export async function cancelOrder(db: Db, id: string, from: OrderStatus[] = ["pending", "confirmed"]): Promise<Order | undefined> {
  return db.transaction(async (tx) => {
    const [cancelled] = await tx.update(order).set({ status: "cancelled" })
      .where(and(eq(order.id, id), inArray(order.status, from))).returning();
    if (!cancelled) return undefined;
    const items = await tx.select().from(orderItem).where(eq(orderItem.orderId, id)).orderBy(asc(orderItem.variantId));
    for (const item of items) {
      if (item.variantId) await tx.update(variant).set({ stock: sql`${variant.stock} + ${item.quantity}::int` }).where(eq(variant.id, item.variantId));
    }
    return cancelled;
  });
}

/** Puts an order's items back in the cart, used when the payment page could not be opened. */
export async function restoreCart(db: Db, cartId: string, items: OrderItem[]): Promise<void> {
  const rows = items.flatMap(({ variantId, quantity }) => (variantId ? [{ cartId, variantId, quantity }] : []));
  if (rows.length) await db.insert(cartItem).values(rows).onConflictDoNothing();
}

export async function shipOrder(db: Db, id: string, tracking: string | null): Promise<Order | undefined> {
  const [shipped] = await db.update(order).set({ status: "shipped", tracking })
    .where(and(eq(order.id, id), eq(order.status, "confirmed"))).returning();
  return shipped;
}

/** Cash on delivery counts as paid once the parcel is handed over. */
export async function deliverOrder(db: Db, id: string): Promise<Order | undefined> {
  const [delivered] = await db.update(order).set({ status: "delivered", paymentStatus: "paid" })
    .where(and(eq(order.id, id), eq(order.status, "shipped"))).returning();
  return delivered;
}

export const markRefunded = (db: Db, id: string) =>
  db.update(order).set({ paymentStatus: "refunded" }).where(and(eq(order.id, id), eq(order.paymentStatus, "paid")));

// ------------------------------------------------------------------- admin
export function adminListOrders(db: Db, { status, search }: { status?: OrderStatus; search?: string } = {}) {
  const number = Number(search?.replace(/^#/, ""));
  return db.query.order.findMany({
    where: and(
      status ? eq(order.status, status) : undefined,
      search
        ? or(ilike(order.email, `%${escapeLike(search)}%`), Number.isSafeInteger(number) && number < 2 ** 31 ? eq(order.number, number) : undefined)
        : undefined,
    ),
    with: { items: { columns: { quantity: true } } },
    orderBy: desc(order.createdAt),
    limit: 200,
  });
}

export async function dashboardStats(db: Db, days = 30) {
  const since = new Date(Date.now() - days * 86_400_000);
  const previous = new Date(since.getTime() - days * 86_400_000);
  const counts = and(ne(order.status, "cancelled"), ne(order.status, "pending"));
  const summary = { revenue: sql<number>`coalesce(sum(${order.total}), 0)::float8`, orders: sql<number>`count(*)::int` };
  const day = sql<string>`to_char(${order.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
  const [[current], [before], daily, top, lowStock, toShip] = await Promise.all([
    db.select(summary).from(order).where(and(counts, gte(order.createdAt, since))),
    db.select(summary).from(order).where(and(counts, gte(order.createdAt, previous), sql`${order.createdAt} < ${since.toISOString()}::timestamptz`)),
    db.select({ day, ...summary }).from(order).where(and(counts, gte(order.createdAt, since))).groupBy(day),
    db.select({ name: orderItem.productName, sold: sql<number>`sum(${orderItem.quantity})::int`, revenue: sql<number>`sum(${orderItem.quantity} * ${orderItem.unitPrice})::float8` })
      .from(orderItem).innerJoin(order, eq(order.id, orderItem.orderId)).where(and(counts, gte(order.createdAt, since)))
      .groupBy(orderItem.productName).orderBy(desc(sql`sum(${orderItem.quantity})`)).limit(5),
    db.select({ productId: product.id, product: product.name, variant: variant.name, stock: variant.stock }).from(variant)
      .innerJoin(product, and(eq(product.id, variant.productId), eq(product.status, "active")))
      .where(sql`${variant.stock} <= 5`).orderBy(asc(variant.stock)).limit(6),
    db.$count(order, eq(order.status, "confirmed")),
  ]);
  const byDay = new Map(daily.map((row) => [row.day, row]));
  const series = Array.from({ length: days }, (_, i) => {
    const key = new Date(Date.now() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return { day: key, revenue: byDay.get(key)?.revenue ?? 0, orders: byDay.get(key)?.orders ?? 0 };
  });
  return { current: current!, previous: before!, series, top, lowStock, toShip };
}

export const listCustomers = (db: Db, search?: string) =>
  db.select({
    id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt,
    orders: sql<number>`count(${order.id})::int`,
    spent: sql<number>`coalesce(sum(${order.total}) filter (where ${order.paymentStatus} = 'paid'), 0)::float8`,
  }).from(user).leftJoin(order, eq(order.userId, user.id))
    .where(search ? or(ilike(user.name, `%${escapeLike(search)}%`), ilike(user.email, `%${escapeLike(search)}%`)) : undefined).groupBy(user.id).orderBy(desc(user.createdAt)).limit(200);

export const logActivity = (db: Db, actor: { id: string; name: string } | null, action: string, subject: string) =>
  db.insert(activity).values({ actorId: actor?.id ?? null, actorName: actor?.name ?? "System", action, subject });

export const listActivity = (db: Db) => db.select().from(activity).orderBy(desc(activity.createdAt)).limit(200);

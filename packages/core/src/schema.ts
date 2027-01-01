import { relations, sql } from "drizzle-orm";
import { boolean, check, index, integer, json, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { ROLES } from "./permissions";

const id = () => uuid().primaryKey().defaultRandom();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date());

// ---------------------------------------------------------------- identity
// Better Auth owns these four tables. With Clerk only `user` is used, and its id is the Clerk user id.
export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  phoneNumber: text().unique(),
  phoneNumberVerified: boolean().default(false),
  role: text({ enum: ROLES }).notNull().default("customer"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable("session", {
  id: text().primaryKey(),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
  token: text().notNull().unique(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  ipAddress: text(),
  userAgent: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index().on(t.userId)]);

export const account = pgTable("account", {
  id: text().primaryKey(),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
  accountId: text().notNull(),
  providerId: text().notNull(),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: timestamp({ withTimezone: true }),
  refreshTokenExpiresAt: timestamp({ withTimezone: true }),
  scope: text(),
  password: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index().on(t.userId)]);

export const verification = pgTable("verification", {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index().on(t.identifier)]);

// --------------------------------------------------------------- catalogue
export const category = pgTable("category", {
  id: id(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  position: integer().notNull().default(0),
});

export const product = pgTable("product", {
  id: id(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  description: text().notNull().default(""),
  /** Free-form facts shown on the product page, e.g. { "Material": "Oak" }. json, unlike jsonb, keeps their order. */
  details: json().$type<Record<string, string>>().notNull().default({}),
  images: jsonb().$type<string[]>().notNull().default([]),
  categoryId: uuid().references(() => category.id, { onDelete: "set null" }),
  status: text({ enum: ["draft", "active", "archived"] }).notNull().default("draft"),
  featured: boolean().notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index().on(t.status, t.createdAt), index().on(t.categoryId)]);

export const variant = pgTable("variant", {
  id: id(),
  productId: uuid().notNull().references(() => product.id, { onDelete: "cascade" }),
  name: text().notNull().default("Default"),
  sku: text(),
  price: integer().notNull(),
  compareAtPrice: integer(),
  stock: integer().notNull().default(0),
  image: text(),
  position: integer().notNull().default(0),
}, (t) => [
  index().on(t.productId),
  check("variant_stock_not_negative", sql`${t.stock} >= 0`),
  check("variant_price_not_negative", sql`${t.price} >= 0`),
]);

// -------------------------------------------------------------------- cart
export const cart = pgTable("cart", { id: id(), createdAt: createdAt(), updatedAt: updatedAt() });

export const cartItem = pgTable("cart_item", {
  cartId: uuid().notNull().references(() => cart.id, { onDelete: "cascade" }),
  variantId: uuid().notNull().references(() => variant.id, { onDelete: "cascade" }),
  quantity: integer().notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.cartId, t.variantId] }), check("cart_item_quantity_positive", sql`${t.quantity} > 0`)]);

// ------------------------------------------------------------------ orders
export interface Address {
  name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
}

export const order = pgTable("order", {
  /** Random, so it doubles as the private tracking link for guests. */
  id: id(),
  number: integer().notNull().unique().generatedByDefaultAsIdentity({ startWith: 1001 }),
  userId: text().references(() => user.id, { onDelete: "set null" }),
  email: text().notNull(),
  address: jsonb().$type<Address>().notNull(),
  status: text({ enum: ["pending", "confirmed", "shipped", "delivered", "cancelled"] }).notNull(),
  paymentStatus: text({ enum: ["unpaid", "paid", "refunded"] }).notNull().default("unpaid"),
  paymentMethod: text({ enum: ["stripe", "cod", "test"] }).notNull(),
  paymentSessionId: text(),
  paymentReference: text(),
  currency: text().notNull(),
  subtotal: integer().notNull(),
  shipping: integer().notNull(),
  tax: integer().notNull(),
  taxLabel: text().notNull(),
  taxInclusive: boolean().notNull(),
  total: integer().notNull(),
  tracking: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index().on(t.createdAt), index().on(t.userId), index().on(t.status)]);

export const orderItem = pgTable("order_item", {
  id: id(),
  orderId: uuid().notNull().references(() => order.id, { onDelete: "cascade" }),
  variantId: uuid().references(() => variant.id, { onDelete: "set null" }),
  // Copied at purchase time so later product edits never change past orders.
  productName: text().notNull(),
  variantName: text().notNull(),
  image: text(),
  unitPrice: integer().notNull(),
  quantity: integer().notNull(),
}, (t) => [index().on(t.orderId)]);

export const activity = pgTable("activity", {
  id: id(),
  actorId: text().references(() => user.id, { onDelete: "set null" }),
  actorName: text().notNull(),
  action: text().notNull(),
  subject: text().notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.createdAt)]);

// --------------------------------------------------------------- relations
export const productRelations = relations(product, ({ one, many }) => ({
  category: one(category, { fields: [product.categoryId], references: [category.id] }),
  variants: many(variant),
}));
export const variantRelations = relations(variant, ({ one }) => ({
  product: one(product, { fields: [variant.productId], references: [product.id] }),
}));
export const cartRelations = relations(cart, ({ many }) => ({ items: many(cartItem) }));
export const cartItemRelations = relations(cartItem, ({ one }) => ({
  cart: one(cart, { fields: [cartItem.cartId], references: [cart.id] }),
  variant: one(variant, { fields: [cartItem.variantId], references: [variant.id] }),
}));
export const orderRelations = relations(order, ({ many }) => ({ items: many(orderItem) }));
export const orderItemRelations = relations(orderItem, ({ one }) => ({
  order: one(order, { fields: [orderItem.orderId], references: [order.id] }),
}));

import { asc, eq } from "drizzle-orm";
import Stripe from "stripe";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  addToCart, calculateTotals, can, cancelOrder, checkoutInput, connectEmbedded, contrast, dashboardStats, deliverOrder, detectImage, formatMoney,
  getCartLines, getOrder, isStaff, listProducts, markPaid, migrate, parseConfig, placeOrder, readableOn, readableText, restoreCart, ROLES, saveProduct,
  schema, setQuantity, shipOrder, stripeProvider, themeCss, toMinor, type Db,
} from "../src/index";

const config = parseConfig({
  store: { name: "Test", supportEmail: "help@example.com", currency: "USD", countries: ["US"] },
  brand: {}, auth: {}, payments: ["cod", "stripe"],
  shipping: { flatRate: 5, freeOver: 100 }, tax: { rate: 10, inclusive: false },
});
const customer = checkoutInput(config).parse({ email: "Ann@Example.com", name: "Ann Lee", phone: "+1 555 0100", line1: "1 Main St", city: "Austin", country: "US" });

let db: Db;
let variantId: string;
let productId: string;
const stock = async () => (await db.select().from(schema.variant).where(eq(schema.variant.id, variantId)))[0]!.stock;
const checkout = (cartId: string, paymentMethod: "cod" | "stripe" = "cod") => placeOrder(db, config, { cartId, customer, userId: null, paymentMethod });

beforeAll(async () => {
  ({ db } = await connectEmbedded());
  await migrate(db);
});
beforeEach(async () => {
  await db.delete(schema.order);
  await db.delete(schema.product);
  ({ id: productId } = await saveProduct(db, null, { name: "Mug", status: "active", variants: [{ name: "Blue", price: 2000, stock: 5 }] }));
  variantId = (await db.select().from(schema.variant))[0]!.id;
});

describe("database", () => {
  it("applies each migration once", async () => {
    expect(await migrate(db)).toEqual([]);
  });
});

describe("totals", () => {
  const lines = [{ unitPrice: 2000, quantity: 2 }];
  it("adds tax on top when prices exclude it", () => {
    expect(calculateTotals(lines, config)).toEqual({ subtotal: 4000, shipping: 500, tax: 450, total: 4950 });
  });
  it("extracts tax when prices include it", () => {
    const inclusive = { ...config, tax: { ...config.tax, inclusive: true } };
    expect(calculateTotals(lines, inclusive)).toEqual({ subtotal: 4000, shipping: 500, tax: 409, total: 4500 });
  });
  it("ships free from the threshold", () => {
    expect(calculateTotals([{ unitPrice: 10_000, quantity: 1 }], config).shipping).toBe(0);
  });
  it("handles currencies without decimals", () => {
    expect(toMinor(1200, "JPY")).toBe(1200);
    expect(formatMoney(1200, { currency: "JPY", locale: "en-US" })).toBe("¥1,200");
  });
});

describe("cart", () => {
  it("caps quantity at stock and removes at zero", async () => {
    const cartId = await addToCart(db, null, variantId, 3);
    await addToCart(db, cartId, variantId, 9);
    expect((await getCartLines(db, cartId))[0]!.quantity).toBe(5);
    await setQuantity(db, cartId, variantId, 0);
    expect(await getCartLines(db, cartId)).toEqual([]);
  });
  it("refuses drafts", async () => {
    await saveProduct(db, productId, { name: "Mug", status: "draft", variants: [{ id: variantId, name: "Blue", price: 2000, stock: 5, previousStock: 5 }] });
    await expect(addToCart(db, null, variantId)).rejects.toThrow("sold out");
  });
});

describe("orders", () => {
  it("takes stock, snapshots items and empties the cart", async () => {
    const cartId = await addToCart(db, null, variantId, 2);
    const order = await checkout(cartId);
    expect(order).toMatchObject({ status: "confirmed", paymentStatus: "unpaid", email: "ann@example.com", total: 4950 });
    expect(order.items).toMatchObject([{ productName: "Mug", unitPrice: 2000, quantity: 2 }]);
    expect(await stock()).toBe(3);
    expect(await getCartLines(db, cartId)).toEqual([]);
  });
  it("creates one order when checkout is submitted twice", async () => {
    const cartId = await addToCart(db, null, variantId, 1);
    const results = await Promise.allSettled([checkout(cartId), checkout(cartId)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stock()).toBe(4);
  });
  it("never oversells and leaves a failed checkout untouched", async () => {
    const [a, b] = [await addToCart(db, null, variantId, 3), await addToCart(db, null, variantId, 3)];
    await checkout(a);
    await expect(checkout(b)).rejects.toThrow("Only 2 left of Mug");
    expect(await stock()).toBe(2);
    expect(await getCartLines(db, b)).toHaveLength(1);
  });
  it("restocks exactly once when cancelled", async () => {
    const order = await checkout(await addToCart(db, null, variantId, 2));
    expect(await cancelOrder(db, order.id)).toBeDefined();
    expect(await cancelOrder(db, order.id)).toBeUndefined();
    expect(await stock()).toBe(5);
  });
  it("only moves forward through confirmed, shipped, delivered", async () => {
    const order = await checkout(await addToCart(db, null, variantId, 1));
    expect(await deliverOrder(db, order.id)).toBeUndefined();
    expect(await shipOrder(db, order.id, "TRK1")).toMatchObject({ status: "shipped" });
    expect(await cancelOrder(db, order.id)).toBeUndefined();
    expect(await deliverOrder(db, order.id)).toMatchObject({ status: "delivered", paymentStatus: "paid" });
  });
  it("confirms a payment once, and keeps late money on a cancelled order visible", async () => {
    const order = await checkout(await addToCart(db, null, variantId, 1), "stripe");
    expect(order.status).toBe("pending");
    expect(await markPaid(db, order.id, "pi_1")).toMatchObject({ status: "confirmed", paymentStatus: "paid" });
    expect(await markPaid(db, order.id, "pi_1")).toBeUndefined();
    const late = await checkout(await addToCart(db, null, variantId, 1), "stripe");
    await cancelOrder(db, late.id, ["pending"]);
    expect(await markPaid(db, late.id, "pi_2")).toMatchObject({ status: "cancelled", paymentStatus: "paid" });
  });
  it("can put items back in the cart", async () => {
    const cartId = await addToCart(db, null, variantId, 2);
    await restoreCart(db, cartId, (await checkout(cartId)).items);
    expect((await getCartLines(db, cartId))[0]!.quantity).toBe(2);
  });
  it("ignores ids that are not real order ids", async () => {
    expect(await getOrder(db, "1001")).toBeUndefined();
  });
  it("counts only real sales on the dashboard", async () => {
    await checkout(await addToCart(db, null, variantId, 1));
    await cancelOrder(db, (await checkout(await addToCart(db, null, variantId, 1))).id);
    const stats = await dashboardStats(db);
    expect(stats.current).toEqual({ revenue: 2750, orders: 1 });
    expect(stats.series.at(-1)).toMatchObject({ orders: 1 });
    expect(stats.toShip).toBe(1);
  });
});

describe("catalogue", () => {
  it("keeps sales made while the product form was open", async () => {
    await checkout(await addToCart(db, null, variantId, 2));
    await saveProduct(db, productId, { name: "Mug", status: "active", variants: [{ id: variantId, name: "Blue", price: 2500, stock: 15, previousStock: 5 }] });
    expect(await stock()).toBe(13);
  });
  it("makes slugs unique and blocks script URLs", async () => {
    const draft = { name: "Mug", status: "draft" as const, variants: [{ name: "A", price: 1, stock: 0 }] };
    expect((await saveProduct(db, null, draft)).slug).toBe("mug-2");
    await expect(saveProduct(db, null, { ...draft, images: ["javascript:alert(1)"] })).rejects.toThrow();
  });
  it("searches, filters and sorts", async () => {
    await saveProduct(db, null, { name: "100% Wool Hat", status: "active", variants: [{ name: "Red", price: 900, stock: 0 }] });
    const names = async (filter: Parameters<typeof listProducts>[1]) => (await listProducts(db, filter)).products.map((p) => p.name);
    expect(await names({ search: "100%" })).toEqual(["100% Wool Hat"]);
    expect(await names({ search: "_" })).toEqual([]);
    expect(await names({ sort: "price-asc" })).toEqual(["100% Wool Hat", "Mug"]);
    expect(await names({ minPrice: 1000 })).toEqual(["Mug"]);
    expect(await names({ inStock: true })).toEqual(["Mug"]);
  });
  it("keeps variants in order", async () => {
    const saved = await saveProduct(db, null, { name: "Set", status: "active", variants: ["S", "M", "L"].map((name) => ({ name, price: 1, stock: 1 })) });
    const rows = await db.select().from(schema.variant).where(eq(schema.variant.productId, saved.id)).orderBy(asc(schema.variant.position));
    expect(rows.map((row) => row.name)).toEqual(["S", "M", "L"]);
  });
});

describe("stripe webhooks", () => {
  const provider = stripeProvider("sk_test_x", "whsec_test");
  const stripe = new Stripe("sk_test_x");
  const event = (type: string, object: object) => {
    const payload = JSON.stringify({ id: "evt_1", object: "event", type, data: { object } });
    return [payload, stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_test" })] as const;
  };
  const session = { metadata: { orderId: "o1" }, payment_status: "paid", payment_intent: "pi_1", amount_total: 4950, currency: "usd" };

  it("accepts a signed payment and rejects a forged one", async () => {
    const [body, signature] = event("checkout.session.completed", session);
    expect(await provider.parseWebhook(body, signature)).toEqual({ type: "paid", orderId: "o1", reference: "pi_1", amount: 4950, currency: "USD" });
    await expect(provider.parseWebhook(body.replace("4950", "1"), signature)).rejects.toThrow();
  });
  it("waits for delayed payments and reports expiry", async () => {
    expect(await provider.parseWebhook(...event("checkout.session.completed", { ...session, payment_status: "unpaid" }))).toBeNull();
    expect(await provider.parseWebhook(...event("checkout.session.expired", session))).toEqual({ type: "failed", orderId: "o1" });
  });
});

describe("safety", () => {
  it("limits roles", () => {
    expect(ROLES.filter((role) => can(role, "team:write"))).toEqual(["owner"]);
    expect(can("support", "orders:write")).toBe(false);
    expect(isStaff("customer")).toBe(false);
  });
  it("trusts file contents, not names", () => {
    expect(detectImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(detectImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe("jpg");
  });
  it("explains a bad config", () => {
    expect(() => parseConfig({ ...config, brand: { primary: "blue" } })).toThrow("6-digit hex");
  });
  it("keeps any brand colour readable", () => {
    for (const color of ["#FFE600", "#1F4BFF", "#0B3D2E", "#FF7A45", "#808080", "#000000", "#FFFFFF"]) {
      expect(contrast(color, readableOn(color))).toBeGreaterThan(4.5);
      for (const background of ["#f4f5f7", "#1a1d23"]) expect(contrast(readableText(color, background), background)).toBeGreaterThan(4.5);
    }
    expect(themeCss(config.brand)).toContain("--t-primary:#1F4BFF");
  });
});

import { calculateTotals, toMinor } from "./money";
import type { StoreConfig } from "./config";
import type { Db } from "./db";
import { category, order, orderItem, product, variant } from "./schema";

const CATEGORIES = ["Lighting", "Tableware", "Carry", "Desk"];

const PRODUCTS: { name: string; category: string; price: number; was?: number; featured?: boolean; description: string; details: Record<string, string>; options: [name: string, image: string, stock: number][] }[] = [
  { name: "Orbit Lamp", category: "Lighting", price: 129, featured: true, description: "A dimmable table lamp with a globe that seems to balance on its stand. Touch the base to step through three levels of warm light.", details: { Height: "38 cm", Material: "Opal glass, powder-coated steel", Bulb: "LED included, 2700 K" }, options: [["Coral", "lamp-coral", 14], ["Cobalt", "lamp-cobalt", 4]] },
  { name: "Stack Mug", category: "Tableware", price: 24, featured: true, description: "A thick-walled stoneware mug that keeps coffee hot and nests neatly with its siblings. The handle fits three fingers comfortably.", details: { Capacity: "320 ml", Material: "Glazed stoneware", Care: "Dishwasher and microwave safe" }, options: [["Marigold", "mug-marigold", 42], ["Mint", "mug-mint", 30], ["Cobalt", "mug-cobalt", 0]] },
  { name: "Roll-Top Backpack", category: "Carry", price: 148, was: 175, featured: true, description: "A weatherproof daypack that grows from 18 to 24 litres. The padded sleeve lifts your laptop clear of the floor when you set the bag down.", details: { Volume: "18–24 L", Material: "Recycled nylon", Laptop: "Up to 16 inches" }, options: [["Forest", "backpack-forest", 11], ["Coral", "backpack-coral", 9]] },
  { name: "Loop Headphones", category: "Desk", price: 219, featured: true, description: "Over-ear headphones with soft knit cushions you can take off and wash. Forty hours on a charge, and a real button for everything.", details: { Battery: "40 hours", Weight: "248 g", Connection: "Bluetooth 5.4, 3.5 mm" }, options: [["Cloud", "headphones-cloud", 18], ["Cobalt", "headphones-cobalt", 7]] },
  { name: "Arc Vase", category: "Tableware", price: 58, description: "A hand-glazed vase with a narrow neck that holds a single stem upright or a loose bunch in place.", details: { Height: "26 cm", Material: "Glazed ceramic", Waterproof: "Yes" }, options: [["Coral", "vase-coral", 16], ["Mint", "vase-mint", 3]] },
  { name: "Tempo Clock", category: "Desk", price: 64, description: "A silent wall or desk clock with a sweeping hand and no ticking. Large markers make it easy to read from across the room.", details: { Diameter: "24 cm", Movement: "Silent quartz", Power: "1 × AA" }, options: [["Marigold", "clock-marigold", 21]] },
  { name: "Pour Kettle", category: "Tableware", price: 96, was: 120, description: "A gooseneck kettle with a slow, steady pour for filter coffee and tea. Works on every kind of hob.", details: { Capacity: "0.9 L", Material: "Stainless steel", Hob: "All, including induction" }, options: [["Forest", "kettle-forest", 12], ["Cloud", "kettle-cloud", 8]] },
  { name: "Market Tote", category: "Carry", price: 42, description: "A heavy canvas tote with a flat base that stands up on its own, plus an inside pocket for keys and phone.", details: { Volume: "16 L", Material: "18 oz organic cotton", Care: "Machine wash cold" }, options: [["Marigold", "tote-marigold", 35], ["Mint", "tote-mint", 27]] },
];

/** Fills an empty store with sample products so it looks alive on first run. */
export async function seedCatalog(db: Db, config: StoreConfig): Promise<boolean> {
  if (await db.$count(product)) return false;
  const money = (amount: number) => toMinor(amount, config.store.currency);
  await db.transaction(async (tx) => {
    const categories = await tx.insert(category)
      .values(CATEGORIES.map((name, position) => ({ name, slug: name.toLowerCase(), position }))).returning();
    for (const [index, item] of PRODUCTS.entries()) {
      const [created] = await tx.insert(product).values({
        name: item.name,
        slug: item.name.toLowerCase().replace(/\W+/g, "-"),
        description: item.description,
        details: item.details,
        images: item.options.map(([, image]) => `/demo/${image}.svg`),
        categoryId: categories.find((c) => c.name === item.category)!.id,
        status: "active",
        featured: item.featured ?? false,
        createdAt: new Date(Date.now() - index * 86_400_000),
      }).returning();
      await tx.insert(variant).values(item.options.map(([name, image, stock], position) => ({
        productId: created!.id, name, stock, position, price: money(item.price), compareAtPrice: item.was ? money(item.was) : null, image: `/demo/${image}.svg`,
      })));
    }
  });
  return true;
}

/** Adds two months of made-up orders so the demo dashboard has something to show. Never used with a real database. */
export async function seedDemoOrders(db: Db, config: StoreConfig): Promise<void> {
  const variants = await db.query.variant.findMany({ with: { product: true } });
  const names = ["Maya Chen", "Oliver Grant", "Sofia Rossi", "Noah Weber", "Amara Okafor", "Lucas Silva", "Emma Larsen", "Ravi Nair"];
  let state = 7;
  const random = () => (state = (state * 48_271) % 2_147_483_647) / 2_147_483_647;
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!;
  for (let daysAgo = 59; daysAgo >= 0; daysAgo--) {
    for (let n = Math.floor(random() * (daysAgo < 30 ? 4 : 3)); n > 0; n--) {
      const name = pick(names);
      const chosen = [...new Set([pick(variants), pick(variants)])].slice(0, 1 + Math.floor(random() * 2));
      const lines = chosen.map((item) => ({ item, unitPrice: item.price, quantity: 1 + Math.floor(random() * 2) }));
      const status = daysAgo > 5 ? (random() < 0.06 ? "cancelled" : "delivered") : daysAgo > 1 ? "shipped" : "confirmed";
      const [created] = await db.insert(order).values({
        ...calculateTotals(lines, config),
        email: `${name.toLowerCase().replace(" ", ".")}@example.com`,
        address: { name, phone: "+1 555 0100", line1: "12 Sample Street", line2: "", city: "Springfield", region: "IL", postalCode: "62701", country: config.store.countries[0]! },
        status,
        paymentStatus: status === "cancelled" ? "refunded" : "paid",
        paymentMethod: "test",
        currency: config.store.currency,
        taxLabel: config.tax.label,
        taxInclusive: config.tax.inclusive,
        createdAt: new Date(Date.now() - daysAgo * 86_400_000 - random() * 36_000_000),
      }).returning({ id: order.id });
      await db.insert(orderItem).values(lines.map(({ item, unitPrice, quantity }) => ({
        orderId: created!.id, variantId: item.id, productName: item.product.name, variantName: item.name, image: item.image, unitPrice, quantity,
      })));
    }
  }
}

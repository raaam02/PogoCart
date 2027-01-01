import { listCategories, listProducts, toMinor } from "@pogocart/core";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { countryName, money } from "@/components/format";
import { ProductCard } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { getDb } from "@/server/db";
import { config } from "@/store-config";

const { store, shipping, payments } = config;

export default async function HomePage() {
  const db = await getDb();
  const [{ products, total }, categories] = await Promise.all([listProducts(db), listCategories(db)]);
  const shelf = products.slice(0, 4);
  const facts = [
    shipping.flatRate === 0 ? "Free shipping on every order" : shipping.freeOver !== null ? `Free shipping from ${money(toMinor(shipping.freeOver, store.currency))}` : null,
    store.countries.length > 1 ? store.countries.length > 3 ? `We ship to ${store.countries.length} countries` : `We ship to ${new Intl.ListFormat(store.locale).format(store.countries.map(countryName))}` : null,
    payments.includes("cod") ? "Pay when it arrives, if you prefer" : null,
  ].filter((fact) => fact !== null);

  return (
    <>
      <section className="overflow-hidden bg-primary text-on-primary">
        <div className="wrap pt-12 sm:pt-16">
          <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[1fr_auto]">
            <h1 className="max-w-[13ch] text-[clamp(2.75rem,8vw,6.5rem)] font-extrabold leading-[0.95] tracking-[-0.035em]">{store.tagline || store.name}</h1>
            <div className="max-w-sm pb-2 lg:max-w-xs">
              {store.description && <p className="text-lg leading-relaxed">{store.description}</p>}
              <Link href="/products" className="btn mt-5 min-h-12 bg-accent px-6 text-on-accent">Shop {total < 2 ? "now" : `all ${total}`} <ArrowRight aria-hidden className="size-4" /></Link>
            </div>
          </div>
          {shelf.length > 0 && (
            <ul className="mt-8 grid grid-cols-2 gap-x-4 sm:mt-12 sm:grid-cols-4 sm:gap-x-8">
              {shelf.map((product, i) => (
                <li key={product.id} className={i > 1 ? "hidden sm:block" : ""}>
                  <Link href={`/products/${product.slug}`} className="hop-trigger group relative block">
                    <div className="anim-land" style={{ animationDelay: `${120 + i * 110}ms` }}>
                      <ProductImage src={product.images[0]} alt={product.name} sizes="(min-width: 640px) 25vw, 50vw" priority className="hop rounded-t-box" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div aria-hidden className="h-4 bg-accent" />
      </section>

      {facts.length > 0 && (
        <div className="border-b border-line">
          <ul className="wrap flex flex-wrap gap-x-10 gap-y-2 py-5 font-medium">{facts.map((fact) => <li key={fact}>{fact}</li>)}</ul>
        </div>
      )}

      <section className="wrap pt-16" aria-labelledby="popular">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 id="popular" className="text-4xl font-extrabold">Start here</h2>
          <nav aria-label="Shop by category" className="flex flex-wrap gap-2 md:hidden">
            {categories.map((c) => <Link key={c.id} href={`/products?category=${c.slug}`} className="btn btn-quiet !rounded-full">{c.name}</Link>)}
          </nav>
        </div>
        {products.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
            {products.slice(0, 8).map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <p className="text-lg text-muted">New products are on their way. Please check back soon.</p>
        )}
      </section>
    </>
  );
}

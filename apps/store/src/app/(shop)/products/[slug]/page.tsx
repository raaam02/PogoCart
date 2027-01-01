import { getProduct, listProducts, toMajor } from "@pogocart/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProductBuy } from "@/components/product-buy";
import { ProductCard } from "@/components/product-card";
import { getDb } from "@/server/db";
import { getBaseUrl } from "@/server/env";
import { config } from "@/store-config";

type Props = { params: Promise<{ slug: string }> };
function decode(slug: string): string {
  try {
    return decodeURIComponent(slug).replaceAll("\0", "");
  } catch {
    return notFound(); // a broken address such as /products/%E0
  }
}

const find = cache(async (slug: string) => {
  const product = await getProduct(await getDb(), decode(slug));
  return product?.variants.length ? product : notFound();
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await find((await params).slug);
  const description = product.description.slice(0, 155);
  return { title: product.name, description, alternates: { canonical: `/products/${product.slug}` }, openGraph: { title: product.name, description, images: product.images.slice(0, 1) } };
}

export default async function ProductPage({ params }: Props) {
  const product = await find((await params).slug);
  const [{ products }, baseUrl] = await Promise.all([listProducts(await getDb(), { category: product.category?.slug }), getBaseUrl()]);
  const related = products.filter((p) => p.id !== product.id).slice(0, 4);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.images.map((src) => new URL(src, baseUrl).href),
    offers: product.variants.map((v) => ({
      "@type": "Offer",
      name: v.name,
      sku: v.sku ?? undefined,
      price: toMajor(v.price, config.store.currency),
      priceCurrency: config.store.currency,
      availability: `https://schema.org/${v.stock ? "InStock" : "OutOfStock"}`,
      url: `${baseUrl}/products/${product.slug}`,
    })),
  };
  return (
    <div className="wrap pt-6 sm:pt-10">
      {/* "<" is escaped so product text can never close the script tag. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ProductBuy name={product.name} category={product.category?.name ?? null} description={product.description} details={product.details} images={product.images}
        variants={product.variants.map(({ id, name, price, compareAtPrice, stock, image }) => ({ id, name, price, compareAtPrice, stock, image }))} />
      {related.length > 0 && (
        <section className="mt-24">
          <h2 className="mb-8 text-3xl font-extrabold">Goes well with</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">{related.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
    </div>
  );
}

import type { ProductListItem } from "@pogocart/core";
import Link from "next/link";
import { Price } from "./price";
import { ProductImage } from "./product-image";

export function ProductCard({ product, priority }: { product: ProductListItem; priority?: boolean }) {
  const cheapest = product.variants.reduce((a, b) => (b.price < a.price ? b : a));
  const soldOut = product.variants.every((v) => v.stock === 0);
  const onSale = cheapest.compareAtPrice !== null && cheapest.compareAtPrice > cheapest.price;
  return (
    <Link href={`/products/${product.slug}`} className="hop-trigger group block rounded-box">
      <div className="relative overflow-hidden rounded-box bg-surface transition-colors duration-300 group-hover:bg-primary-soft">
        <ProductImage src={product.images[0]} alt="" sizes="(min-width: 1024px) 25vw, 50vw" priority={priority} className="hop" />
        {(soldOut || onSale) && (
          <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold ${soldOut ? "bg-bg text-fg" : "bg-accent text-on-accent"}`}>{soldOut ? "Sold out" : "Sale"}</span>
        )}
      </div>
      <h3 className="mt-3 font-body text-base font-semibold leading-snug tracking-normal">{product.name}</h3>
      <p className="mt-0.5 text-[0.95rem]"><Price price={cheapest.price} was={cheapest.compareAtPrice} from={product.variants.some((v) => v.price !== cheapest.price)} /></p>
      {product.variants.length > 1 && <p className="mt-0.5 text-sm text-muted">{product.variants.length} options</p>}
    </Link>
  );
}

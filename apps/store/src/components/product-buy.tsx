"use client";

import { useState } from "react";
import { AddToCart } from "./cart";
import { money, optionName } from "./format";
import { Price } from "./price";
import { ProductImage } from "./product-image";

interface Variant { id: string; name: string; price: number; compareAtPrice: number | null; stock: number; image: string | null }
interface Props { name: string; category: string | null; description: string; details: Record<string, string>; images: string[]; variants: Variant[] }

export function ProductBuy({ name, category, description, details, images, variants }: Props) {
  const [selected, setSelected] = useState(variants.find((v) => v.stock > 0) ?? variants[0]!);
  const gallery = [...new Set([...images, ...variants.flatMap((v) => v.image ?? [])])];
  const [image, setImage] = useState(selected.image ?? gallery[0]);
  const choose = (variant: Variant) => {
    setSelected(variant);
    if (variant.image) setImage(variant.image);
  };
  const soldOut = selected.stock === 0;
  return (
    <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-14">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <div className="overflow-hidden rounded-box bg-surface"><ProductImage key={image} src={image} alt={name} sizes="(min-width: 1024px) 55vw, 100vw" priority className="animate-[fade-in_250ms]" /></div>
        {gallery.length > 1 && (
          <div className="mt-3 flex gap-3 overflow-x-auto p-1">
            {gallery.map((src, i) => (
              <button key={src} onClick={() => setImage(src)} aria-label={`Show picture ${i + 1}`} aria-pressed={src === image}
                className={`w-20 shrink-0 overflow-hidden rounded-control bg-surface ring-2 transition-shadow ${src === image ? "ring-fg" : "ring-transparent hover:ring-line"}`}>
                <ProductImage src={src} alt="" sizes="80px" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        {category && <p className="text-muted">{category}</p>}
        <h1 className="mt-1 text-4xl font-extrabold sm:text-5xl">{name}</h1>
        <p className="mt-4 text-2xl font-semibold"><Price price={selected.price} was={selected.compareAtPrice} /></p>
        {(variants.length > 1 || optionName(selected.name)) && (
          <fieldset className="mt-7">
            <legend className="mb-2 font-semibold">Option: <span className="font-normal">{selected.name}</span></legend>
            <div className="flex flex-wrap gap-2">
              {variants.map((variant) => (
                <label key={variant.id} className="relative">
                  <input type="radio" name="option" checked={variant.id === selected.id} onChange={() => choose(variant)} className="peer absolute inset-0 opacity-0" />
                  <span className={`btn border border-line peer-checked:border-primary-text peer-checked:bg-primary-soft peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 ${variant.stock ? "" : "text-muted line-through"}`}>{variant.name}{variant.stock === 0 && <span className="sr-only"> (sold out)</span>}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="mt-7"><AddToCart variantId={selected.id} soldOut={soldOut} price={money(selected.price)} /></div>
        {!soldOut && selected.stock <= 5 && <p className="mt-3 font-medium text-warn">Only {selected.stock} left</p>}
        <p className="mt-8 whitespace-pre-line text-lg leading-relaxed">{description}</p>
        {Object.keys(details).length > 0 && (
          <dl className="mt-8 border-t border-line">
            {Object.entries(details).map(([term, value]) => (
              <div key={term} className="grid grid-cols-[8rem_1fr] gap-4 border-b border-line py-3"><dt className="text-muted">{term}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}

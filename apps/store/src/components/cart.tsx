"use client";

import type { CartLine } from "@pogocart/core/cart";
import { Check, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import Link from "next/link";
import { createContext, useContext, useEffect, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { addItem, changeQuantity } from "@/app/(shop)/actions";
import { money, optionName } from "./format";
import { ProductImage } from "./product-image";

const CartContext = createContext<{ lines: CartLine[]; open: () => void }>({ lines: [], open: () => {} });

export function CartProvider({ lines, freeShippingFrom, children }: { lines: CartLine[]; freeShippingFrom: number | null; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  return (
    <CartContext value={{ lines, open: () => dialog.current?.showModal() }}>
      {children}
      <dialog ref={dialog} aria-label="Cart" onClick={(event) => event.target === dialog.current && close()}
        className="drawer fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-md bg-bg">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <h2 className="text-xl font-bold">Your cart</h2>
            <button onClick={close} aria-label="Close cart" className="grid size-11 place-items-center rounded-full hover:bg-surface"><X className="size-5" /></button>
          </div>
          {lines.length === 0 ? (
            <div className="grid flex-1 place-content-center justify-items-center gap-4 p-8 text-center">
              <ShoppingBag aria-hidden className="size-10 text-muted" strokeWidth={1.5} />
              <p>Nothing in here yet.</p>
              <Link href="/products" onClick={close} className="btn btn-primary">Browse products</Link>
            </div>
          ) : (
            <>
              <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
                {lines.map((line) => <Line key={line.variantId} line={line} onNavigate={close} />)}
              </ul>
              <div className="border-t border-line p-5">
                {freeShippingFrom !== null && <FreeShipping subtotal={subtotal} from={freeShippingFrom} />}
                <p className="flex justify-between text-lg font-semibold"><span>Subtotal</span><span className="tabular-nums">{money(subtotal)}</span></p>
                <Link href="/checkout" onClick={close} className="btn btn-primary mt-4 min-h-12 w-full">Check out</Link>
              </div>
            </>
          )}
        </div>
      </dialog>
    </CartContext>
  );
}

function FreeShipping({ subtotal, from }: { subtotal: number; from: number }) {
  const left = from - subtotal;
  return (
    <div className="mb-4">
      <p className="text-sm">{left > 0 ? <>Add <strong className="tabular-nums">{money(left)}</strong> more for free shipping</> : <strong>You get free shipping</strong>}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface">
        <div className="h-full origin-left rounded-full bg-accent transition-transform duration-500" style={{ transform: `scaleX(${Math.min(1, subtotal / from)})` }} />
      </div>
    </div>
  );
}

function Line({ line, onNavigate }: { line: CartLine; onNavigate: () => void }) {
  const [quantity, setOptimistic] = useOptimistic(line.quantity);
  const [, start] = useTransition();
  const change = (next: number) => start(async () => {
    setOptimistic(next);
    await changeQuantity(line.variantId, next);
  });
  if (quantity === 0) return null;
  return (
    <li className="flex gap-4 py-4">
      <div className="size-20 shrink-0 overflow-hidden rounded-control bg-surface"><ProductImage src={line.image} alt="" sizes="80px" /></div>
      <div className="min-w-0 flex-1">
        <Link href={`/products/${line.slug}`} onClick={onNavigate} className="font-semibold hover:underline">{line.productName}</Link>
        {optionName(line.variantName) && <p className="text-sm text-muted">{line.variantName}</p>}
        {line.stock < quantity && <p className="text-sm text-danger">{line.stock ? `Only ${line.stock} left` : "Sold out"}</p>}
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center rounded-control border border-line">
            <button onClick={() => change(quantity - 1)} aria-label={quantity === 1 ? `Remove ${line.productName}` : "One fewer"} className="grid size-10 place-items-center">
              {quantity === 1 ? <Trash2 className="size-4" /> : <Minus className="size-4" />}
            </button>
            <span aria-live="polite" className="w-7 text-center tabular-nums">{quantity}</span>
            <button onClick={() => change(quantity + 1)} disabled={quantity >= Math.min(line.stock, 20)} aria-label="One more" className="grid size-10 place-items-center disabled:opacity-30"><Plus className="size-4" /></button>
          </div>
          <span className="font-semibold tabular-nums">{money(line.unitPrice * quantity)}</span>
        </div>
      </div>
    </li>
  );
}

export function CartButton() {
  const { lines, open } = useContext(CartContext);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <button onClick={open} aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`} className="relative grid size-11 place-items-center rounded-full hover:bg-surface">
      <ShoppingBag className="size-5" />
      {count > 0 && <span key={count} className="anim-bump absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-bold text-on-accent">{count}</span>}
    </button>
  );
}

export function AddToCart({ variantId, soldOut, price }: { variantId: string; soldOut: boolean; price: string }) {
  const { open } = useContext(CartContext);
  const [pending, start] = useTransition();
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 1800);
    return () => clearTimeout(timer);
  }, [added]);
  const add = () => start(async () => {
    const result = await addItem(variantId);
    setError(result.error);
    if (!result.error) {
      setAdded(true);
      open();
    }
  });
  return (
    <div>
      <button onClick={add} disabled={soldOut || pending} className="btn btn-primary min-h-14 w-full text-lg">
        {soldOut ? "Sold out" : added ? <><Check aria-hidden className="anim-bump size-5" /> Added</> : pending ? "Adding…" : <>Add to cart<span aria-hidden className="opacity-50">|</span><span className="tabular-nums">{price}</span></>}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}

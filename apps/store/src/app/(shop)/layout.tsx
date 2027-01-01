import { isStaff, listCategories, toMinor } from "@pogocart/core";
import { Search, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CartButton, CartProvider } from "@/components/cart";
import { PAGES } from "@/content/pages";
import { getCart } from "@/server/cart";
import { getDb } from "@/server/db";
import { getUser } from "@/server/session";
import { config } from "@/store-config";

const { name, tagline, currency, supportEmail } = config.store;
const { freeOver } = config.shipping;

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const [lines, user, categories] = await Promise.all([getCart(), getUser(), getDb().then(listCategories)]);
  return (
    <CartProvider lines={lines} freeShippingFrom={freeOver === null ? null : toMinor(freeOver, currency)}>
      <a href="#main" className="btn btn-primary fixed left-4 top-2 z-50 -translate-y-20 focus:translate-y-0">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-line bg-bg">
        <div className="wrap flex h-16 items-center gap-2 sm:gap-6">
          <Link href="/" className="mr-auto truncate font-display text-xl font-extrabold tracking-tight md:mr-0">{name}</Link>
          <nav aria-label="Categories" className="mr-auto hidden items-center gap-1 md:flex">
            <Link href="/products" className="rounded-full px-3 py-2 font-medium hover:bg-surface">Shop all</Link>
            {categories.slice(0, 5).map((c) => <Link key={c.id} href={`/products?category=${c.slug}`} className="rounded-full px-3 py-2 font-medium hover:bg-surface">{c.name}</Link>)}
          </nav>
          <form action="/products" role="search" className="relative hidden lg:block">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input name="search" type="search" aria-label="Search products" placeholder="Search" className="field w-44 !rounded-full !pl-9 transition-[width] focus:w-60" />
          </form>
          <div className="flex items-center">
            {user && isStaff(user.role) && <Link href="/admin" className="mr-1 rounded-full px-3 py-2 font-medium hover:bg-surface">Admin</Link>}
            <Link href="/products" aria-label="Search and browse" className="grid size-11 place-items-center rounded-full hover:bg-surface lg:hidden"><Search className="size-5" /></Link>
            <Link href={user ? "/account" : "/login"} aria-label={user ? "Your account" : "Log in"} className="grid size-11 place-items-center rounded-full hover:bg-surface"><UserRound className="size-5" /></Link>
            <CartButton />
          </div>
        </div>
      </header>
      <main id="main" className="min-h-[70vh]">{children}</main>
      <footer className="mt-24 border-t border-line bg-surface">
        <div className="wrap grid gap-10 py-14 sm:grid-cols-[2fr_1fr_1fr]">
          <div>
            <p className="font-display text-2xl font-extrabold tracking-tight">{name}</p>
            <p className="mt-1 max-w-xs text-muted">{tagline}</p>
          </div>
          <nav aria-label="Shop" className="grid content-start gap-2.5">
            {categories.slice(0, 6).map((c) => <Link key={c.id} href={`/products?category=${c.slug}`} className="w-fit hover:underline">{c.name}</Link>)}
          </nav>
          <nav aria-label="Help" className="grid content-start gap-2.5">
            {PAGES.map((page) => <Link key={page.slug} href={`/pages/${page.slug}`} className="w-fit hover:underline">{page.title}</Link>)}
            <a href={`mailto:${supportEmail}`} className="w-fit hover:underline">{supportEmail}</a>
          </nav>
        </div>
      </footer>
    </CartProvider>
  );
}

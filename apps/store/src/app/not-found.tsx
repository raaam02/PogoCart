import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-[70vh] place-content-center justify-items-center gap-4 px-4 text-center">
      <h1 className="text-5xl font-extrabold">We can't find that page</h1>
      <p className="text-lg text-muted">It may have moved, or the product is no longer sold.</p>
      <Link href="/products" className="btn btn-primary">Browse products</Link>
    </main>
  );
}

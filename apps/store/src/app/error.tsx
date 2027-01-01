"use client";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-[70vh] place-content-center justify-items-center gap-4 px-4 text-center">
      <h1 className="text-5xl font-extrabold">Something went wrong</h1>
      <p className="max-w-lg text-lg text-muted">{process.env.NODE_ENV === "development" ? error.message : "Please try again. If it keeps happening, contact us."}</p>
      <button onClick={reset} className="btn btn-primary">Try again</button>
      {error.digest && <p className="text-sm text-muted">Reference: {error.digest}</p>}
    </main>
  );
}

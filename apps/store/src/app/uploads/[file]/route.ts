import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { uploadsDir } from "@/server/env";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif" };

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const match = /^[0-9a-f-]{36}\.(jpg|png|webp|avif)$/.exec((await params).file);
  if (!match) return new Response("Not found", { status: 404 });
  try {
    const bytes = await readFile(join(/* turbopackIgnore: true */ uploadsDir, match[0]));
    return new Response(new Uint8Array(bytes), { headers: { "content-type": TYPES[match[1]!]!, "cache-control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

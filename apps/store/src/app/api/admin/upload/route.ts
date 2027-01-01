import { getStorage, MAX_UPLOAD_BYTES, uploadImage } from "@pogocart/core";
import { uploadsDir } from "@/server/env";
import { requirePermission } from "@/server/session";
import { config } from "@/store-config";

export async function POST(request: Request) {
  // Browsers label cross-site requests, so another website cannot upload using a signed-in admin's cookies.
  if (!["same-origin", null].includes(request.headers.get("sec-fetch-site"))) return Response.json({ error: "Not allowed" }, { status: 403 });
  try {
    await requirePermission("products:write");
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 403 });
  }
  if (Number(request.headers.get("content-length")) > MAX_UPLOAD_BYTES) return Response.json({ error: "Images can be up to 8 MB" }, { status: 413 });
  try {
    const url = await uploadImage(getStorage(config, uploadsDir), new Uint8Array(await request.arrayBuffer()));
    return Response.json({ url });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 400 });
  }
}

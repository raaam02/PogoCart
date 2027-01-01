import { createHash, randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { AwsClient } from "aws4fetch";
import type { StoreConfig } from "../config";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

/** Reads the real type from the file's first bytes; the name and declared type cannot be trusted. SVG is refused. */
export function detectImage(bytes: Uint8Array): { ext: string; type: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", type: "image/png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  if (ascii(4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(8, 12))) return { ext: "avif", type: "image/avif" };
  return null;
}

export interface StorageProvider {
  put(key: string, bytes: Uint8Array<ArrayBuffer>, type: string): Promise<string>;
  /** Writes and removes a tiny file to prove the keys work. */
  check(): Promise<void>;
}

const PROBE = new Uint8Array(Buffer.from("R0lGODlhAQABAAAAACw=", "base64"));

export function localStorage(dir: string): StorageProvider {
  return {
    async put(key, bytes) {
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, key), bytes);
      return `/uploads/${key}`;
    },
    async check() {
      await this.put("probe.tmp", PROBE, "image/gif");
      await unlink(join(dir, "probe.tmp"));
    },
  };
}

interface S3Options { endpoint: string; publicUrl: string; region: string; accessKeyId: string; secretAccessKey: string }

/** Amazon S3, Cloudflare R2 and every other S3-compatible store. */
export function s3Storage({ endpoint, publicUrl, region, accessKeyId, secretAccessKey }: S3Options): StorageProvider {
  const client = new AwsClient({ accessKeyId, secretAccessKey, region, service: "s3", retries: 2 });
  const send = async (key: string, init: { method: string; body?: Uint8Array<ArrayBuffer>; headers?: Record<string, string> }) => {
    const response = await client.fetch(`${endpoint}/${key}`, init);
    if (!response.ok) throw new Error(`Storage answered ${response.status}: ${(await response.text()).match(/<Message>(.*?)</)?.[1] ?? "check the keys and bucket name"}`);
  };
  return {
    async put(key, bytes, type) {
      await send(key, { method: "PUT", body: bytes, headers: { "content-type": type, "cache-control": "public, max-age=31536000, immutable" } });
      return `${publicUrl.replace(/\/$/, "")}/${key}`;
    },
    async check() {
      const key = `pogocart-probe-${randomUUID()}.gif`;
      await this.put(key, PROBE, "image/gif");
      await send(key, { method: "DELETE" });
    },
  };
}

export function cloudinaryStorage(cloud: string, apiKey: string, apiSecret: string): StorageProvider {
  return {
    async put(key, bytes, type) {
      const params = { public_id: key.replace(/\.\w+$/, ""), timestamp: String(Math.floor(Date.now() / 1000)) };
      const signature = createHash("sha1")
        .update(`public_id=${params.public_id}&timestamp=${params.timestamp}${apiSecret}`).digest("hex");
      const form = new FormData();
      form.set("file", new Blob([bytes], { type }));
      for (const [name, value] of Object.entries({ ...params, api_key: apiKey, signature })) form.set(name, value);
      const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, { method: "POST", body: form });
      const result = (await response.json()) as { secure_url?: string; error?: { message: string } };
      if (!result.secure_url) throw new Error(`Cloudinary: ${result.error?.message ?? response.status}`);
      return result.secure_url;
    },
    async check() {
      const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/ping`, {
        headers: { authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}` },
      });
      if (!response.ok) throw new Error(`Cloudinary answered ${response.status}. Check the cloud name, key and secret.`);
    },
  };
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run \`npm run doctor\` for help.`);
  return value;
}

export function getStorage(config: StoreConfig, uploadsDir: string): StorageProvider {
  switch (config.storage) {
    case "local":
      return localStorage(uploadsDir);
    case "cloudinary":
      return cloudinaryStorage(required("CLOUDINARY_CLOUD_NAME"), required("CLOUDINARY_API_KEY"), required("CLOUDINARY_API_SECRET"));
    case "s3":
    case "r2": {
      const bucket = required("S3_BUCKET");
      const region = config.storage === "r2" ? "auto" : required("S3_REGION");
      return s3Storage({
        region,
        endpoint: config.storage === "r2"
          ? `https://${required("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${bucket}`
          : `https://${bucket}.s3.${region}.amazonaws.com`,
        publicUrl: required("S3_PUBLIC_URL"),
        accessKeyId: required("S3_ACCESS_KEY_ID"),
        secretAccessKey: required("S3_SECRET_ACCESS_KEY"),
      });
    }
  }
}

export async function uploadImage(storage: StorageProvider, bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new Error("Images can be up to 8 MB");
  const image = detectImage(bytes);
  if (!image) throw new Error("Use a JPG, PNG, WebP or AVIF image");
  return storage.put(`${randomUUID()}.${image.ext}`, bytes, image.type);
}

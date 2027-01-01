import "server-only";
import { getCartLines, type CartLine } from "@pogocart/core";
import { cookies } from "next/headers";
import { cache } from "react";
import { z } from "zod";
import { getDb } from "./db";

const COOKIE = "pogocart_cart";

export async function getCartId(): Promise<string | null> {
  return z.uuid().safeParse((await cookies()).get(COOKIE)?.value).data ?? null;
}

export async function setCartId(id: string): Promise<void> {
  (await cookies()).set(COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.STORE_URL?.startsWith("https://") ?? false, path: "/", maxAge: 60 * 60 * 24 * 60 });
}

export const getCart = cache(async (): Promise<CartLine[]> => {
  const id = await getCartId();
  return id ? getCartLines(await getDb(), id) : [];
});

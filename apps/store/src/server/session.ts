import "server-only";
import { can, isStaff, resolveAuthProvider, schema, type Permission, type Role } from "@pogocart/core";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { config } from "@/store-config";
import { getAuth } from "./auth";
import { getDb } from "./db";

export interface CurrentUser {
  id: string;
  name: string;
  /** null for accounts created with only a phone number. */
  email: string | null;
  role: Role;
}

export const authProvider = resolveAuthProvider(config);

type Row = typeof schema.user.$inferSelect;
const toUser = (row: Row): CurrentUser => ({ id: row.id, name: row.name, email: row.email.endsWith(".invalid") ? null : row.email, role: row.role });

async function findClerkUser(): Promise<Row | undefined> {
  const { auth, currentUser } = await import("@clerk/nextjs/server");
  const { userId } = await auth();
  if (!userId) return undefined;
  const db = await getDb();
  const [known] = await db.select().from(schema.user).where(eq(schema.user.id, userId));
  if (known) return known;

  const profile = await currentUser();
  if (!profile) return undefined;
  const primary = profile.primaryEmailAddress;
  const verified = primary?.verification?.status === "verified";
  if (primary && verified) {
    // Someone who had an account here before the store switched to Clerk keeps their orders and role.
    const [previous] = await db.select().from(schema.user).where(eq(schema.user.email, primary.emailAddress.toLowerCase()));
    if (previous) return previous;
  }
  const values = {
    id: userId,
    name: profile.fullName || profile.primaryPhoneNumber?.phoneNumber || "Customer",
    email: primary && verified ? primary.emailAddress.toLowerCase() : `${userId.toLowerCase()}@clerk.invalid`,
    emailVerified: verified,
    image: profile.imageUrl,
  };
  await db.insert(schema.user).values(values).onConflictDoNothing();
  return (await db.select().from(schema.user).where(eq(schema.user.id, userId)))[0];
}

/** The signed-in person. The role is read from the database every time, so removing access works immediately. */
export const getUser = cache(async (): Promise<CurrentUser | null> => {
  if (authProvider === "clerk") {
    const row = await findClerkUser();
    return row ? toUser(row) : null;
  }
  const session = await (await getAuth()).api.getSession({ headers: await headers() });
  if (!session) return null;
  const [row] = await (await getDb()).select().from(schema.user).where(eq(schema.user.id, session.user.id));
  return row ? toUser(row) : null;
});

/** Guards admin pages. People without access get a 404, so the page does not reveal itself. */
export async function requirePage(permission: Permission): Promise<CurrentUser> {
  const user = await getUser();
  if (!user) redirect("/login?next=/admin");
  if (!isStaff(user.role) || !can(user.role, permission)) notFound();
  return user;
}

/** Guards server actions and API routes. */
export async function requirePermission(permission: Permission): Promise<CurrentUser> {
  const user = await getUser();
  if (!user || !can(user.role, permission)) throw new Error("You don't have permission to do that");
  return user;
}

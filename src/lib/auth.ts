import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { User } from "@/db/schema";

const COOKIE = "hs_session";
export const VISITOR = "hs_visitor";
const DAYS = 30;

export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
export const safeNext = (n: unknown) => (typeof n === "string" && /^\/(?![/\\])/.test(n) ? n : "/account");

export async function createSession(userId: string) {
  const jar = await cookies();
  const token = newToken();
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.insert(schema.sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  jar.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: expiresAt });
  // Connect what they looked at before signing in to their account.
  const visitor = jar.get(VISITOR)?.value;
  if (visitor) await db.update(schema.events).set({ userId }).where(and(eq(schema.events.visitorId, visitor), isNull(schema.events.userId)));
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, hashToken(token)));
  jar.delete(COOKIE);
  jar.delete(VISITOR); // the next person on a shared computer starts fresh
}

export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db.select({ user: schema.users }).from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.tokenHash, hashToken(token)), gt(schema.sessions.expiresAt, new Date())));
  return row && !row.user.disabled ? row.user : null;
});

export async function requireUser(next: string) {
  const u = await getUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

/** Agents and admins only. Everyone else is sent away. */
export async function requireStaff(adminOnly = false) {
  const u = await requireUser("/crm");
  if (u.role !== "ADMIN" && (adminOnly || u.role !== "AGENT")) redirect("/");
  return u;
}

export async function clientIp() {
  const h = await headers();
  return (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();
}

export async function tooMany(key: string, max: number, minutes = 15) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.attempts)
    .where(and(eq(schema.attempts.key, key), gt(schema.attempts.createdAt, new Date(Date.now() - minutes * 6e4))));
  return r.n >= max;
}
export const countAttempt = (key: string) => db.insert(schema.attempts).values({ key });

"use server";
import { redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { clientIp, countAttempt, createSession, destroySession, hashPassword, hashToken, newToken, safeNext, tooMany, verifyPassword } from "@/lib/auth";
import { ensureLead } from "@/lib/leads";
import { esc, sendEmail } from "@/lib/email";
import { site } from "@/lib/site";
import { track } from "@/lib/track";

export type FormState = { error?: string; ok?: string } | undefined;

const password = z.string().min(8, "Use at least 8 characters").max(200).regex(/[A-Za-z]/, "Include a letter").regex(/[0-9]/, "Include a number");
const registerSchema = z.object({
  firstName: z.string().trim().min(1, "Enter your first name").max(60),
  lastName: z.string().trim().min(1, "Enter your last name").max(60),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  phone: z.string().trim().max(25).optional(),
  password,
  marketing: z.string().optional(),
});

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const p = registerSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const key = `register:${await clientIp()}`;
  if (await tooMany(key, 10, 60)) return { error: "Too many attempts. Try again in an hour." };
  await countAttempt(key);
  const { password: pw, marketing, phone, ...rest } = p.data;
  const [user] = await db.insert(schema.users).values({ ...rest, phone: phone || null, marketingOptIn: !!marketing, passwordHash: await hashPassword(pw) })
    .onConflictDoNothing().returning();
  if (!user) return { error: "That email already has an account. Sign in instead." };
  await ensureLead({ email: user.email, name: `${user.firstName} ${user.lastName}`, phone: user.phone, userId: user.id, source: "SIGNUP" });
  await track("SIGNUP");
  await createSession(user.id);
  redirect(safeNext(fd.get("next")));
}

const DUMMY = "$2b$12$4W8kUjvntOMKJeJvhw2zAemSyRwYc.KUmB5RR62gAhRFPznJbTGXa"; // same work whether or not the email exists
export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") || "").trim().toLowerCase(), pw = String(fd.get("password") || "");
  if (!email || !pw) return { error: "Enter your email and password" };
  const byEmail = `login:${email}`, byIp = `login-ip:${await clientIp()}`;
  if ((await tooMany(byEmail, 6)) || (await tooMany(byIp, 25))) return { error: "Too many tries. Wait 15 minutes or reset your password." };
  const user = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
  const ok = await verifyPassword(pw, user?.passwordHash ?? DUMMY);
  if (!user || !ok || user.disabled) {
    await countAttempt(byEmail);
    await countAttempt(byIp);
    return { error: "That email and password don't match" };
  }
  await createSession(user.id);
  redirect(safeNext(fd.get("next")));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function forgotPassword(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (!email) return { error: "Enter your email" };
  const done = { ok: "If that email has an account, a reset link is on its way." };
  const key = `reset:${await clientIp()}`;
  if (await tooMany(key, 5, 60)) return done;
  await countAttempt(key);
  const user = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
  if (user && !user.disabled) {
    const token = newToken();
    await db.insert(schema.passwordResets).values({ userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 36e5) });
    await sendEmail({
      to: user.email, subject: "Reset your password",
      body: `<p>Hi ${esc(user.firstName)},</p><p>Use this link within an hour to choose a new password:</p><p><a href="${site.url}/reset-password?token=${token}">Choose a new password</a></p><p>If you didn't ask for this, ignore this email.</p>`,
    });
  }
  return done;
}

export async function resetPassword(_: FormState, fd: FormData): Promise<FormState> {
  const pw = password.safeParse(fd.get("password"));
  if (!pw.success) return { error: pw.error.issues[0].message };
  // Marking it used and checking it in one step means a link can't be used twice.
  const [row] = await db.update(schema.passwordResets).set({ usedAt: new Date() }).where(and(
    eq(schema.passwordResets.tokenHash, hashToken(String(fd.get("token") || ""))), gt(schema.passwordResets.expiresAt, new Date()), isNull(schema.passwordResets.usedAt),
  )).returning();
  if (!row) return { error: "This link has expired. Ask for a new one." };
  await db.update(schema.users).set({ passwordHash: await hashPassword(pw.data) }).where(eq(schema.users.id, row.userId));
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, row.userId));
  await createSession(row.userId);
  redirect("/account");
}

"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { clientIp, countAttempt, getUser, tooMany } from "@/lib/auth";
import { esc, sendEmail } from "@/lib/email";
import { ensureLead } from "@/lib/leads";
import { site } from "@/lib/site";
import { track } from "@/lib/track";
import type { FormState } from "./auth";

/** Returns the new state, or null when they need to sign in first. */
export async function toggleFavorite(listingId: string): Promise<boolean | null> {
  const user = await getUser();
  if (!user) return null;
  const f = schema.favorites;
  const gone = await db.delete(f).where(and(eq(f.userId, user.id), eq(f.listingId, listingId))).returning({ id: f.id });
  if (!gone.length) await db.insert(f).values({ userId: user.id, listingId }).onConflictDoNothing();
  await track(gone.length ? "UNSAVE" : "SAVE", listingId);
  revalidatePath("/account");
  return !gone.length;
}

export async function saveSearch(name: string, query: string): Promise<"saved" | "signin" | "full"> {
  const user = await getUser();
  if (!user) return "signin";
  const s = schema.savedSearches;
  const mine = await db.select({ query: s.query }).from(s).where(eq(s.userId, user.id));
  if (mine.length >= 30) return "full";
  const clean = new URLSearchParams(query.slice(0, 1000)).toString();
  if (!mine.some((m) => m.query === clean)) {
    await db.insert(s).values({ userId: user.id, name: name.slice(0, 120) || "Saved search", query: clean });
    await track("SAVE_SEARCH", null, Object.fromEntries(new URLSearchParams(clean)));
  }
  revalidatePath("/account");
  return "saved";
}

export async function deleteSearch(fd: FormData) {
  const user = await getUser();
  if (!user) return;
  await db.delete(schema.savedSearches).where(and(eq(schema.savedSearches.id, String(fd.get("id"))), eq(schema.savedSearches.userId, user.id)));
  revalidatePath("/account");
}

const inquiry = z.object({
  listingId: z.string().max(40),
  kind: z.enum(["TOUR", "QUESTION"]),
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  phone: z.string().trim().max(25).optional(),
  message: z.string().trim().max(2000).optional(),
});
export async function sendInquiry(_: FormState, fd: FormData): Promise<FormState> {
  if (fd.get("website")) return { ok: "Thanks, we'll be in touch." }; // hidden box only bots fill in
  const p = inquiry.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const key = `inquiry:${await clientIp()}`;
  if (await tooMany(key, 8, 60)) return { error: "You've sent several requests already. Please try again in an hour." };
  await countAttempt(key);
  const l = await db.query.listings.findFirst({ where: eq(schema.listings.id, p.data.listingId) });
  if (!l) return { error: "This home is no longer listed." };
  const user = await getUser();
  // The visitor sees this label too, so a hidden address stays hidden. Agents can look up the MLS number.
  const label = `${l.showAddress ? `${l.address}${l.unit ? ` #${l.unit}` : ""},` : "Home in"} ${l.city} (MLS# ${l.mlsNumber})`;
  const visitorId = await track("INQUIRY", l.id, { kind: p.data.kind });
  // Agents can test the form without becoming a lead.
  const lead = user && user.role !== "BUYER" ? null
    : await ensureLead({ email: user?.email ?? p.data.email, name: p.data.name, phone: p.data.phone, userId: user?.id, source: "INQUIRY" });
  await db.insert(schema.inquiries).values({
    leadId: lead?.id,
    userId: user?.id, visitorId, listingId: l.id, listingLabel: label, kind: p.data.kind, name: p.data.name, email: p.data.email,
    phone: p.data.phone || null, message: p.data.message || null,
  });
  const agent = lead?.agentId ? await db.query.users.findFirst({ where: eq(schema.users.id, lead.agentId) }) : null;
  for (const to of new Set([agent?.email, process.env.LEADS_EMAIL])) if (to) await sendEmail({
    to, replyTo: p.data.email,
    subject: `${p.data.kind === "TOUR" ? "Tour request" : "Question"}: ${label}`,
    body: `<p><b>${esc(p.data.name)}</b><br>${esc(p.data.email)}<br>${esc(p.data.phone || "No phone given")}</p><p>${esc(p.data.message || "No message").replace(/\n/g, "<br>")}</p><p><a href="${site.url}/homes/${l.slug}">${esc(label)}</a></p>${lead ? `<p><a href="${site.url}/crm/${lead.id}">Open in the CRM</a></p>` : ""}`,
  });
  return { ok: p.data.kind === "TOUR" ? "Request sent. We'll contact you to set a time." : "Question sent. We'll get back to you." };
}

"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";
import { esc, sendEmail } from "@/lib/email";
import { eraseLead, getLead } from "@/lib/leads";
import { site } from "@/lib/site";
import { NOTE_KINDS, STAGES } from "@/lib/stages";
import type { FormState } from "./auth";

const { leads, leadNotes, users } = schema;
const keys = <T extends object>(o: T) => Object.keys(o) as [string, ...string[]];

async function mine(id: unknown) {
  const me = await requireStaff();
  const lead = await getLead(String(id), me);
  if (!lead) redirect("/crm");
  return { me, lead };
}
const refresh = (id: string) => { revalidatePath("/crm"); revalidatePath(`/crm/${id}`); };

const updateSchema = z.object({
  stage: z.enum(keys(STAGES)),
  followUpOn: z.union([z.literal(""), z.iso.date("Enter a valid date")]),
  phone: z.string().trim().max(25),
  agentId: z.string().max(60).optional(),
});
export async function updateLead(_: FormState, fd: FormData): Promise<FormState> {
  const { me, lead } = await mine(fd.get("id"));
  const p = updateSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const changes: string[] = [];
  if (p.data.stage !== lead.stage) changes.push(`Stage changed to ${STAGES[p.data.stage as keyof typeof STAGES]}`);
  let agentId = lead.agentId;
  let agent: typeof users.$inferSelect | undefined;
  if (me.role === "ADMIN" && p.data.agentId !== undefined && (p.data.agentId || null) !== lead.agentId) { // only admins hand out leads
    agentId = p.data.agentId || null;
    if (agentId) {
      agent = await db.query.users.findFirst({ where: and(eq(users.id, agentId), inArray(users.role, ["AGENT", "ADMIN"])) });
      if (!agent) return { error: "That agent is no longer on the team." };
    }
    changes.push(agent ? `Assigned to ${agent.firstName} ${agent.lastName}` : "Agent removed");
  }
  await db.update(leads).set({ stage: p.data.stage, followUpOn: p.data.followUpOn || null, phone: p.data.phone || null, agentId }).where(eq(leads.id, lead.id));
  if (changes.length) await db.insert(leadNotes).values({ leadId: lead.id, authorId: me.id, kind: "CHANGE", body: changes.join(". ") });
  if (agent && agent.id !== me.id) await sendEmail({
    to: agent.email, subject: `New lead for you: ${lead.name}`,
    body: `<p>Hi ${esc(agent.firstName)},</p><p>${esc(me.firstName)} assigned <b>${esc(lead.name)}</b> to you.</p><p><a href="${site.url}/crm/${lead.id}">See what they're looking for</a></p>`,
  });
  refresh(lead.id);
  return { ok: "Saved" };
}

export async function addNote(_: FormState, fd: FormData): Promise<FormState> {
  const { me, lead } = await mine(fd.get("id"));
  const p = z.object({ kind: z.enum(keys(NOTE_KINDS)), body: z.string().trim().min(1, "Write a note first").max(4000) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  await db.insert(leadNotes).values({ leadId: lead.id, authorId: me.id, ...p.data });
  // The first call, text or email moves a new lead along.
  if (p.data.kind !== "NOTE" && lead.stage === "NEW") await db.update(leads).set({ stage: "CONTACTED" }).where(eq(leads.id, lead.id));
  refresh(lead.id);
  return { ok: "Added" };
}

export async function addLead(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const p = z.object({
    name: z.string().trim().min(2, "Enter a name").max(120), email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")), phone: z.string().trim().max(25).optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const [lead] = await db.insert(leads).values({ ...p.data, phone: p.data.phone || null, source: "MANUAL", agentId: me.role === "AGENT" ? me.id : null }).onConflictDoNothing().returning();
  if (!lead) return { error: me.role === "ADMIN" ? "Someone with that email is already a lead." : "That person is already a lead. Ask an admin to assign them to you." };
  revalidatePath("/crm");
  redirect(`/crm/${lead.id}`);
}

export async function removeLead(_: FormState, fd: FormData): Promise<FormState> {
  await requireStaff(true);
  const { lead } = await mine(fd.get("id"));
  if (String(fd.get("confirm") || "").trim().toLowerCase() !== lead.email) return { error: "Type their email exactly to confirm." };
  await eraseLead(lead);
  revalidatePath("/crm");
  redirect("/crm");
}

export async function setRole(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff(true);
  const email = String(fd.get("email") || "").trim().toLowerCase(), role = z.enum(["BUYER", "AGENT", "ADMIN"]).safeParse(fd.get("role"));
  if (!role.success) return { error: "Choose a role" };
  if (email === me.email) return { error: "You can't change your own role." };
  const [u] = await db.update(users).set({ role: role.data }).where(eq(users.email, email)).returning();
  if (!u) return { error: "No account uses that email. Ask them to create one on the site first." };
  // Their leads go back to the unassigned list so nobody is forgotten.
  if (role.data === "BUYER") await db.update(leads).set({ agentId: null }).where(eq(leads.agentId, u.id));
  revalidatePath("/crm", "layout");
  return { ok: role.data === "BUYER" ? `${u.firstName} no longer has access.` : `${u.firstName} ${u.lastName} is now an ${role.data === "ADMIN" ? "admin" : "agent"}.` };
}

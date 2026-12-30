import "server-only";
import { and, asc, desc, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Lead, User } from "@/db/schema";
import { HOT, STAGES, today, type Stage } from "./stages";

/** Finds this person's lead or makes one. Never overwrites what an agent has already recorded. */
export async function ensureLead(p: { email: string; name: string; phone?: string | null; userId?: string | null; source: "SIGNUP" | "INQUIRY" }): Promise<Lead> {
  const L = schema.leads;
  if (p.userId) {
    const mine = await db.query.leads.findFirst({ where: eq(L.userId, p.userId) });
    if (mine) return mine;
  }
  const [lead] = await db.insert(L).values({ email: p.email.toLowerCase(), name: p.name, phone: p.phone || null, userId: p.userId || null, source: p.source })
    .onConflictDoUpdate({ target: L.email, set: {
      userId: sql`coalesce(${L.userId}, excluded.user_id)`,
      phone: sql`coalesce(${L.phone}, excluded.phone)`,
    } }).returning();
  return lead;
}

/** Admins see every lead. Agents see the ones assigned to them. */
export const visible = (u: User): SQL | undefined => (u.role === "ADMIN" ? undefined : eq(schema.leads.agentId, u.id));

export async function getLead(id: string, u: User) {
  return db.query.leads.findFirst({ where: and(eq(schema.leads.id, id), visible(u)) });
}

/**
 * Lead score, 0 to 100, from what people do on the site. Nothing about who they are or which
 * neighborhoods they like goes into it, to stay clear of fair housing problems.
 * Everything except repeat visits loses half its weight every 14 days, so quiet leads cool down.
 */
export const PARTS = {
  requests: { max: 35, label: "Tour requests and questions" },
  saves: { max: 20, label: "Homes saved" },
  views: { max: 15, label: "Homes viewed" },
  repeat: { max: 10, label: "Came back to the same home 3 or more times" },
  alerts: { max: 10, label: "Searches saved" },
  time: { max: 5, label: "Time spent looking" },
  searches: { max: 5, label: "Searches" },
} as const;
export type Part = keyof typeof PARTS;

const fade = (t: string) => sql.raw(`power(0.5, extract(epoch from now() - ${t}) / 1209600)`);
const scores = sql`
  ev as (
    select l.id lead_id, e.type, e.listing_id, e.data, e.created_at from leads l join events e on e.user_id = l.user_id where e.created_at > now() - interval '90 days'
    union all
    -- People who asked a question without an account: what the same browser did.
    select q.lead_id, e.type, e.listing_id, e.data, e.created_at
    from (select distinct lead_id, visitor_id from inquiries where lead_id is not null and visitor_id is not null and user_id is null) q
    join events e on e.visitor_id = q.visitor_id and e.user_id is null where e.created_at > now() - interval '90 days'
  ),
  a as (
    select lead_id, max(created_at) last_at,
      least(20, coalesce(sum(6 * ${fade("created_at")}) filter (where type = 'SAVE'), 0)) saves,
      least(15, coalesce(sum(1.5 * ${fade("created_at")}) filter (where type = 'VIEW'), 0)) views,
      least(10, coalesce(sum(8 * ${fade("created_at")}) filter (where type = 'SAVE_SEARCH'), 0)) alerts,
      least(5, coalesce(sum((data->>'seconds')::float / 60 * ${fade("created_at")}) filter (where type = 'TIME'), 0)) as time,
      least(5, coalesce(sum(0.5 * ${fade("created_at")}) filter (where type = 'SEARCH'), 0)) searches
    from ev group by lead_id
  ),
  r as (
    select lead_id, least(10, 5 * count(*)) as repeat from (
      select lead_id from ev where type = 'VIEW' and created_at > now() - interval '14 days' group by lead_id, listing_id having count(*) >= 3
    ) x group by lead_id
  ),
  i as (
    select lead_id, max(created_at) last_at, least(35, sum(case when kind = 'TOUR' then 45 else 28 end * ${fade("created_at")})) requests
    from inquiries where lead_id is not null group by lead_id
  ),
  s as (
    select l.id, greatest(a.last_at, i.last_at) last_at,
      coalesce(i.requests, 0)::float requests, coalesce(a.saves, 0)::float saves, coalesce(a.views, 0)::float views, coalesce(r.repeat, 0)::float as repeat,
      coalesce(a.alerts, 0)::float alerts, coalesce(a.time, 0)::float as time, coalesce(a.searches, 0)::float searches,
      round(coalesce(i.requests, 0) + coalesce(a.saves, 0) + coalesce(a.views, 0) + coalesce(r.repeat, 0) + coalesce(a.alerts, 0) + coalesce(a.time, 0) + coalesce(a.searches, 0))::int score
    from leads l left join a on a.lead_id = l.id left join r on r.lead_id = l.id left join i on i.lead_id = l.id
  )`;

export type LeadRow = {
  id: string; name: string; email: string; phone: string | null; stage: Stage; source: string; follow_up_on: string | null; agent: string | null;
  last_at: string | null; created_at: string; score: number;
} & Record<Part, number>;

export const VIEWS = ["all", "hot", "new", "due", "unassigned"] as const;
export type View = (typeof VIEWS)[number];
const LIMIT = 200;

export async function listLeads(u: User, f: { view: View; q?: string; stage?: string; agent?: string }) {
  // People given an agent or admin role stop being leads.
  const mine = sql`(lu.role is null or lu.role = 'BUYER') and ${u.role === "ADMIN" ? sql`true` : sql`l.agent_id = ${u.id}`}`;
  const open = sql`l.stage not in ('CLOSED', 'NOT_NOW')`;
  const views: Record<View, SQL> = {
    all: sql`true`, hot: sql`s.score >= ${HOT} and ${open}`, new: sql`l.stage = 'NEW'`,
    due: sql`l.follow_up_on <= ${today()}::date and ${open}`, unassigned: sql`l.agent_id is null and ${open}`,
  };
  const q = f.q?.trim() ? `%${f.q.trim().replace(/[\\%_]/g, "\\$&")}%` : null;
  const where = sql`${mine} and ${views[f.view]}
    ${q ? sql`and (l.name ilike ${q} or l.email ilike ${q} or l.phone ilike ${q})` : sql``}
    ${f.stage && f.stage in STAGES ? sql`and l.stage = ${f.stage}` : sql``}
    ${f.agent ? sql`and l.agent_id = ${f.agent}` : sql``}`;
  const from = sql`from leads l join s on s.id = l.id left join users ag on ag.id = l.agent_id left join users lu on lu.id = l.user_id`;
  const [rows, counts] = await Promise.all([
    db.execute<LeadRow>(sql`with ${scores} select l.name, l.email, l.phone, l.stage, l.source, l.follow_up_on::text, l.created_at, ag.first_name || ' ' || ag.last_name agent, s.*
      ${from} where ${where} order by ${f.view === "due" ? sql`l.follow_up_on,` : sql``} s.score desc, s.last_at desc nulls last, l.created_at desc limit ${LIMIT}`),
    db.execute<Record<View | "shown", number>>(sql`with ${scores} select count(*) filter (where ${where})::int shown,
      ${sql.join(VIEWS.map((v) => sql`count(*) filter (where ${views[v]})::int as ${sql.identifier(v)}`), sql`, `)} ${from} where ${mine}`),
  ]);
  return { rows: rows.rows, counts: counts.rows[0], limit: LIMIT };
}

export async function leadScore(id: string) {
  const r = await db.execute<{ score: number; last_at: string | null } & Record<Part, number>>(sql`with ${scores} select * from s where id = ${id}`);
  return r.rows[0];
}

const { events: E, inquiries: Q, listings: L, favorites: F, leadNotes: N } = schema;
/** This person's own activity: from their account, or from the browser they wrote in with. */
async function activityOf(lead: Lead) {
  const v = await db.selectDistinct({ id: Q.visitorId }).from(Q).where(and(eq(Q.leadId, lead.id), isNull(Q.userId)));
  const ids = v.map((x) => x.id).filter((x): x is string => !!x);
  const c = [lead.userId ? eq(E.userId, lead.userId) : undefined, ids.length ? and(isNull(E.userId), inArray(E.visitorId, ids)) : undefined].filter(Boolean);
  return c.length ? or(...c)! : null;
}

export async function leadDetail(lead: Lead) {
  const own = await activityOf(lead);
  const where = own ?? sql`false`;
  const label = sql<string | null>`case when ${L.id} is null then null when ${L.showAddress} then ${L.address} || coalesce(' #' || ${L.unit}, '') || ', ' || ${L.city} else 'Home in ' || ${L.city} end`;
  const [events, inquiries, notes, top, saved, wants, account] = await Promise.all([
    db.select({ id: E.id, type: E.type, data: E.data, at: E.createdAt, slug: L.slug, label }).from(E).leftJoin(L, eq(L.id, E.listingId))
      .where(and(where, sql`${E.type} not in ('TIME', 'INQUIRY')`)).orderBy(desc(E.createdAt)).limit(80),
    db.select().from(Q).where(eq(Q.leadId, lead.id)).orderBy(desc(Q.createdAt)),
    db.select({ id: N.id, kind: N.kind, body: N.body, at: N.createdAt, author: sql<string | null>`${schema.users.firstName} || ' ' || ${schema.users.lastName}` })
      .from(N).leftJoin(schema.users, eq(schema.users.id, N.authorId)).where(eq(N.leadId, lead.id)).orderBy(desc(N.createdAt)),
    db.select({ slug: L.slug, label, price: L.price, status: L.status, mode: L.mode, views: sql<number>`count(*) filter (where ${E.type} = 'VIEW')::int`, seconds: sql<number>`coalesce(sum((${E.data}->>'seconds')::int) filter (where ${E.type} = 'TIME'), 0)::int` })
      .from(E).innerJoin(L, eq(L.id, E.listingId)).where(and(where, inArray(E.type, ["VIEW", "TIME"]))).groupBy(L.id).orderBy(sql`6 desc`, sql`7 desc`).limit(6),
    lead.userId ? db.select({ slug: L.slug, label, price: L.price, status: L.status, mode: L.mode }).from(F).innerJoin(L, eq(L.id, F.listingId)).where(eq(F.userId, lead.userId)).orderBy(desc(F.createdAt)).limit(12) : [],
    db.select({
      mode: L.mode, n: sql<number>`count(distinct ${L.id})::int`, low: sql<number>`percentile_cont(0.15) within group (order by ${L.price})::int`, high: sql<number>`percentile_cont(0.85) within group (order by ${L.price})::int`,
      beds: sql<number | null>`percentile_cont(0.5) within group (order by ${L.beds})::int`, type: sql<string>`mode() within group (order by ${L.type})`,
    }).from(E).innerJoin(L, eq(L.id, E.listingId)).where(and(where, inArray(E.type, ["VIEW", "SAVE"]))).groupBy(L.mode).orderBy(sql`2 desc`).limit(1),
    lead.userId ? db.query.users.findFirst({ where: eq(schema.users.id, lead.userId), columns: { marketingOptIn: true, createdAt: true } }) : null,
  ]);
  return { events, inquiries, notes, top, saved, wants: wants[0], account };
}

export const staff = () => db.select({ id: schema.users.id, name: sql<string>`${schema.users.firstName} || ' ' || ${schema.users.lastName}`, email: schema.users.email, role: schema.users.role })
  .from(schema.users).where(and(inArray(schema.users.role, ["AGENT", "ADMIN"]), eq(schema.users.disabled, false))).orderBy(asc(schema.users.firstName));

/** Privacy request: removes the person, their account and everything recorded about them. */
export async function eraseLead(lead: Lead) {
  const own = await activityOf(lead);
  await db.transaction(async (tx) => {
    if (own) await tx.delete(E).where(own);
    await tx.delete(schema.leads).where(eq(schema.leads.id, lead.id)); // notes and requests go with it
    if (lead.userId) await tx.delete(schema.users).where(and(eq(schema.users.id, lead.userId), eq(schema.users.role, "BUYER")));
  });
}

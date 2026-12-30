import { cache } from "react";
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { Listing } from "@/db/schema";
import { getUser } from "./auth";
import { isLive } from "./mls";
import { TYPES } from "./format";

const L = schema.listings;

/**
 * Real MLS homes stay private until LISTINGS_LIVE=1: only signed-in agents and admins see them, visitors see the samples.
 * OneKey has to approve the site, and the brokerage's name has to be on it, before the public may see its listings.
 */
async function showReal() {
  if (isLive()) return true;
  const u = await getUser();
  if (!u || u.role === "BUYER") return false;
  const [r] = await db.select({ id: L.id }).from(L).where(eq(L.isSample, false)).limit(1);
  return !!r;
}
const scope = async () => eq(L.isSample, !(await showReal()));

const int = z.coerce.number().int().min(0).max(1e9).optional().catch(undefined);
const paramsSchema = z.object({
  mode: z.enum(["sale", "rent", "sold"]).catch("sale"),
  q: z.string().trim().max(120).optional().catch(undefined),
  min: int, max: int, beds: int, sqft: int, fee: int, days: int,
  baths: z.coerce.number().min(0).max(20).optional().catch(undefined),
  type: z.string().max(200).optional().catch(undefined),
  keyword: z.string().trim().max(60).optional().catch(undefined),
  pending: z.literal("1").optional().catch(undefined),
  sort: z.enum(["new", "low", "high", "sqft"]).catch("new"),
  bbox: z.string().regex(/^-?[\d.]+(,-?[\d.]+){3}$/).optional().catch(undefined),
});
export type SearchParams = z.infer<typeof paramsSchema>;
export const parseParams = (raw: Record<string, unknown>) =>
  paramsSchema.parse(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v === "" ? undefined : Array.isArray(v) ? v[0] : v])));

/**
 * The IDX rules: a search has to return at least 500 homes (or half the matches, if fewer)
 * and never more than 2,500.
 */
export const RESULT_LIMIT = 500;

const like = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;

function place(q: string): SQL[] {
  return q.split(",").map((s) => s.trim()).filter((s) => s && !/^(ny|new york state)$/i.test(s)).map((part) => {
    const s = part.replace(/\s+ny$/i, "");
    if (/^\d{5}$/.test(s)) return eq(L.zip, s);
    return or(
      ilike(L.neighborhood, like(s)), ilike(L.city, like(s)), ilike(L.borough, like(s)), ilike(L.mlsNumber, s.replace(/[\\%_]/g, "\\$&")),
      // A hidden address must not be findable either.
      and(eq(L.showAddress, true), ilike(L.address, like(s))),
    )!;
  });
}

function where(p: SearchParams, visible: SQL): SQL {
  const c: (SQL | undefined)[] = [visible];
  if (p.mode === "sold") c.push(eq(L.status, "SOLD"), eq(L.mode, "sale"));
  else c.push(eq(L.mode, p.mode), inArray(L.status, p.pending ? ["ACTIVE", "COMING_SOON", "PENDING"] : ["ACTIVE", "COMING_SOON"]));
  const price = sql<number>`coalesce(${L.soldPrice}, ${L.price})`; // what it sold for, or the asking price
  if (p.q) c.push(...place(p.q));
  if (p.min) c.push(gte(price, p.min));
  if (p.max) c.push(lte(price, p.max));
  if (p.beds) c.push(gte(L.beds, p.beds));
  if (p.baths) c.push(gte(L.baths, p.baths));
  if (p.sqft) c.push(gte(L.sqft, p.sqft));
  if (p.fee) c.push(or(sql`${L.monthlyFee} is null`, lte(L.monthlyFee, p.fee)));
  if (p.days) c.push(gte(p.mode === "sold" ? L.soldAt : L.listedAt, new Date(Date.now() - p.days * 864e5)));
  const types = (p.type || "").split(",").filter((t) => (TYPES as readonly string[]).includes(t));
  if (types.length) c.push(inArray(L.type, types));
  if (p.keyword) c.push(or(ilike(L.description, like(p.keyword)), sql`${L.features}::text ilike ${like(p.keyword)}`));
  if (p.bbox) {
    const [s, w, n, e] = p.bbox.split(",").map(Number);
    c.push(gte(L.lat, s), lte(L.lat, n), gte(L.lng, w), lte(L.lng, e));
  }
  return and(...c)!;
}

const firstPhoto = sql<string | null>`(select coalesce(p.thumb, p.url) from photos p where p.listing_id = listings.id order by p.sort_order limit 1)`;
const card = {
  id: L.id, mlsNumber: L.mlsNumber, slug: L.slug, status: L.status, mode: L.mode, price: L.price, soldPrice: L.soldPrice,
  // Everything below comes back blank when the seller asked to hide the address.
  address: sql<string>`case when ${L.showAddress} then ${L.address} else 'Address withheld' end`,
  unit: sql<string | null>`case when ${L.showAddress} then ${L.unit} end`,
  lat: sql<number | null>`case when ${L.showAddress} then ${L.lat} end`,
  lng: sql<number | null>`case when ${L.showAddress} then ${L.lng} end`,
  city: L.city, neighborhood: L.neighborhood, zip: L.zip, beds: L.beds, baths: L.baths, sqft: L.sqft,
  officeName: L.officeName, listedAt: L.listedAt, photo: firstPhoto,
};
export type Card = {
  id: string; mlsNumber: string; slug: string; status: string; mode: string; price: number; soldPrice: number | null;
  address: string; unit: string | null; lat: number | null; lng: number | null; city: string; neighborhood: string | null; zip: string | null;
  beds: number | null; baths: number | null; sqft: number | null; officeName: string; listedAt: Date | string; photo: string | null;
};

export async function searchListings(p: SearchParams): Promise<{ total: number; items: Card[] }> {
  const w = where(p, await scope());
  const newest = p.mode === "sold" ? L.soldAt : L.listedAt;
  const order = p.sort === "low" ? sql`coalesce(${L.soldPrice}, ${L.price})` : p.sort === "high" ? sql`coalesce(${L.soldPrice}, ${L.price}) desc` : p.sort === "sqft" ? sql`${L.sqft} desc nulls last` : desc(newest);
  const [items, [{ n }]] = await Promise.all([
    db.select(card).from(L).where(w).orderBy(order, asc(L.id)).limit(RESULT_LIMIT),
    db.select({ n: sql<number>`count(*)::int` }).from(L).where(w),
  ]);
  return { total: n, items };
}

export async function cardsByIds(ids: string[]): Promise<Card[]> {
  if (!ids.length) return [];
  const rows: Card[] = await db.select(card).from(L).where(and(await scope(), inArray(L.id, ids)));
  return ids.map((i) => rows.find((r) => r.id === i)).filter((r): r is Card => !!r);
}

export async function newestCards(limit: number): Promise<Card[]> {
  return db.select(card).from(L).where(and(await scope(), eq(L.mode, "sale"), eq(L.status, "ACTIVE"))).orderBy(desc(L.listedAt)).limit(limit);
}

export async function neighborhoods(limit: number) {
  return db.select({
    name: sql<string>`coalesce(${L.neighborhood}, ${L.city})`, borough: L.borough, count: sql<number>`count(*)::int`,
    median: sql<number>`percentile_cont(0.5) within group (order by ${L.price})::int`,
  }).from(L).where(and(await scope(), eq(L.mode, "sale"), eq(L.status, "ACTIVE"))).groupBy(sql`1`, L.borough).orderBy(sql`3 desc`, sql`1`).limit(limit);
}

export async function suggest(q: string) {
  const s = like(q);
  const live = and(await scope(), inArray(L.status, ["ACTIVE", "COMING_SOON", "PENDING"]));
  const places = db.select({ label: sql<string>`coalesce(${L.neighborhood}, ${L.city})`, sub: L.borough }).from(L)
    .where(and(live, or(ilike(L.neighborhood, s), ilike(L.city, s)))).groupBy(sql`1`, L.borough).orderBy(sql`count(*) desc`).limit(5);
  const boroughs = db.selectDistinct({ label: L.borough }).from(L).where(and(live, ilike(L.borough, s))).limit(3);
  const zips = /^\d{2,5}$/.test(q) ? db.selectDistinct({ label: L.zip }).from(L).where(and(live, ilike(L.zip, `${q}%`))).limit(4) : Promise.resolve([]);
  const homes = db.select({ label: L.address, unit: L.unit, sub: L.city, slug: L.slug }).from(L)
    .where(and(live, eq(L.showAddress, true), or(ilike(L.address, s), ilike(L.mlsNumber, s)))).limit(4);
  const [b, p, z, h] = await Promise.all([boroughs, places, zips, homes]);
  return [
    ...b.filter((x) => x.label).map((x) => ({ kind: "Area", label: x.label!, sub: "" })),
    ...p.filter((x) => !b.some((y) => y.label === x.label)).map((x) => ({ kind: "Area", label: x.label, sub: x.sub || "" })),
    ...z.map((x) => ({ kind: "ZIP", label: x.label!, sub: "" })),
    ...h.map((x) => ({ kind: "Home", label: [x.label, x.unit].filter(Boolean).join(" #"), sub: x.sub, slug: x.slug })),
  ];
}

export async function getListing(slug: string) {
  const id = slug.split("-").pop() || "";
  const l = await db.query.listings.findFirst({ where: and(await scope(), eq(L.id, id)), with: { photos: { orderBy: (p, { asc }) => asc(p.sortOrder) } } });
  if (!l) return null;
  // Strip what the seller asked to hide before it can reach a page.
  return l.showAddress ? l : { ...l, address: "Address withheld", unit: null, lat: null, lng: null };
}

export async function similar(l: Pick<Listing, "id" | "mode" | "price" | "borough" | "type">): Promise<Card[]> {
  return db.select(card).from(L).where(and(
    await scope(), eq(L.mode, l.mode), eq(L.status, "ACTIVE"), sql`${L.id} <> ${l.id}`, l.borough ? eq(L.borough, l.borough) : undefined,
    gte(L.price, Math.round(l.price * 0.7)), lte(L.price, Math.round(l.price * 1.3)),
  )).orderBy(sql`(${L.type} = ${l.type}) desc`, sql`abs(${L.price} - ${l.price})`).limit(4);
}

/** Which homes this person sees, and when the MLS data was last fully up to date. */
export const dataStatus = cache(async () => {
  const [state, real] = await Promise.all([db.query.syncState.findFirst({ where: eq(schema.syncState.id, "mls") }), showReal()]);
  return { asOf: state?.caughtUpAt ?? null, sample: !real, preview: real && !isLive() };
});

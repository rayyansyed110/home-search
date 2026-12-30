/**
 * OneKey MLS listings through Realtyna's MLS Router API (https://realtyna.atlassian.net/wiki/spaces/RA).
 *
 * First run: every current home in our area, plus recent sales. Later runs: whatever changed since the last one, oldest
 * first, then a check for homes that disappeared from the feed. A run can stop at any point and the next one carries on.
 * Limits on Dan's Pro plan: 10 requests a second, 1 million a month. A normal day here is a few thousand.
 */
import { and, eq, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { NewListing } from "@/db/schema";
import { slugify } from "./format";
import { deleteSamples } from "./samples";
import { AREAS, mailCity, placeFor } from "./zips";

const API = process.env.REALTYNA_API || "https://api.realtyfeed.com";
const PAGE = 200; // the most the API gives at once
const LOCK_MINUTES = 10;
const PHOTOS = 25, SOLD_PHOTOS = 5, SOLD_DAYS = 365;
const { listings, photos, syncState } = schema;

type Media = { MediaURL?: string; Thumbnail?: string; Order?: number; LongDescription?: string; Permission?: unknown };
export type Reso = Record<string, unknown> & { ListingKey: string; RFModificationTimestamp: string; Media?: Media[] };

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
const real = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const int = (v: unknown) => { const n = real(v); return n == null || Math.abs(n) > 2e9 ? null : Math.round(n); };
/** Plain dates get a midday time, so they don't show as the day before in New York. */
const when = (v: unknown) => { const s = str(v); if (!s) return null; const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T16:00:00Z` : s); return isNaN(+d) ? null : d; };
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === "string" ? v.split(",") : []).map((s) => s.trim()).filter(Boolean);
export const publicId = (v: unknown) => String(v ?? "").replace(/^KEY/, "").replace(/[^A-Za-z0-9]/g, "");

const STATUS: Record<string, string> = { Active: "ACTIVE", "Coming Soon": "COMING_SOON", "Active Under Contract": "PENDING", Pending: "PENDING", Closed: "SOLD" };
const CURRENT = Object.keys(STATUS).filter((s) => s !== "Closed");
const PER_MONTH: Record<string, number> = { monthly: 1, annually: 1 / 12, quarterly: 1 / 3, "semi-annually": 1 / 6, semiannually: 1 / 6 };

function homeType(kind: string, sub: string) {
  const s = sub.toLowerCase();
  if (/cooperative|co-?op/.test(s)) return "Co-op";
  if (/condo/.test(s)) return "Condo";
  if (/town|row/.test(s)) return "Townhouse";
  if (/duplex|triplex|quadruplex|multi|two family|three family/.test(s) || /income/i.test(kind)) return "Multi-family";
  if (/land|lot/.test(s) || /^land$/i.test(kind)) return "Land";
  if (/apartment/.test(s)) return "Apartment";
  if (/single family|detached|house/.test(s)) return "House";
  return "Other";
}

/** Turns an MLS record into a row, or null when this site must not (or does not want to) show it. */
export function toListing(r: Reso, now = new Date()): NewListing | null {
  const kind = str(r.PropertyType) || "", status = STATUS[str(r.StandardStatus) || ""], area = AREAS[str(r.CountyOrParish) || ""];
  if (!status || !area || !/^(residential|land)/i.test(kind)) return null;
  // Not licensed for public display, or the seller said no.
  if (!list(r.FeedTypes).includes("IDX") || r.InternetEntireListingDisplayYN === false) return null;
  const id = publicId(r.ListingKey), mlsNumber = str(r.ListingId), price = int(r.ListPrice) || int(r.ClosePrice), office = str(r.ListOfficeName);
  // No brokerage name means we could not credit it, which the rules require.
  if (!id || !mlsNumber || !price || !office) return null;
  const mode = /lease/i.test(kind) ? "rent" : "sale", soldAt = when(r.CloseDate);
  if (status === "SOLD" && (mode === "rent" || !soldAt || +soldAt < +now - SOLD_DAYS * 864e5)) return null;

  const street = [r.StreetNumber, r.StreetDirPrefix, r.StreetName, r.StreetSuffix, r.StreetDirSuffix].map(str).filter(Boolean).join(" ");
  const showAddress = r.InternetAddressDisplayYN !== false && !!street;
  const zip = str(r.PostalCode)?.slice(0, 5) ?? null, place = placeFor(zip), city = mailCity(area, place, str(r.City));
  const fee = real(r.AssociationFee), perMonth = PER_MONTH[(str(r.AssociationFeeFrequency) || "monthly").toLowerCase()];
  const full = real(r.BathroomsFull), half = real(r.BathroomsHalf);
  const modified = when(r.ModificationTimestamp) || new Date(r.RFModificationTimestamp);
  return {
    id, mlsNumber, status, mode, price,
    slug: slugify([showAddress ? street : "home", showAddress ? str(r.UnitNumber) : null, city, zip].filter(Boolean).join(" ")) + `-${id}`,
    type: homeType(kind, str(r.PropertySubType) || ""),
    originalPrice: int(r.OriginalListPrice), soldPrice: status === "SOLD" ? int(r.ClosePrice) || null : null, soldAt: status === "SOLD" ? soldAt : null,
    address: street || "Address withheld", unit: str(r.UnitNumber)?.replace(/^#\s*/, "") ?? null, neighborhood: place, city, borough: area, state: "NY", zip,
    lat: real(r.Latitude) || null, lng: real(r.Longitude) || null,
    beds: int(r.BedroomsTotal), baths: full != null ? full + (half || 0) * 0.5 : real(r.BathroomsTotalInteger),
    sqft: int(r.LivingArea) || null, lotSqft: int(r.LotSizeSquareFeet) || null, yearBuilt: int(r.YearBuilt) || null,
    annualTax: int(r.TaxAnnualAmount) || null, monthlyFee: fee && perMonth ? int(fee * perMonth) : null,
    description: str(r.PublicRemarks),
    features: [...new Set([...list(r.InteriorFeatures), ...list(r.Appliances), ...list(r.ExteriorFeatures), ...list(r.AssociationAmenities), ...list(r.ParkingFeatures), ...list(r.LaundryFeatures), ...list(r.Heating), ...list(r.Cooling)])]
      .filter((f) => !/^(none|other|see remarks|unknown)$/i.test(f)).slice(0, 40),
    showAddress, allowEstimate: r.InternetAutomatedValuationDisplayYN !== false, allowComments: r.InternetConsumerCommentYN !== false,
    officeName: office, officeContact: str(r.AttributionContact) || str(r.ListOfficePhone) || str(r.ListAgentDirectPhone) || str(r.ListAgentEmail),
    agentName: str(r.ListAgentFullName), buyerOfficeName: status === "SOLD" ? str(r.BuyerOfficeName) : null,
    listedAt: when(r.OnMarketDate) || when(r.ListingContractDate) || when(r.OriginalEntryTimestamp) || modified, modifiedAt: modified,
    photosChangedAt: when(r.PhotosChangeTimestamp) || modified, isSample: false,
  };
}

/** Realtyna serves the photos from its own CDN with links that don't expire. */
export function toPhotos(r: Reso, sold: boolean) {
  const seen = new Set<string>();
  return (r.Media || [])
    .filter((m) => { const p = list(m.Permission); return /^https:\/\//.test(m.MediaURL || "") && (!p.length || p.includes("Public")) && !seen.has(m.MediaURL!) && !!seen.add(m.MediaURL!); })
    .sort((a, b) => (a.Order ?? 999) - (b.Order ?? 999)).slice(0, sold ? SOLD_PHOTOS : PHOTOS)
    .map((m, i) => ({ url: m.MediaURL!, thumb: /^https:\/\//.test(m.Thumbnail || "") ? m.Thumbnail! : null, caption: str(m.LongDescription), sortOrder: i }));
}

// ---- API ----
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const configured = () => !!(process.env.REALTYNA_CLIENT_ID && process.env.REALTYNA_CLIENT_SECRET);
let token: { value: string; until: number } | null = null;
let last = 0;

async function signIn() {
  if (token && token.until > Date.now()) return token.value;
  // One try only: Realtyna blocks repeated wrong sign-ins for 5 minutes.
  const res = await fetch(`${API}/v1/auth/token`, {
    method: "POST", cache: "no-store", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ client_id: process.env.REALTYNA_CLIENT_ID!.trim(), client_secret: process.env.REALTYNA_CLIENT_SECRET!.trim() }),
  });
  if (!res.ok) throw new Error(`Realtyna sign-in answered ${res.status}. Check that the plan is active and the keys are right.`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: j.access_token, until: Date.now() + (j.expires_in - 3600) * 1000 };
  return token.value;
}

async function get(params: Record<string, string>): Promise<Reso[]> {
  const url = `${API}/reso/odata/Property?${Object.entries(params).map(([k, v]) => `$${k}=${encodeURIComponent(v)}`).join("&")}`;
  for (let attempt = 1; ; attempt++) {
    await sleep(Math.max(0, last + 150 - Date.now())); // well under 10 a second
    last = Date.now();
    const key = process.env.REALTYNA_API_KEY?.trim();
    const res = await fetch(url, { cache: "no-store", headers: { Authorization: `Bearer ${await signIn()}`, ...(key && { "x-api-key": key }) } });
    if (res.ok) return ((await res.json()) as { value?: Reso[] }).value || [];
    if (res.status === 401 && attempt === 1) { token = null; continue; }
    if ((res.status === 429 || res.status >= 500) && attempt < 5) { await sleep(attempt * 3000); continue; }
    throw new Error(`Realtyna answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
}
const quoted = (v: string[]) => `(${v.map((s) => `'${s.replace(/'/g, "''")}'`).join(",")})`;
const IN_AREA = `CountyOrParish in ${quoted(Object.keys(AREAS))}`;

// ---- saving ----
/** Saves a page of records in one go. */
async function savePage(records: Reso[]) {
  // The same home can come twice in a page if it changed in between. The last one wins.
  const rows = new Map<string, NewListing>(), pics = new Map<string, ReturnType<typeof toPhotos>>(), drop = new Set<string>();
  for (const r of records) {
    const row = toListing(r), id = publicId(r.ListingKey);
    rows.delete(id); drop.delete(id);
    if (row) { rows.set(id, row); pics.set(id, toPhotos(r, row.status === "SOLD")); } else drop.add(id);
  }
  const removed = await remove([...drop]);
  if (!rows.size) return { saved: 0, removed };
  const ids = [...rows.keys()];
  const before = new Map((await db.select({ id: listings.id, at: listings.photosChangedAt, status: listings.status }).from(listings).where(inArray(listings.id, ids))).map((o) => [o.id, o]));
  const set = Object.fromEntries(Object.keys([...rows.values()][0]).filter((k) => k !== "id").map((k) => [k, sql.raw(`excluded."${(listings as unknown as Record<string, { name: string }>)[k].name}"`)]));
  await db.transaction(async (tx) => {
    await tx.insert(listings).values([...rows.values()]).onConflictDoUpdate({ target: listings.id, set });
    const changed = ids.filter((id) => { const o = before.get(id), n = rows.get(id)!; return !o || +(o.at ?? 0) !== +n.photosChangedAt! || o.status !== n.status; });
    if (!changed.length) return;
    await tx.delete(photos).where(inArray(photos.listingId, changed));
    const all = changed.flatMap((id) => pics.get(id)!.map((p) => ({ ...p, listingId: id })));
    for (let i = 0; i < all.length; i += 2000) await tx.insert(photos).values(all.slice(i, i + 2000));
  });
  return { saved: rows.size, removed };
}
async function remove(ids: string[]) {
  let n = 0;
  for (let i = 0; i < ids.length; i += 500) n += (await db.delete(listings).where(and(inArray(listings.id, ids.slice(i, i + 500)), eq(listings.isSample, false))).returning({ id: listings.id })).length;
  return n;
}

/** Homes the MLS pulled don't always come through as a change, so compare our list with theirs. */
async function removeVanished(sold: boolean) {
  const status = `StandardStatus in ${quoted(sold ? ["Closed"] : CURRENT)}${sold ? ` and CloseDate ge ${new Date(Date.now() - SOLD_DAYS * 864e5).toISOString().slice(0, 10)}` : ""}`;
  const theirs = new Set<string>();
  for (let skip = 0; ; skip += PAGE) {
    const page = await get({ filter: `${status} and ${IN_AREA}`, orderby: "ListingKey", select: "ListingKey", top: String(PAGE), skip: String(skip) });
    page.forEach((r) => theirs.add(publicId(r.ListingKey)));
    if (page.length < PAGE) break;
  }
  const ours = await db.select({ id: listings.id, key: listings.id }).from(listings).where(and(eq(listings.isSample, false), sold ? eq(listings.status, "SOLD") : ne(listings.status, "SOLD")));
  const missing = ours.map((o) => o.id).filter((id) => !theirs.has(id));
  // A half-empty answer means something is wrong on their side. Don't wipe the site over it.
  if (missing.length > Math.max(200, ours.length * 0.2)) { console.error(`[mls] ${missing.length} of ${ours.length} homes missing from the feed. Not removing them.`); return 0; }
  // Pages can shift while we read them, so ask about each missing one by name before removing it.
  const gone: string[] = [];
  for (let i = 0; i < missing.length; i += 40) {
    const part = missing.slice(i, i + 40);
    const found = await get({ filter: `ListingKey in ${quoted(part.map((id) => `KEY${id}`))}`, top: String(PAGE) });
    const showable = new Set(found.filter((r) => toListing(r)).map((r) => publicId(r.ListingKey)));
    gone.push(...part.filter((id) => !showable.has(id)));
  }
  return remove(gone);
}

// ---- the sync ----
export type SyncResult = { status: "done" | "more" | "busy" | "off"; saved: number; removed: number; upTo?: string };
export const isLive = () => process.env.LISTINGS_LIVE === "1";

export async function syncMls({ maxSeconds = 240, log = false } = {}): Promise<SyncResult> {
  const out: SyncResult = { status: "off", saved: 0, removed: 0 };
  if (!configured()) return out;
  const started = new Date(), deadline = Date.now() + maxSeconds * 1000, me = eq(syncState.id, "mls");
  await db.insert(syncState).values({ id: "mls" }).onConflictDoNothing();
  const [state] = await db.update(syncState).set({ lockedAt: started })
    .where(and(me, or(isNull(syncState.lockedAt), lt(syncState.lockedAt, new Date(Date.now() - LOCK_MINUTES * 6e4))))).returning();
  if (!state) return { ...out, status: "busy" };

  try {
    if (isLive()) await deleteSamples();
    const first = !state.caughtUpAt, importStart = state.importStartedAt ?? started;
    if (first && !state.importStartedAt) await db.update(syncState).set({ importStartedAt: started, cursor: null }).where(me);
    let cursor = state.cursor;
    const since = new Date(Date.now() - SOLD_DAYS * 864e5).toISOString().slice(0, 10);
    const base = first ? `(StandardStatus in ${quoted(CURRENT)} or (StandardStatus eq 'Closed' and CloseDate ge ${since})) and ${IN_AREA}` : IN_AREA;

    for (let skip = 0; ; ) {
      if (Date.now() > deadline) return { ...out, status: "more", upTo: cursor?.toISOString() };
      const page = await get({ filter: cursor ? `${base} and RFModificationTimestamp ge ${cursor.toISOString()}` : base, orderby: "RFModificationTimestamp asc", expand: "Media", top: String(PAGE), skip: String(skip) });
      if (page.length) {
        const r = await savePage(page);
        out.saved += r.saved; out.removed += r.removed;
        const newest = new Date(page[page.length - 1].RFModificationTimestamp);
        // Many homes can share one timestamp. Then page through them instead of asking for the same ones again.
        if (cursor && +newest === +cursor) skip += page.length; else { cursor = newest; skip = 0; }
        await db.update(syncState).set({ cursor, lockedAt: new Date() }).where(me);
        if (log) console.log(`[mls] saved ${out.saved}, removed ${out.removed}, up to ${cursor.toISOString()}`);
      }
      if (page.length < PAGE) break;
    }
    // After the first import, go back to when it began, to catch homes that changed or came off the market meanwhile.
    await db.update(syncState).set({ caughtUpAt: started, lastError: null, ...(first && { cursor: new Date(+importStart - 36e5) }) }).where(me);
    if (Date.now() < deadline - 60e3) {
      out.removed += await removeVanished(false);
      // Old sales rarely change. Once a day is enough.
      if (Date.now() < deadline - 60e3 && +(state.soldCheckedAt ?? 0) < Date.now() - 20 * 36e5) { out.removed += await removeVanished(true); await db.update(syncState).set({ soldCheckedAt: new Date() }).where(me); }
    }
    return { ...out, status: "done", upTo: cursor?.toISOString() };
  } catch (e) {
    await db.update(syncState).set({ lastError: String((e as Error).message).slice(0, 500) }).where(me);
    throw e;
  } finally {
    await db.update(syncState).set({ lockedAt: null }).where(me);
  }
}

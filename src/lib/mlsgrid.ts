/**
 * OneKey MLS listings, copied from MLS Grid's API (https://docs.mlsgrid.com).
 *
 * How it works: ask for every record changed since the last one we saved, oldest first, save it, remember
 * its timestamp. A run can stop at any point and the next one carries on from there.
 *
 * MLS Grid rules handled here:
 *  - at most 2 requests a second
 *  - MlgCanView=false, or not licensed for IDX, or withheld by the seller  -> the home is deleted
 *  - photo links expire after an hour and work once -> photos are copied to our own storage (or served by their CDN)
 *  - refresh at least every 12 hours -> vercel.json runs it every 8
 */
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { deleteSamples } from "./samples";
import { db, schema } from "@/db";
import type { NewListing } from "@/db/schema";
import { slugify } from "./format";

const API = process.env.MLSGRID_API || "https://api.mlsgrid.com/v2";
const SYSTEM = process.env.MLSGRID_SYSTEM || "onekey2";
const PREFIX = process.env.MLSGRID_KEY_PREFIX ?? "KEY";
const PAGE = 200;
const LOCK_MINUTES = 10;
const { listings, photos, syncState } = schema;

type Media = { MediaURL?: string; Order?: number; LongDescription?: string; MediaCategory?: string };
export type Reso = Record<string, unknown> & { ListingKey?: string; ModificationTimestamp: string; Media?: Media[] };

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
const int = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Math.round(Number(v)));
const real = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const when = (v: unknown) => { const d = typeof v === "string" && v ? new Date(v) : null; return d && !isNaN(+d) ? d : null; };
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === "string" ? v.split(",") : []).map((s) => s.trim()).filter(Boolean);
/** MLS Grid puts "KEY" in front of ids. It has to come off before anything is shown. */
export const publicId = (v: unknown) => {
  const s = String(v ?? "");
  return (PREFIX && s.startsWith(PREFIX) ? s.slice(PREFIX.length) : s).replace(/[^A-Za-z0-9]/g, "");
};

const STATUS: Record<string, string> = {
  "Active": "ACTIVE", "Coming Soon": "COMING_SOON", "Active Under Contract": "PENDING", "Pending": "PENDING", "Closed": "SOLD",
};
const BOROUGH: Record<string, string> = {
  queens: "Queens", kings: "Brooklyn", brooklyn: "Brooklyn", bronx: "Bronx", "new york": "Manhattan", manhattan: "Manhattan",
  richmond: "Staten Island", "staten island": "Staten Island",
};
const county = (v: unknown) => (str(v) || "").replace(/\s+county$/i, "").toLowerCase();

function homeType(kind: string, sub: string) {
  const s = sub.toLowerCase();
  if (/co-?op|cooperative/.test(s)) return "Co-op";
  if (/condo/.test(s)) return "Condo";
  if (/town|row/.test(s)) return "Townhouse";
  if (/duplex|triplex|quadruplex|multi|two family|three family/.test(s) || /income/i.test(kind)) return "Multi-family";
  if (/land|lot/.test(s) || /^land$/i.test(kind)) return "Land";
  if (/apartment/.test(s)) return "Apartment";
  if (/single family|detached|house/.test(s)) return "House";
  return "Other";
}

const PER_MONTH: Record<string, number> = { monthly: 1, annually: 1 / 12, quarterly: 1 / 3, "semi-annually": 1 / 6, semiannually: 1 / 6 };

/** Turns an MLS record into a row, or null when this site must not (or does not want to) show it. */
export function toListing(r: Reso, now = new Date()): NewListing | null {
  const kind = str(r.PropertyType) || "";
  const status = STATUS[str(r.StandardStatus) || ""];
  if (r.MlgCanView !== true || !list(r.MlgCanUse).includes("IDX") || r.InternetEntireListingDisplayYN === false) return null;
  if (!status || !/^(residential|land)/i.test(kind)) return null;
  const only = (process.env.MLS_COUNTIES || "").split(",").map((c) => c.trim().toLowerCase()).filter(Boolean);
  const cty = county(r.CountyOrParish);
  if (only.length && !only.includes(cty)) return null;

  const id = publicId(r.ListingKey), mlsNumber = publicId(r.ListingId), price = int(r.ListPrice) ?? int(r.ClosePrice);
  const office = str(r.ListOfficeName);
  // No brokerage name means we could not credit it, which the rules require.
  if (!id || !mlsNumber || !price || !office) return null;

  const mode = /lease/i.test(kind) ? "rent" : "sale";
  const soldAt = when(r.CloseDate);
  const months = Number(process.env.SOLD_MONTHS || 24);
  if (status === "SOLD" && (mode === "rent" || !soldAt || +soldAt < +now - months * 30.5 * 864e5)) return null;

  const street = [r.StreetNumber, r.StreetDirPrefix, r.StreetName, r.StreetSuffix, r.StreetDirSuffix].map(str).filter(Boolean).join(" ");
  const showAddress = r.InternetAddressDisplayYN !== false && !!street;
  const city = str(r.City) || str(r.PostalCity) || "New York";
  const fee = real(r.AssociationFee);
  const perMonth = PER_MONTH[(str(r.AssociationFeeFrequency) || "monthly").toLowerCase()];
  const half = real(r.BathroomsHalf), full = real(r.BathroomsFull);

  return {
    id, mlsNumber, status, mode, price,
    slug: slugify([showAddress ? street : "home", showAddress ? str(r.UnitNumber) : null, city, str(r.PostalCode)].filter(Boolean).join(" ")) + `-${id}`,
    type: homeType(kind, str(r.PropertySubType) || ""),
    originalPrice: int(r.OriginalListPrice), soldPrice: status === "SOLD" ? int(r.ClosePrice) : null, soldAt: status === "SOLD" ? soldAt : null,
    address: street || "Address withheld", unit: str(r.UnitNumber), neighborhood: str(r.SubdivisionName), city,
    borough: BOROUGH[cty] || (cty ? `${str(r.CountyOrParish)!.replace(/\s+county$/i, "")} County` : null),
    state: str(r.StateOrProvince) || "NY", zip: str(r.PostalCode)?.slice(0, 5) ?? null,
    lat: real(r.Latitude) || null, lng: real(r.Longitude) || null,
    beds: int(r.BedroomsTotal), baths: full != null ? full + (half || 0) * 0.5 : real(r.BathroomsTotalInteger),
    sqft: int(r.LivingArea) || null, lotSqft: int(r.LotSizeSquareFeet) || null, yearBuilt: int(r.YearBuilt) || null,
    annualTax: int(r.TaxAnnualAmount), monthlyFee: fee != null && perMonth ? Math.round(fee * perMonth) : null,
    description: str(r.PublicRemarks),
    features: [...new Set([...list(r.InteriorFeatures), ...list(r.Appliances), ...list(r.ExteriorFeatures), ...list(r.ParkingFeatures), ...list(r.Heating), ...list(r.Cooling)])]
      .filter((f) => !/^(none|other|see remarks)$/i.test(f)).slice(0, 40),
    showAddress, allowEstimate: r.InternetAutomatedValuationDisplayYN !== false, allowComments: r.InternetConsumerCommentYN !== false,
    officeName: office, officeContact: str(r.AttributionContact) || str(r.ListOfficePhone) || str(r.ListAgentDirectPhone) || str(r.ListAgentEmail),
    agentName: str(r.ListAgentFullName), buyerOfficeName: status === "SOLD" ? str(r.BuyerOfficeName) : null,
    listedAt: when(r.OnMarketDate) || when(r.ListingContractDate) || when(r.OriginalEntryTimestamp) || new Date(r.ModificationTimestamp),
    modifiedAt: new Date(r.ModificationTimestamp), isSample: false,
  };
}

// ---- API ----
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let lastCall = 0;
async function get(url: string): Promise<{ value: Reso[]; "@odata.nextLink"?: string }> {
  for (let attempt = 1; ; attempt++) {
    await sleep(Math.max(0, lastCall + 600 - Date.now())); // stay under 2 requests a second
    lastCall = Date.now();
    const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.MLSGRID_TOKEN}`, "Accept-Encoding": "gzip" }, cache: "no-store" });
    if (res.ok) return res.json();
    // 429 = limits exceeded. Hammering it gets the token suspended, so stop and let the next run continue.
    if (res.status >= 500 && attempt < 4) { await sleep(attempt * 2000); continue; }
    throw new Error(`MLS Grid answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
}
const link = (filter: string, top = PAGE) =>
  `${API}/Property?$filter=${encodeURIComponent(`OriginatingSystemName eq '${SYSTEM}' and ${filter}`)}&$expand=Media&$top=${top}`;

// ---- photos ----
async function savePhotos(listingId: string, media: Media[]) {
  const wanted = media
    .filter((m) => m.MediaURL && (!m.MediaCategory || /photo|image/i.test(m.MediaCategory)))
    .sort((a, b) => (a.Order ?? 999) - (b.Order ?? 999)).slice(0, Number(process.env.MAX_PHOTOS || 25));
  let rows: { url: string; caption: string | null; sortOrder: number }[] = [];
  let failed = 0;
  if (process.env.MEDIA_MODE === "cdn") {
    rows = wanted.map((m, i) => ({ url: m.MediaURL!, caption: str(m.LongDescription), sortOrder: i }));
  } else {
    if (wanted.length && !process.env.BLOB_READ_WRITE_TOKEN) throw new Error("MEDIA_MODE=copy needs BLOB_READ_WRITE_TOKEN (Vercel Blob)");
    const { put } = await import("@vercel/blob");
    for (let i = 0; i < wanted.length; i += 5) {
      await Promise.all(wanted.slice(i, i + 5).map(async (m, j) => {
        try {
          const res = await fetch(m.MediaURL!);
          const type = res.headers.get("content-type") || "";
          if (!res.ok || !type.startsWith("image/")) throw new Error(`photo ${res.status} ${type}`);
          const blob = await put(`mls/${listingId}/${i + j}.jpg`, await res.arrayBuffer(), { access: "public", contentType: type, addRandomSuffix: true });
          rows.push({ url: blob.url, caption: str(m.LongDescription), sortOrder: i + j });
        } catch (e) { failed++; console.error("[mls photo]", listingId, (e as Error).message); }
      }));
    }
  }
  const old = await db.select({ url: photos.url }).from(photos).where(eq(photos.listingId, listingId));
  // Keep the old set when nothing new could be copied.
  if (rows.length || !wanted.length) {
    await db.transaction(async (tx) => {
      await tx.delete(photos).where(eq(photos.listingId, listingId));
      if (rows.length) await tx.insert(photos).values(rows.map((r) => ({ ...r, listingId })));
    });
    await deleteFiles(old.map((o) => o.url));
  }
  return failed === 0;
}

async function deleteFiles(urls: string[]) {
  const ours = urls.filter((u) => u.includes(".blob.vercel-storage.com/"));
  if (!ours.length) return;
  const { del } = await import("@vercel/blob");
  await del(ours).catch((e) => console.error("[mls photo delete]", e));
}

async function remove(id: string) {
  const old = await db.select({ url: photos.url }).from(photos).where(eq(photos.listingId, id));
  const gone = await db.delete(listings).where(eq(listings.id, id)).returning({ id: listings.id });
  if (gone.length) await deleteFiles(old.map((o) => o.url));
  return gone.length;
}

async function saveRecord(r: Reso, force = false): Promise<"saved" | "removed" | "skipped"> {
  const row = toListing(r);
  if (!row) return (await remove(publicId(r.ListingKey))) ? "removed" : "skipped";
  const old = await db.query.listings.findFirst({ where: eq(listings.id, row.id), columns: { photosChangedAt: true } });
  const { id: _, ...changes } = row;
  await db.insert(listings).values(row).onConflictDoUpdate({ target: listings.id, set: changes });
  const changedAt = when(r.PhotosChangeTimestamp) || row.modifiedAt;
  if (force || !old?.photosChangedAt || +old.photosChangedAt !== +changedAt) {
    const complete = await savePhotos(row.id, r.Media || []);
    await db.update(listings).set({ photosChangedAt: changedAt, photosPending: !complete }).where(eq(listings.id, row.id));
  }
  return "saved";
}

// ---- the sync ----
export type SyncResult = { status: "done" | "more" | "busy" | "off"; saved: number; removed: number; skipped: number; cursor?: string };

export async function syncMls({ maxSeconds = 240, log = false } = {}): Promise<SyncResult> {
  const out: SyncResult = { status: "off", saved: 0, removed: 0, skipped: 0 };
  if (!process.env.MLSGRID_TOKEN) return out;
  const started = new Date(), deadline = Date.now() + maxSeconds * 1000;
  const me = eq(syncState.id, "mls");

  await db.insert(syncState).values({ id: "mls" }).onConflictDoNothing();
  const [state] = await db.update(syncState).set({ lockedAt: started })
    .where(and(me, or(isNull(syncState.lockedAt), lt(syncState.lockedAt, new Date(Date.now() - LOCK_MINUTES * 6e4))))).returning();
  if (!state) return { ...out, status: "busy" };

  let cursor = state.cursor;
  const checkpoint = () => db.update(syncState).set({ cursor, lockedAt: new Date() }).where(me);
  try {
    if (!cursor) await deleteSamples(); // real homes replace the samples

    // First run: only what may be shown. Later runs: everything, so removals come through as well.
    let url: string | undefined = link(cursor ? `ModificationTimestamp ge ${cursor.toISOString()}` : "MlgCanView eq true");
    while (url) {
      const page = await get(url);
      for (const r of page.value) {
        if (Date.now() > deadline) { await checkpoint(); return { ...out, status: "more", cursor: cursor?.toISOString() }; }
        out[await saveRecord(r)]++;
        const t = new Date(r.ModificationTimestamp);
        if (!cursor || t > cursor) cursor = t;
        if ((out.saved + out.removed + out.skipped) % 25 === 0) await checkpoint();
      }
      await checkpoint();
      if (log) console.log(`saved ${out.saved}, removed ${out.removed}, skipped ${out.skipped}, up to ${cursor?.toISOString()}`);
      url = page["@odata.nextLink"];
    }

    // Homes whose photos did not all copy last time: ask again, which gives fresh links.
    const retry = await db.select({ n: listings.mlsNumber }).from(listings).where(eq(listings.photosPending, true)).limit(20);
    for (const { n } of retry) {
      if (Date.now() > deadline) break;
      for (const r of (await get(link(`ListingId eq '${PREFIX}${n}'`, 1))).value) await saveRecord(r, true);
    }
    await db.update(syncState).set({ caughtUpAt: started, lastError: null }).where(me);
    return { ...out, status: "done", cursor: cursor?.toISOString() };
  } catch (e) {
    await db.update(syncState).set({ lastError: String((e as Error).message).slice(0, 500) }).where(me);
    throw e;
  } finally {
    await db.update(syncState).set({ lockedAt: null }).where(me);
  }
}

/** Invented homes and people, so the site and CRM can be shown before the MLS feed is approved. */
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
import type { NewListing } from "../src/db/schema";
import { deleteSamples } from "../src/lib/samples";
import { slugify } from "../src/lib/format";

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
const between = (a: number, b: number) => a + rnd() * (b - a);

// name, city, borough, zip, lat, lng, price level, home types
const AREAS = [
  ["Jamaica Estates", "Jamaica", "Queens", "11432", 40.7185, -73.7785, 1.25, ["House", "House", "Co-op"]],
  ["Jackson Heights", "Jackson Heights", "Queens", "11372", 40.7515, -73.8835, 1.0, ["Co-op", "Co-op", "Multi-family"]],
  ["Astoria", "Astoria", "Queens", "11103", 40.7625, -73.9135, 1.2, ["Condo", "Multi-family", "Apartment"]],
  ["Kew Gardens", "Kew Gardens", "Queens", "11415", 40.7075, -73.8285, 0.9, ["Co-op", "Co-op", "House"]],
  ["Forest Hills", "Forest Hills", "Queens", "11375", 40.7205, -73.8455, 1.25, ["Co-op", "House", "Condo"]],
  ["Bayside", "Bayside", "Queens", "11361", 40.7635, -73.7715, 1.2, ["House", "House", "Co-op"]],
  ["Richmond Hill", "Richmond Hill", "Queens", "11418", 40.699, -73.834, 0.95, ["House", "Multi-family"]],
  ["Queens Village", "Queens Village", "Queens", "11428", 40.7205, -73.7415, 0.85, ["House", "House", "Multi-family"]],
  ["Kensington", "Brooklyn", "Brooklyn", "11218", 40.6425, -73.9755, 1.2, ["Townhouse", "Co-op", "Multi-family"]],
  ["Bay Ridge", "Brooklyn", "Brooklyn", "11209", 40.627, -74.027, 1.15, ["Townhouse", "Co-op", "House"]],
  ["Parkchester", "Bronx", "Bronx", "10462", 40.8385, -73.8595, 0.5, ["Condo", "Condo", "Co-op"]],
  ["Hicksville", "Hicksville", "Nassau County", "11801", 40.7665, -73.525, 0.95, ["House", "House"]],
] as const;
const STREETS = ["Marigold", "Lanternfly", "Cobbler", "Tamarind", "Halfmoon", "Ferrybell", "Quillwood", "Saltbox", "Juniper Kiln", "Copperline"];
const KIND = ["Street", "Avenue", "Place", "Road"];
const BASE: Record<string, number> = { House: 890, Townhouse: 1150, Condo: 640, "Co-op": 395, "Multi-family": 1280, Apartment: 780 };
const OFFICES = ["Sample Realty One", "Sample Homes Group", "Example Brokerage LLC", "Demo Real Estate"];
const FEATURES: Record<string, string[]> = {
  House: ["Finished basement", "Private driveway", "Hardwood floors", "Backyard", "Gas heat", "Garage", "Washer/dryer"],
  Townhouse: ["Original moldings", "Garden", "Skylight", "Hardwood floors", "Gas heat", "Cellar"],
  Condo: ["Elevator", "Balcony", "Central air", "Dishwasher", "Gym", "Bike room", "Parking available"],
  "Co-op": ["Elevator", "Live-in super", "Laundry in building", "Prewar details", "Storage", "Cats allowed"],
  "Multi-family": ["Two units", "Separate meters", "Finished basement", "Driveway", "Backyard", "Gas heat"],
  Apartment: ["Laundry in building", "Heat included", "Dishwasher", "Close to subway"],
};
const SCENES = ["Front of the building", "Living room", "Kitchen", "Bedroom"];

export async function addSamples() {
  const real = await db.query.listings.findFirst({ where: eq(schema.listings.isSample, false) });
  if (real) throw new Error("This database already has real MLS listings. Not adding samples.");
  await deleteSamples();
  const rows: NewListing[] = [], pics: (typeof schema.photos.$inferInsert)[] = [];
  for (let i = 0; i < 168; i++) {
    const [hood, city, borough, zip, lat, lng, level, types] = AREAS[i % AREAS.length];
    const type: string = pick(types);
    const roll = rnd();
    const rent = roll > 0.82 && type !== "Co-op";
    const status = rent ? "ACTIVE" : roll < 0.14 ? "SOLD" : roll < 0.24 ? "PENDING" : roll < 0.28 ? "COMING_SOON" : "ACTIVE";
    const flat = ["Condo", "Co-op", "Apartment"].includes(type);
    const beds = type === "Multi-family" ? 4 + Math.floor(rnd() * 4) : flat ? Math.floor(rnd() * 4) : 3 + Math.floor(rnd() * 3);
    const size = flat ? 0.65 + beds * 0.25 : 0.7 + beds * 0.09;
    const sale = Math.round((BASE[type] * level * size * between(0.88, 1.14)) / 5) * 5000 - 1000;
    const price = rent ? Math.round((1650 + beds * 620) * level * between(0.92, 1.12) / 50) * 50 : sale;
    const days = Math.floor(between(0, status === "SOLD" ? 200 : 75));
    const listedAt = new Date(Date.now() - (days + (status === "SOLD" ? 90 : 0)) * 864e5 - rnd() * 6e7);
    const address = `${Math.floor(between(10, 260))}-${String(Math.floor(between(1, 99))).padStart(2, "0")} ${pick(STREETS)} ${pick(KIND)}`;
    const unit = flat ? `${1 + Math.floor(rnd() * 7)}${pick(["A", "B", "C", "D", "F"])}` : null;
    const id = `S${String(1000 + i)}`;
    const sqft = Math.round((flat ? 420 + beds * 290 : 1050 + beds * 270) * between(0.9, 1.15) / 10) * 10;
    const feats = [...FEATURES[type]].sort(() => rnd() - 0.5).slice(0, 5);
    rows.push({
      id, mlsNumber: `SAMPLE${1000 + i}`, slug: `${slugify((i % 41 !== 5 ? [address, unit, city, zip] : ["home", city, zip]).filter(Boolean).join(" "))}-${id}`, status, mode: rent ? "rent" : "sale", type, price,
      originalPrice: rnd() < 0.25 && !rent ? Math.round(price * 1.04 / 1000) * 1000 : price,
      soldPrice: status === "SOLD" ? Math.round(price * between(0.95, 1.05) / 1000) * 1000 : null,
      soldAt: status === "SOLD" ? new Date(Date.now() - days * 864e5) : null,
      address, unit, neighborhood: hood, city, borough, state: "NY", zip, lat: lat + between(-0.0085, 0.0085), lng: lng + between(-0.011, 0.011),
      beds, baths: Math.max(1, Math.round((beds * (flat ? 0.55 : 0.62)) * 2) / 2), sqft: type === "Co-op" && rnd() < 0.4 ? null : sqft,
      lotSqft: flat ? null : Math.round(between(1800, 5200) / 50) * 50, yearBuilt: Math.round(between(1922, type === "Condo" ? 2021 : 1965)),
      annualTax: flat && type !== "Condo" ? null : rent ? null : Math.round(between(4200, 12500)),
      monthlyFee: rent ? null : type === "Co-op" ? Math.round(between(620, 1180)) : type === "Condo" ? Math.round(between(310, 780)) : null,
      description: `Sample listing for demonstration. A ${beds ? `${beds}-bedroom` : "studio"} ${type.toLowerCase()} in ${hood} with ${feats.slice(0, 3).join(", ").toLowerCase()}. The agent's own description will appear here once the MLS feed is connected.`,
      features: feats, showAddress: i % 41 !== 5, officeName: pick(OFFICES), officeContact: "(555) 555-0100", agentName: "Sample Agent",
      buyerOfficeName: status === "SOLD" ? pick(OFFICES) : null, listedAt, modifiedAt: new Date(), isSample: true,
    });
    SCENES.forEach((caption, s) => pics.push({ listingId: id, url: `/api/sample-photo/${type.replace(/\W/g, "")}-${i}-${s}.svg`, caption, sortOrder: s }));
  }
  await db.insert(schema.listings).values(rows);
  await db.insert(schema.photos).values(pics);
  await addPeople(rows);
  console.log(`Added ${rows.length} sample homes and ${PEOPLE.length} sample leads.`);
}

// name, stage, homes viewed, times back to the favorite, saves, saved searches, request, days since last visit
const PEOPLE = [
  ["Farhana Sample", "NEW", 9, 4, 3, 1, "TOUR", 0], ["Marcus Sample", "TOURING", 12, 5, 4, 1, "TOUR", 1], ["Elena Sample", "NEW", 6, 3, 2, 0, "QUESTION", 1],
  ["Imran Sample", "CONTACTED", 8, 2, 2, 1, null, 3], ["Grace Sample", "NEW", 4, 1, 1, 0, null, 2], ["Dev Sample", "CONTACTED", 5, 1, 0, 1, null, 12],
  ["Sofia Sample", "OFFER", 14, 6, 5, 1, "TOUR", 4], ["Kwame Sample", "NEW", 2, 1, 0, 0, null, 6], ["Hannah Sample", "NOT_NOW", 7, 1, 1, 0, "QUESTION", 48], ["Luis Sample", "NEW", 1, 1, 0, 0, null, 25],
] as const;

async function addPeople(homes: NewListing[]) {
  const { users, leads, events, favorites, inquiries } = schema;
  for (const [i, [name, stage, views, again, saves, searches, ask, quiet]] of PEOPLE.entries()) {
    const [firstName, lastName] = name.split(" "), email = `${firstName.toLowerCase()}@sample.invalid`;
    const at = (d: number) => new Date(Date.now() - (quiet + d) * 864e5 - (1 + rnd() * 3) * 36e5);
    const joined = at(9);
    // "!" is not a possible password hash, so nobody can sign in as these people.
    const [u] = await db.insert(users).values({ email, passwordHash: "!", firstName, lastName, phone: "(555) 555-0100", marketingOptIn: i % 2 === 0, createdAt: joined }).returning();
    const [lead] = await db.insert(leads).values({ userId: u.id, email, name, phone: u.phone, source: "SIGNUP", stage, isSample: true, createdAt: joined }).returning();
    const live = homes.filter((h) => h.status === "ACTIVE" && h.showAddress && (h.mode === "rent") === (i % 5 === 4));
    const budget = live[(i * 37) % live.length].price;
    const picks = [...live].sort((a, b) => Math.abs(a.price - budget) - Math.abs(b.price - budget)).slice(0, views);
    const log: (typeof events.$inferInsert)[] = [{ userId: u.id, type: "SIGNUP", createdAt: joined }, { userId: u.id, type: "SEARCH", data: { q: picks[0].neighborhood, beds: 2 }, createdAt: at(8) }];
    picks.forEach((h, k) => { for (let r = 0; r < (k ? 1 : again); r++) { const t = at(rnd() * 7); log.push({ userId: u.id, type: "VIEW", listingId: h.id, createdAt: t }, { userId: u.id, type: "TIME", listingId: h.id, data: { seconds: Math.round(between(20, 160)) }, createdAt: t }); } });
    for (const h of picks.slice(0, saves)) { log.push({ userId: u.id, type: "SAVE", listingId: h.id, createdAt: at(1) }); await db.insert(favorites).values({ userId: u.id, listingId: h.id! }); }
    if (searches) log.push({ userId: u.id, type: "SAVE_SEARCH", data: { q: picks[0].neighborhood, max: Math.ceil(budget / 1e5) * 1e5 }, createdAt: at(2) });
    await db.insert(events).values(log);
    if (ask) await db.insert(inquiries).values({ userId: u.id, leadId: lead.id, listingId: picks[0].id, listingLabel: `${picks[0].address}, ${picks[0].city} (MLS# ${picks[0].mlsNumber})`, kind: ask, name, email, message: ask === "TOUR" ? "Saturday after 11 or any evening." : "Is the basement included in the square footage?", createdAt: at(0) });
  }
}

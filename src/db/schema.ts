import { relations } from "drizzle-orm";
import { boolean, date, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();

/** One row per home. Filled by the MLS sync (src/lib/mls.ts) or by sample data. */
export const listings = pgTable("listings", {
  id: text("id").primaryKey(), // MLS key without its prefix
  mlsNumber: text("mls_number").notNull(),
  slug: text("slug").notNull(),
  status: text("status").notNull(), // ACTIVE | COMING_SOON | PENDING | SOLD
  mode: text("mode").notNull(), // sale | rent
  type: text("type").notNull(), // House | Condo | Co-op | Townhouse | Multi-family | Apartment | Land | Other
  price: integer("price").notNull(),
  originalPrice: integer("original_price"),
  soldPrice: integer("sold_price"),
  soldAt: ts("sold_at"),
  address: text("address").notNull(),
  unit: text("unit"),
  neighborhood: text("neighborhood"),
  city: text("city").notNull(),
  borough: text("borough"), // borough, or "Nassau County" etc.
  state: text("state").notNull(),
  zip: text("zip"),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  beds: integer("beds"),
  baths: doublePrecision("baths"),
  sqft: integer("sqft"),
  lotSqft: integer("lot_sqft"),
  yearBuilt: integer("year_built"),
  annualTax: integer("annual_tax"),
  monthlyFee: integer("monthly_fee"), // common charges, maintenance or HOA
  description: text("description"),
  features: jsonb("features").$type<string[]>().notNull().default([]),
  // What the seller allows on public sites
  showAddress: boolean("show_address").notNull().default(true),
  allowEstimate: boolean("allow_estimate").notNull().default(true),
  allowComments: boolean("allow_comments").notNull().default(true),
  // Who listed it (must be shown)
  officeName: text("office_name").notNull(),
  officeContact: text("office_contact"),
  agentName: text("agent_name"),
  buyerOfficeName: text("buyer_office_name"),
  listedAt: ts("listed_at").notNull(),
  modifiedAt: ts("modified_at").notNull(),
  photosChangedAt: ts("photos_changed_at"),
  isSample: boolean("is_sample").notNull().default(false),
}, (t) => [
  index("listings_search_idx").on(t.mode, t.status, t.price),
  index("listings_geo_idx").on(t.lat, t.lng),
  index("listings_listed_idx").on(t.listedAt),
  index("listings_place_idx").on(t.neighborhood, t.borough),
]);

export const photos = pgTable("photos", {
  id: id(),
  listingId: text("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  thumb: text("thumb"), // smaller copy for cards
  caption: text("caption"),
  sortOrder: integer("sort_order").notNull().default(0),
}, (t) => [index("photos_listing_idx").on(t.listingId, t.sortOrder)]);

/** Where the last MLS sync got to. One row, id "mls". */
export const syncState = pgTable("sync_state", {
  id: text("id").primaryKey(),
  cursor: ts("cursor"), // newest change saved so far
  importStartedAt: ts("import_started_at"),
  soldCheckedAt: ts("sold_checked_at"),
  caughtUpAt: ts("caught_up_at"), // when the feed was last fully up to date
  lockedAt: ts("locked_at"),
  lastError: text("last_error"),
});

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone"),
  role: text("role").notNull().default("BUYER"), // BUYER | AGENT | ADMIN
  marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
  disabled: boolean("disabled").notNull().default(false),
  createdAt: createdAt(),
});

export const sessions = pgTable("sessions", {
  id: id(),
  tokenHash: text("token_hash").notNull().unique(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: ts("expires_at").notNull(),
  createdAt: createdAt(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const passwordResets = pgTable("password_resets", {
  id: id(),
  tokenHash: text("token_hash").notNull().unique(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
});

/** Counts recent attempts so logins and forms can't be hammered. */
export const attempts = pgTable("attempts", {
  id: id(),
  key: text("key").notNull(),
  createdAt: createdAt(),
}, (t) => [index("attempts_key_idx").on(t.key, t.createdAt)]);

export const favorites = pgTable("favorites", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  listingId: text("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("favorites_user_listing").on(t.userId, t.listingId)]);

export const savedSearches = pgTable("saved_searches", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  query: text("query").notNull(), // the search page's query string
  createdAt: createdAt(),
}, (t) => [index("saved_searches_user_idx").on(t.userId)]);

/** Everyone an agent might help: people who signed up, asked about a home, or were added by hand. */
export const leads = pgTable("leads", {
  id: id(),
  userId: text("user_id").unique().references(() => users.id, { onDelete: "set null" }),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  phone: text("phone"),
  source: text("source").notNull(), // SIGNUP | INQUIRY | MANUAL
  stage: text("stage").notNull().default("NEW"), // see STAGES in src/lib/stages.ts
  agentId: text("agent_id").references(() => users.id, { onDelete: "set null" }),
  followUpOn: date("follow_up_on"), // yyyy-mm-dd, New York date
  isSample: boolean("is_sample").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("leads_agent_idx").on(t.agentId)]);

/** Agents' notes, and a record of stage and agent changes. */
export const leadNotes = pgTable("lead_notes", {
  id: id(),
  leadId: text("lead_id").notNull().references(() => leads.id, { onDelete: "cascade" }),
  authorId: text("author_id").references(() => users.id, { onDelete: "set null" }),
  kind: text("kind").notNull(), // NOTE | CALL | TEXT | EMAIL | CHANGE
  body: text("body").notNull(),
  createdAt: createdAt(),
}, (t) => [index("lead_notes_lead_idx").on(t.leadId, t.createdAt)]);

/** Tour requests and questions from listing pages. */
export const inquiries = pgTable("inquiries", {
  id: id(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  leadId: text("lead_id").references(() => leads.id, { onDelete: "cascade" }),
  visitorId: text("visitor_id"),
  listingId: text("listing_id").references(() => listings.id, { onDelete: "set null" }),
  listingLabel: text("listing_label").notNull(), // kept even after the listing leaves the MLS
  kind: text("kind").notNull(), // TOUR | QUESTION
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  message: text("message"),
  createdAt: createdAt(),
}, (t) => [index("inquiries_lead_idx").on(t.leadId)]);

/** What people do on the site. The agent CRM's lead scores (part 2) are worked out from this. */
export const events = pgTable("events", {
  id: id(),
  visitorId: text("visitor_id"),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // VIEW | TIME | SEARCH | SAVE | UNSAVE | SAVE_SEARCH | INQUIRY | SIGNUP
  listingId: text("listing_id"),
  data: jsonb("data").$type<Record<string, unknown>>(),
  createdAt: createdAt(),
}, (t) => [index("events_user_idx").on(t.userId, t.createdAt), index("events_visitor_idx").on(t.visitorId, t.createdAt)]);

export const listingsRelations = relations(listings, ({ many }) => ({ photos: many(photos) }));
export const photosRelations = relations(photos, ({ one }) => ({
  listing: one(listings, { fields: [photos.listingId], references: [listings.id] }),
}));

export type Listing = typeof listings.$inferSelect;
export type NewListing = typeof listings.$inferInsert;
export type Photo = typeof photos.$inferSelect;
export type Lead = typeof leads.$inferSelect;
export type User = typeof users.$inferSelect;

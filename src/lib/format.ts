export const money = (n: number | null | undefined) => (n == null ? "—" : "$" + Math.round(n).toLocaleString("en-US"));
export const shortMoney = (n: number) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, "")}M` : n >= 1e4 ? `$${Math.round(n / 1e3)}K` : `$${n.toLocaleString("en-US")}`;
export const num = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("en-US"));
export const date = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });
export const dateTime = (d: Date | string) =>
  new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" }) + " ET";
export const daysSince = (d: Date | string) => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 864e5));
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);
export const STATUS: Record<string, string> = { ACTIVE: "Active", COMING_SOON: "Coming soon", PENDING: "Pending", SOLD: "Sold" };
export const TYPES = ["House", "Townhouse", "Condo", "Co-op", "Multi-family", "Apartment", "Land", "Other"] as const;
export function ago(d: Date | string) {
  const m = Math.max(0, Math.round((Date.now() - +new Date(d)) / 6e4));
  return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : m < 2880 ? "Yesterday" : m < 43200 ? `${Math.round(m / 1440)} days ago` : date(d);
}
/** A plain yyyy-mm-dd date, with no time zone shift. */
export const day = (s: string) => new Date(`${s}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Asks Realtyna for a few listings and prints what comes back, never the keys. npm run mls:check */
import "dotenv/config";

const API = "https://api.realtyfeed.com";
const show = (label: string, v: unknown) => console.log(`[realtyna] ${label}: ${typeof v === "string" ? v : JSON.stringify(v)}`);
const env = (n: string) => (process.env[n] || "").trim();

async function main() {
  const id = env("REALTYNA_CLIENT_ID"), secret = env("REALTYNA_CLIENT_SECRET"), key = env("REALTYNA_API_KEY");
  show("settings", { clientId: id.length, clientSecret: secret.length, apiKey: key.length }); // lengths only
  if (!id || !secret) return show("stopped", "client id or secret is missing");
  // One try only: wrong credentials get blocked for 5 minutes.
  const auth = await fetch(`${API}/v1/auth/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body: new URLSearchParams({ client_id: id, client_secret: secret }) });
  const clean = (s: string) => [id, secret, key].filter(Boolean).reduce((t, k) => t.split(k).join("***"), s).slice(0, 400);
  if (!auth.ok) return show("sign-in failed", `${auth.status} ${clean(await auth.text())}`);
  const { access_token: token, expires_in } = await auth.json();
  show("signed in, token lasts", expires_in);
  const get = async (label: string, q: string) => {
    await new Promise((r) => setTimeout(r, 300));
    const res = await fetch(`${API}/reso/odata/Property?${q}`, { headers: { Authorization: `Bearer ${token}`, ...(key && { "x-api-key": key }), Origin: "https://www.pricerealestateright.com", Referer: "https://www.pricerealestateright.com/" } });
    const text = await res.text();
    if (!res.ok) { show(`${label} failed`, `${res.status} ${clean(text)}`); return null; }
    return JSON.parse(text);
  };
  const f = (s: string) => `$filter=${encodeURIComponent(s)}`;
  const count = async (s: string) => (await get(s, `${f(s)}&$top=1&$count=true&$select=ListingKey`))?.["@odata.count"];
  const counts: Record<string, unknown> = {};
  for (const c of ["Queens", "Kings", "Brooklyn", "Bronx", "New York", "Manhattan", "Richmond", "Nassau", "Queens County"]) counts[c] = await count(`StandardStatus eq 'Active' and CountyOrParish eq '${c}'`);
  show("active by county", counts);
  const area = "CountyOrParish in ('Queens','Kings','Bronx','New York','Richmond','Nassau')";
  const st: Record<string, unknown> = {};
  for (const s of ["Active", "Coming Soon", "Active Under Contract", "Pending", "Hold", "Withdrawn"]) st[s] = await count(`StandardStatus eq '${s}' and ${area}`);
  const year = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  st.closedYear = await count(`StandardStatus eq 'Closed' and CloseDate ge ${year} and ${area}`);
  show("our area by status", st);
  const ty: Record<string, unknown> = {};
  for (const t of ["Residential", "Residential Lease", "Residential Income", "Land", "Commercial Sale", "Commercial Lease", "Business Opportunity"]) ty[t] = await count(`StandardStatus eq 'Active' and PropertyType eq '${t}' and ${area}`);
  show("our area by type", ty);
  const t0 = Date.now();
  const page = await get("page", `${f(`StandardStatus in ('Active','Pending') and ${area}`)}&$orderby=RFModificationTimestamp asc&$top=200&$expand=Media`);
  if (page) {
    const v: Record<string, unknown>[] = page.value;
    show("200 with photos", { n: v.length, ms: Date.now() - t0, mb: +(JSON.stringify(page).length / 1e6).toFixed(1), next: !!page["@odata.nextLink"], sorted: v.every((x, i) => !i || String(x.RFModificationTimestamp) >= String(v[i - 1].RFModificationTimestamp)) });
    const has = ["ListPrice", "Latitude", "City", "PostalCity", "SubdivisionName", "CityRegion", "AttributionContact", "ListOfficePhone", "ListAgentDirectPhone", "ListAgentEmail", "ListOfficeEmail", "TaxAnnualAmount", "AssociationFee", "AssociationFeeFrequency", "LivingArea", "LotSizeSquareFeet", "YearBuilt", "OnMarketDate", "ListingContractDate", "PublicRemarks", "ListOfficeName", "UnitNumber", "OriginalListPrice"];
    show("filled in, of 200", Object.fromEntries(has.map((k) => [k, v.filter((x) => x[k] != null && x[k] !== "" && x[k] !== 0).length])));
    const tally = (k: string) => { const o: Record<string, number> = {}; for (const x of v) { const q = Array.isArray(x[k]) ? `[${(x[k] as unknown[]).length}]` : String(x[k]); o[q] = (o[q] || 0) + 1; } return o; };
    for (const k of ["PropertySubType", "FeedTypes", "AssociationFeeFrequency", "InternetAddressDisplayYN", "InternetEntireListingDisplayYN", "City"]) show(k, tally(k));
    show("key shape", v.slice(0, 2).map((x) => [String(x.ListingKey).replace(/\d/g, "9"), String(x.ListingId).replace(/\d/g, "9"), typeof x.Latitude, Array.isArray(x.Appliances)]));
    const media = v.flatMap((x) => (x.Media as Record<string, unknown>[]) || []);
    const mt: Record<string, number> = {}; for (const m of media) { const q = [m.MediaCategory, m.MediaType, m.MediaStatus, JSON.stringify(m.Permission), m.ImageSizeDescription].join("|"); mt[q] = (mt[q] || 0) + 1; }
    show("photos", { total: media.length, kinds: mt });
  }
  const sold = await get("sold", `${f(`StandardStatus eq 'Closed' and CloseDate ge ${year} and ${area}`)}&$top=20`);
  if (sold) show("sold has", Object.fromEntries(["ClosePrice", "CloseDate", "BuyerOfficeName", "PhotosCount"].map((k) => [k, sold.value.filter((x: Record<string, unknown>) => x[k]).length])));
}
// Never fail a build over this.
main().catch((e) => show("error", (e as Error).message)).finally(() => process.exit(0));

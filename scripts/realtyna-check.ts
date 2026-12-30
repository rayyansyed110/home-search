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
  const first = await get("sample", "$top=2&$expand=Media&$count=true");
  if (first) {
    const r = first.value?.[0] || {};
    show("total", first["@odata.count"]);
    show("fields", Object.keys(r).filter((k) => r[k] != null && k !== "Media").join(","));
    const safe = ["OriginatingSystemName", "StandardStatus", "MlsStatus", "PropertyType", "PropertySubType", "CountyOrParish", "City", "ModificationTimestamp", "RFModificationTimestamp", "InternetEntireListingDisplayYN", "InternetAddressDisplayYN", "PhotosCount", "PhotosChangeTimestamp", "PermissionTo", "FeedTypes"];
    show("examples", (first.value || []).map((x: Record<string, unknown>) => Object.fromEntries(safe.map((k) => [k, x[k]]))));
    const m = r.Media?.[0];
    if (m) {
      show("photo fields", Object.keys(m).join(","));
      const u = new URL(m.MediaURL);
      show("photo link", { host: u.host, signed: [...u.searchParams.keys()] });
      const p = await fetch(m.MediaURL); show("photo loads", `${p.status} ${p.headers.get("content-type")} ${p.headers.get("cache-control")}`);
    }
  }
  for (const s of ["StandardStatus eq 'Active'", "StandardStatus eq 'Active' and CountyOrParish eq 'Queens'", "StandardStatus eq 'Pending'", "StandardStatus eq 'Closed'", "OriginatingSystemName eq 'onekey'"]) {
    const r = await get(s, `${f(s)}&$top=1&$count=true&$select=ListingKey,StandardStatus,CountyOrParish,OriginatingSystemName`);
    if (r) show(s, r["@odata.count"] ?? `no count, ${r.value?.length} returned`);
  }
  const newest = await get("newest", "$orderby=RFModificationTimestamp desc&$top=1&$select=ListingKey,RFModificationTimestamp,ModificationTimestamp");
  if (newest) show("newest change", newest.value?.[0]?.RFModificationTimestamp);
}
// Never fail a build over this.
main().catch((e) => show("error", (e as Error).message)).finally(() => process.exit(0));

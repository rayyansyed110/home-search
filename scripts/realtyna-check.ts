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
  const tally = (v: Record<string, unknown>[], k: string, n = 40) => { const o: Record<string, number> = {}; for (const x of v) o[String(x[k])] = (o[String(x[k])] || 0) + 1; return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n)); };
  const all: Record<string, unknown>[] = [];
  for (let i = 0; i < 40; i++) {
    const r = await get(`page ${i}`, `${f("StandardStatus eq 'Active'")}&$orderby=ListingKey&$top=200&$skip=${i * 690}&$select=ListingKey,CountyOrParish,City,StateOrProvince,PostalCode`);
    if (!r) break;
    all.push(...r.value);
  }
  show("looked at", all.length);
  show("counties", tally(all, "CountyOrParish", 60));
  show("states", tally(all, "StateOrProvince"));
  const zip = (a: number, b: number) => all.filter((x) => +String(x.PostalCode).slice(0, 5) >= a && +String(x.PostalCode).slice(0, 5) <= b);
  for (const [n, a, b] of [["manhattan", 10001, 10282], ["bronx", 10451, 10475], ["brooklyn", 11201, 11256], ["queens", 11351, 11697], ["nassau", 11501, 11599], ["staten", 10301, 10314]] as const) { const z = zip(a, b); show(n, { n: z.length, county: tally(z, "CountyOrParish", 5), city: tally(z, "City", 8) }); }
  const recent = await get("recent", `${f("StandardStatus eq 'Active' and CountyOrParish eq 'Queens' and PropertyType eq 'Residential'")}&$orderby=RFModificationTimestamp desc&$top=60`);
  if (recent) {
    const v: Record<string, unknown>[] = recent.value;
    show("every field", [...new Set(v.flatMap((x) => Object.keys(x).filter((k) => x[k] != null)))].sort().join(","));
    for (const k of ["City", "SubdivisionName", "MLSAreaMajor", "MLSAreaMinor", "Township", "PostalCity", "CityRegion", "ListingAgreement", "Disclaimer"]) show(k, tally(v, k, 15));
  }
}
// Never fail a build over this.
main().catch((e) => show("error", (e as Error).message)).finally(() => process.exit(0));

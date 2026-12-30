/** A light brake on scraping (MLS Grid rule 29). Counts per server instance; add Vercel's firewall rules for a hard limit. */
const hits = new Map<string, { n: number; until: number }>();
export function limited(req: Request, name: string, perMinute: number) {
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  const key = `${name}:${ip}`, now = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = hits.get(key);
  if (!h || h.until < now) { hits.set(key, { n: 1, until: now + 6e4 }); return false; }
  return ++h.n > perMinute;
}

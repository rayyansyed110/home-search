/**
 * Brings in the MLS homes. On Vercel it runs in the build, but only until the first import is finished. After that the
 * scheduled sync takes over. It never fails a build: whatever is left is picked up next time.
 */
import "dotenv/config";

(async () => {
  const { syncMls, configured, isLive } = await import("../src/lib/mls");
  const { deleteSamples } = await import("../src/lib/samples");
  const { db, schema } = await import("../src/db");
  if (!configured()) return console.log("[mls] Not connected. The site shows sample homes.");
  if (isLive()) await deleteSamples();
  const done = async () => !!(await db.query.syncState.findFirst())?.caughtUpAt;
  if ((await done()) && !process.argv.includes("--now")) return console.log("[mls] Already imported.");
  const end = Date.now() + 20 * 6e4;
  while (Date.now() < end) {
    const r = await syncMls({ maxSeconds: 240, log: true });
    console.log("[mls]", JSON.stringify(r));
    if (r.status !== "more") break;
  }
  const { sql } = await import("drizzle-orm");
  const t = await db.execute(sql`select status, mode, count(*)::int n from ${schema.listings} where not is_sample group by 1, 2 order by 3 desc`);
  const size = await db.execute(sql`select pg_size_pretty(pg_database_size(current_database())) size, (select count(*)::int from photos) photos, (select count(*)::int from listings where not is_sample and neighborhood is null) unnamed, (select count(*)::int from listings where not is_sample and lat is null) unmapped`);
  console.log("[mls] in the database:", JSON.stringify(t.rows), JSON.stringify(size.rows[0]));
})().catch((e) => console.error("[mls] import stopped:", e.message)).finally(() => process.exit(0));

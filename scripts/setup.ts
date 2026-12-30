/**
 * Runs on every deploy, after the tables are created. Safe to repeat.
 *  - makes the first admin. Either ADMIN_EMAIL and ADMIN_PASSWORD together, or ADMIN_EMAIL alone for someone who
 *    already signed up on the site: their account becomes the admin and keeps its password.
 *    Remove both settings afterwards.
 *  - fills an empty site with sample homes until the MLS feed is connected
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

(async () => {
  const { db, schema } = await import("../src/db");
  const { users, sessions, leads } = schema;
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase(), pw = process.env.ADMIN_PASSWORD || "";
  if (email && !pw) {
    const [u] = await db.update(users).set({ role: "ADMIN" }).where(eq(users.email, email)).returning({ id: users.id });
    if (u) await db.delete(leads).where(eq(leads.userId, u.id));
    console.log(u ? `Admin ready: ${email}` : "ADMIN_EMAIL has no account on the site yet. Sign up first, then redeploy.");
  } else if (email && pw) {
    const old = await db.query.users.findFirst({ where: eq(users.email, email) });
    if (old?.role === "ADMIN") console.log("Admin already exists.");
    else if (pw.length < 10) console.log("ADMIN_PASSWORD needs at least 10 characters. No admin created.");
    else {
      const passwordHash = await bcrypt.hash(pw, 12);
      const [u] = await db.insert(users).values({ email, passwordHash, firstName: "Site", lastName: "Admin", role: "ADMIN" })
        .onConflictDoUpdate({ target: users.email, set: { passwordHash, role: "ADMIN" } }).returning();
      await db.delete(sessions).where(eq(sessions.userId, u.id)); // sign out whoever made that account first
      await db.delete(leads).where(eq(leads.userId, u.id));
      console.log(`Admin ready: ${email}`);
    }
  }
  if (!process.env.MLSGRID_TOKEN && !(await db.query.listings.findFirst({ columns: { id: true } }))) await (await import("./sample-data")).addSamples();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

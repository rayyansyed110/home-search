import { and, eq, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";

/** Clears the invented homes and people. Runs by itself when the real MLS feed starts. */
export async function deleteSamples() {
  const { leads, users, listings } = schema;
  const fake = await db.select({ userId: leads.userId }).from(leads).where(and(eq(leads.isSample, true), isNotNull(leads.userId)));
  await db.delete(leads).where(eq(leads.isSample, true));
  for (const f of fake) await db.delete(users).where(eq(users.id, f.userId!)); // their activity goes with them
  await db.delete(listings).where(eq(listings.isSample, true));
}

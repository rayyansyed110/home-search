import "server-only";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";

export async function savedIds(userId?: string) {
  if (!userId) return [];
  return (await db.select({ id: schema.favorites.listingId }).from(schema.favorites).where(eq(schema.favorites.userId, userId)).orderBy(desc(schema.favorites.createdAt))).map((r) => r.id);
}

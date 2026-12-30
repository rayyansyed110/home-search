import "server-only";
import { cookies, headers } from "next/headers";
import { db, schema } from "@/db";
import { getUser, VISITOR } from "./auth";

export type EventType = "VIEW" | "TIME" | "SEARCH" | "SAVE" | "UNSAVE" | "SAVE_SEARCH" | "INQUIRY" | "SIGNUP";

/**
 * Record something a visitor did. People who aren't signed in and whose browser sends
 * the "Global Privacy Control" signal are not tracked. Never throws: tracking must not break a page.
 */
export async function track(type: EventType, listingId?: string | null, data?: Record<string, unknown>) {
  try {
    const user = await getUser();
    if (user && user.role !== "BUYER") return null; // agents looking around are not leads
    if (!user && (await headers()).get("sec-gpc") === "1") return null;
    const jar = await cookies();
    let visitorId = jar.get(VISITOR)?.value;
    if (!visitorId) {
      visitorId = crypto.randomUUID();
      jar.set(VISITOR, visitorId, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 365 * 86400 });
    }
    await db.insert(schema.events).values({ visitorId, userId: user?.id, type, listingId, data });
    return visitorId;
  } catch (e) {
    console.error("[track]", e);
    return null;
  }
}

import { timingSafeEqual } from "crypto";
import { syncMls } from "@/lib/mlsgrid";

export const maxDuration = 300;

/** Vercel calls this on the schedule in vercel.json, with CRON_SECRET in the Authorization header. */
export async function GET(req: Request) {
  const want = Buffer.from(`Bearer ${process.env.CRON_SECRET || ""}`), got = Buffer.from(req.headers.get("authorization") || "");
  if (!process.env.CRON_SECRET || want.length !== got.length || !timingSafeEqual(want, got)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return Response.json(await syncMls());
  } catch (e) {
    console.error("[mls sync]", e);
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}

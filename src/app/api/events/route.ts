import { z } from "zod";
import { limited } from "@/lib/limit";
import { track } from "@/lib/track";

const body = z.object({ type: z.enum(["VIEW", "TIME", "SEARCH"]), listingId: z.string().max(40).optional(), search: z.record(z.string().max(20), z.string().max(200)).optional(), seconds: z.number().int().min(1).max(1800).optional() });

export async function POST(req: Request) {
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success || limited(req, "events", 120)) return new Response(null, { status: 204 });
  const { type, listingId, seconds, search } = p.data;
  if (type === "SEARCH" ? !search : !listingId) return new Response(null, { status: 204 });
  await track(type, listingId, type === "TIME" ? { seconds } : type === "SEARCH" ? search : undefined);
  return new Response(null, { status: 204 });
}

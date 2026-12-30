import { parseParams, searchListings } from "@/lib/search";
import { limited } from "@/lib/limit";
import { track } from "@/lib/track";

export async function GET(req: Request) {
  if (limited(req, "search", 60)) return Response.json({ error: "Too many searches. Please wait a minute." }, { status: 429 });
  const params = parseParams(Object.fromEntries(new URL(req.url).searchParams));
  const res = await searchListings(params);
  const { bbox, sort, ...filters } = params;
  if (!bbox) await track("SEARCH", null, { ...filters, results: res.total });
  return Response.json(res, { headers: { "Cache-Control": "private, no-store" } });
}

import { suggest } from "@/lib/search";
import { limited } from "@/lib/limit";

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 60);
  if (q.length < 2 || limited(req, "suggest", 120)) return Response.json([]);
  return Response.json(await suggest(q));
}

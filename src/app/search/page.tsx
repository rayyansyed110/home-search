import type { Metadata } from "next";
import { MlsNotice } from "@/components/chrome";
import { SearchView } from "@/components/SearchView";
import { getUser } from "@/lib/auth";
import { savedIds } from "@/lib/saved";
import { parseParams, searchListings } from "@/lib/search";

export const metadata: Metadata = { title: "Search homes" };

export default async function Search({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const params = parseParams(await searchParams);
  const user = await getUser();
  const [initial, saved] = await Promise.all([searchListings(params), savedIds(user?.id)]);
  const flat = Object.fromEntries(Object.entries(params).filter(([k, v]) => v != null && !(k === "mode" && v === "sale") && !(k === "sort" && v === "new")).map(([k, v]) => [k, String(v)]));
  // A new key when the header links change the search, so the page starts over with it.
  return <SearchView key={JSON.stringify(flat)} initial={JSON.parse(JSON.stringify(initial))} params={flat} savedIds={saved}><MlsNotice /></SearchView>;
}

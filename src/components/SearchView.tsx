"use client";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { saveSearch } from "@/app/actions/homes";
import { TYPES } from "@/lib/format";
import type { Card } from "@/lib/search";
import { HomeCard } from "./HomeCard";
import { SearchBox } from "./SearchBox";

const MapView = dynamic(() => import("./MapView"), { ssr: false });
type P = Record<string, string>;
const PAGE = 24;
const SALE = [200, 300, 400, 500, 600, 700, 800, 900, 1000, 1250, 1500, 2000, 3000].map((n) => n * 1000);
const RENT = [1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000, 8000];
const k = (n: number) => (n >= 1e6 ? `$${n / 1e6}M` : n >= 1e4 ? `$${n / 1000}K` : `$${n.toLocaleString("en-US")}`);
const clean = (p: P) => Object.fromEntries(Object.entries(p).filter(([, v]) => v));
const qs = (p: P) => new URLSearchParams(clean(p)).toString();

export function SearchView({ initial, params: first, savedIds, children }: { initial: { total: number; items: Card[] }; params: P; savedIds: string[]; children: React.ReactNode }) {
  const [p, setP] = useState<P>(first);
  const [data, setData] = useState(initial);
  const [state, setState] = useState<"ok" | "loading" | "error">("ok");
  const [shown, setShown] = useState(PAGE);
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "map">("list");
  const [more, setMore] = useState(false);
  const [tries, setTries] = useState(0);
  const [note, setNote] = useState("");
  const router = useRouter();
  const saved = useMemo(() => new Set(savedIds), [savedIds]);
  const started = useRef(false), list = useRef<HTMLDivElement>(null);
  const query = qs(p);
  const { bbox, sort, ...forFit } = p;

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      // Later searches are recorded by /api/search. This is the one they arrived with.
      if (query) navigator.sendBeacon("/api/events", new Blob([JSON.stringify({ type: "SEARCH", search: first })], { type: "application/json" }));
      return;
    }
    window.history.replaceState(null, "", `/search${query ? `?${query}` : ""}`);
    const c = new AbortController();
    setState("loading");
    setNote("");
    const t = setTimeout(() => fetch(`/api/search?${query}`, { signal: c.signal })
      .then(async (r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d) => { setData(d); setShown(PAGE); setState("ok"); list.current?.scrollTo({ top: 0 }); })
      .catch(() => { if (!c.signal.aborted) setState("error"); }), 200);
    return () => { clearTimeout(t); c.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, tries]);

  const set = (x: P) => setP((o) => clean({ ...o, ...x }) as P);
  const mode = p.mode || "sale", prices = mode === "rent" ? RENT : SALE;
  const types = (p.type || "").split(",").filter(Boolean);
  const extra = ["baths", "sqft", "fee", "days", "keyword", "pending"].filter((x) => p[x]).length + (types.length ? 1 : 0);

  async function save() {
    const name = [p.q || (p.bbox ? "Map area" : "All areas"), mode === "rent" ? "for rent" : mode === "sold" ? "sold" : "for sale", p.beds && `${p.beds}+ beds`, p.max && `under ${k(+p.max)}`].filter(Boolean).join(", ");
    const r = await saveSearch(name, query);
    if (r === "signin") router.push(`/register?next=${encodeURIComponent(`/search?${query}`)}`);
    else setNote(r === "saved" ? "Search saved to your account" : "You already have 30 saved searches. Delete one first.");
  }
  const select = "h-11 rounded-md border border-line bg-white px-2 text-[15px]";

  return (
    <div className="lg:grid lg:h-[calc(100dvh-4rem)] lg:grid-rows-[auto_1fr]">
      <div className="relative z-20 border-b border-line bg-white">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
          <div className="w-full sm:w-80"><SearchBox value={p.q || ""} onSearch={(q) => set({ q, bbox: "" })} /></div>
          <select aria-label="For sale, for rent or sold" className={select} value={mode} onChange={(e) => set({ mode: e.target.value === "sale" ? "" : e.target.value, min: "", max: "" })}>
            <option value="sale">For sale</option><option value="rent">For rent</option><option value="sold">Sold</option>
          </select>
          <select aria-label="Lowest price" className={select} value={p.min || ""} onChange={(e) => set({ min: e.target.value })}>
            <option value="">Min price</option>{prices.map((n) => <option key={n} value={n} disabled={!!p.max && n >= +p.max}>{k(n)}</option>)}
          </select>
          <select aria-label="Highest price" className={select} value={p.max || ""} onChange={(e) => set({ max: e.target.value })}>
            <option value="">Max price</option>{prices.map((n) => <option key={n} value={n} disabled={!!p.min && n <= +p.min}>{k(n)}</option>)}
          </select>
          <select aria-label="Bedrooms" className={select} value={p.beds || ""} onChange={(e) => set({ beds: e.target.value })}>
            <option value="">Any beds</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+ beds</option>)}
          </select>
          <button className={`${select} px-3 font-semibold`} aria-expanded={more} onClick={() => setMore(!more)}>More filters{extra ? ` (${extra})` : ""}</button>
          <button className="h-11 rounded-md bg-pine px-4 text-[15px] font-semibold text-white hover:bg-pine-dark" onClick={save}>Save search</button>
          <span role="status" className="text-sm font-medium text-pine">{note}</span>
        </div>
        {more && (
          <div className="grid gap-5 border-t border-line px-4 py-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
            <fieldset className="sm:col-span-2">
              <legend className="label">Home type</legend>
              <div className="flex flex-wrap gap-2">
                {TYPES.filter((t) => t !== "Other").map((t) => (
                  <button key={t} type="button" aria-pressed={types.includes(t)} onClick={() => set({ type: (types.includes(t) ? types.filter((x) => x !== t) : [...types, t]).join(",") })}
                    className={`min-h-10 rounded-md border px-3 text-sm font-semibold ${types.includes(t) ? "border-pine bg-pine text-white" : "border-line hover:border-ink"}`}>{t}</button>
                ))}
              </div>
            </fieldset>
            <label><span className="label">Bathrooms</span><select className="field" value={p.baths || ""} onChange={(e) => set({ baths: e.target.value })}><option value="">Any</option>{[1, 1.5, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+</option>)}</select></label>
            <label><span className="label">Size</span><select className="field" value={p.sqft || ""} onChange={(e) => set({ sqft: e.target.value })}><option value="">Any size</option>{[500, 750, 1000, 1500, 2000, 3000].map((n) => <option key={n} value={n}>{n.toLocaleString("en-US")}+ sq ft</option>)}</select></label>
            <label><span className="label">Monthly charges (co-op, condo)</span><select className="field" value={p.fee || ""} onChange={(e) => set({ fee: e.target.value })}><option value="">Any</option>{[500, 750, 1000, 1500].map((n) => <option key={n} value={n}>Up to ${n.toLocaleString("en-US")}</option>)}</select></label>
            <label><span className="label">{mode === "sold" ? "Sold in the last" : "Listed in the last"}</span><select className="field" value={p.days || ""} onChange={(e) => set({ days: e.target.value })}><option value="">Any time</option>{[1, 7, 14, 30, 90].map((n) => <option key={n} value={n}>{n} day{n > 1 ? "s" : ""}</option>)}</select></label>
            <form onSubmit={(e) => { e.preventDefault(); set({ keyword: String(new FormData(e.currentTarget).get("kw") || "").trim() }); }}>
              <label className="label" htmlFor="kw">Keyword</label>
              <input id="kw" name="kw" key={p.keyword} defaultValue={p.keyword} placeholder="Garage, elevator, garden" className="field" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (p.keyword || "")) set({ keyword: v }); }} />
            </form>
            <div className="flex items-end justify-between gap-3">
              {mode !== "sold" && <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-4 w-4" checked={p.pending === "1"} onChange={(e) => set({ pending: e.target.checked ? "1" : "" })} />Include pending</label>}
              <button className="link min-h-11" onClick={() => setP(clean({ q: p.q || "", mode: p.mode || "" }) as P)}>Clear filters</button>
            </div>
          </div>
        )}
      </div>

      <div className="min-h-0 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(420px,46%)]">
        <div className={`${view === "map" ? "block" : "hidden"} h-[calc(100dvh-17rem)] min-h-80 lg:block lg:h-full`}>
          <MapView items={data.items} active={hover} fitKey={qs(forFit)} bbox={p.bbox} onMove={(b) => set({ bbox: b })} />
        </div>
        <div ref={list} className={`${view === "list" ? "block" : "hidden"} px-4 py-5 sm:px-6 lg:block lg:overflow-y-auto`}>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">{p.q ? `Homes in ${p.q}` : p.bbox ? "Homes in this area" : "All homes"}</h1>
              <p className="text-[15px] text-muted" aria-live="polite">
                {state === "loading" ? "Updating…" : data.total > data.items.length ? `Showing ${data.items.length} of ${data.total.toLocaleString("en-US")} homes. Zoom in or add a filter to see the rest.` : `${data.total.toLocaleString("en-US")} home${data.total === 1 ? "" : "s"}`}
                {p.bbox && <> <button className="link" onClick={() => set({ bbox: "" })}>Clear map area</button></>}
              </p>
            </div>
            <select aria-label="Sort" className={select} value={p.sort || "new"} onChange={(e) => set({ sort: e.target.value === "new" ? "" : e.target.value })}>
              <option value="new">Newest</option><option value="low">Price, low to high</option><option value="high">Price, high to low</option><option value="sqft">Largest</option>
            </select>
          </div>
          {state === "error" && <p role="alert" className="mt-4 rounded-md bg-brick/10 px-4 py-3 font-medium text-brick-dark">The search didn&apos;t load. Check your connection and try again. <button className="underline" onClick={() => setTries(tries + 1)}>Try again</button></p>}
          {state !== "loading" && data.total === 0 ? (
            <div className="mt-8 rounded-lg bg-mist p-6"><p className="font-semibold">No homes match this search.</p><p className="mt-1 text-muted">Try a higher price, fewer filters or a wider map area.</p></div>
          ) : (
            <div className={`mt-5 grid gap-x-5 gap-y-8 sm:grid-cols-2 ${state === "loading" ? "opacity-50" : ""}`}>
              {data.items.slice(0, shown).map((h) => <HomeCard key={h.id} h={h} saved={saved.has(h.id)} onHover={setHover} />)}
            </div>
          )}
          {shown < data.items.length && <button className="btn-line mt-8 w-full" onClick={() => setShown(shown + PAGE)}>Show more homes</button>}
          <div className="mt-10">{children}</div>
        </div>
      </div>
      <button className="btn-pine fixed bottom-5 left-1/2 z-30 -translate-x-1/2 shadow-lg lg:hidden" onClick={() => { setView(view === "list" ? "map" : "list"); window.scrollTo(0, 0); }}>{view === "list" ? "Show map" : "Show list"}</button>
    </div>
  );
}

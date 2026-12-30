"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

type S = { kind: string; label: string; sub: string; slug?: string };

export function SearchBox({ value = "", onSearch, big }: { value?: string; onSearch?: (q: string) => void; big?: boolean }) {
  const [q, setQ] = useState(value);
  const [items, setItems] = useState<S[]>([]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const router = useRouter(), id = useId(), box = useRef<HTMLFormElement>(null);

  useEffect(() => setQ(value), [value]);
  useEffect(() => {
    if (q.trim().length < 2 || !open) { setItems([]); return; }
    const c = new AbortController();
    const t = setTimeout(() => fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { signal: c.signal }).then((r) => r.json()).then((x) => { setItems(x); setAt(-1); }).catch(() => {}), 150);
    return () => { clearTimeout(t); c.abort(); };
  }, [q, open]);

  function go(text: string, slug?: string) {
    setOpen(false);
    if (slug) return router.push(`/homes/${slug}`);
    setQ(text);
    if (onSearch) onSearch(text.trim());
    else router.push(`/search${text.trim() ? `?q=${encodeURIComponent(text.trim())}` : ""}`);
  }
  const show = open && items.length > 0;
  return (
    <form ref={box} role="search" className="relative w-full" onSubmit={(e) => { e.preventDefault(); const s = items[at]; if (s && show) go(s.label, s.slug); else go(q); }}
      onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <div className={`flex items-center rounded-lg border bg-white ${big ? "border-ink p-1.5" : "border-line"}`}>
        <input aria-label="Neighborhood, address, ZIP or MLS number" placeholder="Neighborhood, address or ZIP" autoComplete="off"
          role="combobox" aria-expanded={show} aria-controls={id} aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
          className={`min-w-0 flex-1 rounded-lg bg-transparent px-3 text-base outline-none placeholder:text-muted ${big ? "h-12 sm:text-lg" : "h-11"}`}
          value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            if (!show || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
            e.preventDefault();
            setAt((i) => (e.key === "ArrowDown" ? (i + 1) % items.length : (i <= 0 ? items.length : i) - 1));
          }} />
        <button className={big ? "btn-brick h-12" : "grid h-11 w-11 shrink-0 place-items-center text-pine"} aria-label="Search">
          {big ? "Search" : <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>}
        </button>
      </div>
      {show && (
        <ul id={id} role="listbox" className="absolute inset-x-0 top-full z-[1100] mt-1 overflow-hidden rounded-lg border border-line bg-white py-1 shadow-lg">
          {items.map((s, i) => (
            <li key={`${s.kind}${s.label}${s.sub}`} id={`${id}-${i}`} role="option" aria-selected={i === at}>
              <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => go(s.label, s.slug)} className={`flex w-full items-baseline gap-2 px-4 py-2.5 text-left ${i === at ? "bg-mist" : "hover:bg-mist"}`}>
                <span className="truncate font-medium">{s.label}</span><span className="shrink-0 text-sm text-muted">{s.sub || (s.kind === "ZIP" ? "ZIP code" : "")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

"use client";
import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import type { Card } from "@/lib/search";
import { money, shortMoney } from "@/lib/format";

const TILES = process.env.NEXT_PUBLIC_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const CREDIT = process.env.NEXT_PUBLIC_TILE_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default function MapView({ items, active, fitKey, bbox, onMove, single }: {
  items: Card[]; active?: string | null; fitKey: string; bbox?: string; onMove?: (bbox: string) => void; single?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null), L = useRef<typeof Leaflet | null>(null), layer = useRef<Leaflet.LayerGroup | null>(null);
  const pins = useRef(new Map<string, HTMLElement>()), quiet = useRef(true), fitted = useRef<string | null>(null), later = useRef<(() => void) | null>(null);
  const move = useRef(onMove);
  move.current = onMove;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dead = false;
    let watch: ResizeObserver | undefined;
    import("leaflet").then((mod) => {
      if (dead || !el.current) return;
      const l = (L.current = (mod as unknown as { default?: typeof Leaflet }).default ?? mod);
      const m = (map.current = l.map(el.current, { scrollWheelZoom: !single, zoomControl: true }).setView([40.72, -73.87], 11));
      l.tileLayer(TILES, { maxZoom: 19, attribution: CREDIT }).addTo(m);
      layer.current = l.layerGroup().addTo(m);
      m.on("moveend", () => {
        if (quiet.current || !el.current?.offsetWidth) return;
        const b = m.getBounds();
        move.current?.([b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map((n) => n.toFixed(5)).join(","));
      });
      // Resizing the window or showing the map on a phone is not the visitor moving it.
      watch = new ResizeObserver(() => { const was = quiet.current; quiet.current = true; m.invalidateSize({ animate: false }); if (el.current?.offsetWidth && later.current) { later.current(); later.current = null; } quiet.current = was; });
      watch.observe(el.current);
      setReady(true);
    });
    return () => { dead = true; watch?.disconnect(); map.current?.remove(); map.current = null; };
  }, [single]);

  useEffect(() => {
    const l = L.current, m = map.current, g = layer.current;
    if (!ready || !l || !m || !g) return;
    g.clearLayers();
    pins.current.clear();
    const spots = items.filter((h) => h.lat != null && h.lng != null);
    for (const h of spots) {
      const mk = l.marker([h.lat!, h.lng!], {
        icon: l.divIcon({ className: "", iconSize: [0, 0], html: `<span class="pin${h.status === "SOLD" ? " sold" : ""}">${shortMoney(h.soldPrice ?? h.price)}</span>` }),
        alt: `${money(h.price)}, ${h.address}`, keyboard: !single, interactive: !single,
      }).addTo(g);
      const node = mk.getElement()?.querySelector<HTMLElement>(".pin");
      if (node) pins.current.set(h.id, node);
      if (!single) mk.bindPopup(() => `<a class="pop" href="/homes/${encodeURIComponent(h.slug)}">${h.photo ? `<img src="${esc(h.photo)}" alt="" style="width:100%;height:130px;object-fit:cover">` : ""}<span style="display:block;padding:10px 12px"><b style="font-size:16px">${money(h.soldPrice ?? h.price)}</b><br>${esc([h.beds != null ? (h.beds ? `${h.beds} bd` : "Studio") : "", h.baths != null ? `${h.baths} ba` : ""].filter(Boolean).join(", "))}<br>${esc(h.address)}</span></a>`, { autoPan: false, closeButton: false });
    }
    if (fitted.current !== fitKey) {
      fitted.current = fitKey;
      const fit = () => {
        if (bbox) { const [s, w, n, e] = bbox.split(",").map(Number); m.fitBounds([[s, w], [n, e]], { animate: false }); }
        else if (spots.length) m.fitBounds(l.latLngBounds(spots.map((h) => [h.lat!, h.lng!])), { padding: [40, 40], maxZoom: 15, animate: false });
      };
      quiet.current = true;
      // On a phone the map starts hidden and has no size yet, so fit it when it is first shown.
      if (el.current?.offsetWidth) { later.current = null; m.invalidateSize({ animate: false }); fit(); } else later.current = fit;
      quiet.current = false;
    }
    // bbox only matters at the moment a new search is fitted
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, ready, fitKey, single]);

  useEffect(() => {
    for (const [id, n] of pins.current) { n.classList.toggle("on", id === active); if (n.parentElement) n.parentElement.style.zIndex = id === active ? "9999" : ""; }
  }, [active, items]);

  return <div ref={el} className="isolate h-full w-full" role="region" aria-label="Map of homes" />;
}

"use client";
import { useEffect } from "react";

/** Records that this home was viewed, then how long it was on screen (only while the tab is visible). */
export function TrackView({ listingId }: { listingId: string }) {
  useEffect(() => {
    const send = (data: object) => navigator.sendBeacon("/api/events", new Blob([JSON.stringify({ listingId, ...data })], { type: "application/json" }));
    const first = setTimeout(() => send({ type: "VIEW" }), 300);
    let since = document.visibilityState === "visible" ? Date.now() : 0;
    const flush = () => { const s = since ? Math.round((Date.now() - since) / 1000) : 0; since = 0; if (s >= 5) send({ type: "TIME", seconds: Math.min(s, 1800) }); };
    const vis = () => { if (document.visibilityState === "hidden") flush(); else since = Date.now(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearTimeout(first); document.removeEventListener("visibilitychange", vis); flush(); };
  }, [listingId]);
  return null;
}

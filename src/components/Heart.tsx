"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toggleFavorite } from "@/app/actions/homes";

export function Heart({ id, initial, className = "", label }: { id: string; initial: boolean; className?: string; label?: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function click() {
    if (busy) return;
    setBusy(true);
    setOn(!on);
    try {
      const r = await toggleFavorite(id);
      if (r === null) { setOn(false); router.push(`/register?next=${encodeURIComponent(location.pathname + location.search)}`); }
      else setOn(r);
    } catch { setOn(on); }
    setBusy(false);
  }
  return (
    <button type="button" onClick={click} aria-pressed={on} aria-label={label ? undefined : on ? "Remove from saved homes" : "Save this home"}
      className={`${label ? "btn-line" : "grid h-10 w-10 place-items-center rounded-full bg-white/95 shadow-sm hover:bg-white"} ${className}`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill={on ? "#b8432a" : "none"} stroke={on ? "#b8432a" : "#14211d"} strokeWidth="2" aria-hidden><path d="M12 20.5S3.5 15.4 3.5 9.3A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.7c0 6.1-8.5 11.2-8.5 11.2Z" /></svg>
      {label && (on ? "Saved" : "Save")}
    </button>
  );
}

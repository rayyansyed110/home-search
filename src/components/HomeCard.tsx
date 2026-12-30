import Link from "next/link";
import type { Card } from "@/lib/search";
import { money, num, STATUS } from "@/lib/format";
import { Heart } from "./Heart";

export function Facts({ h, className = "" }: { h: Pick<Card, "beds" | "baths" | "sqft">; className?: string }) {
  const parts = [h.beds != null && (h.beds === 0 ? "Studio" : `${h.beds} bed${h.beds === 1 ? "" : "s"}`), h.baths != null && `${h.baths} bath${h.baths === 1 ? "" : "s"}`, h.sqft && `${num(h.sqft)} sq ft`].filter(Boolean);
  return <p className={className}>{parts.join(", ")}</p>;
}

/** MLS Grid rule 10: no contact details or branding of ours on these cards. */
export function HomeCard({ h, saved, onHover }: { h: Card; saved: boolean; onHover?: (id: string | null) => void }) {
  return (
    <article className="group relative" {...(onHover && { onMouseEnter: () => onHover(h.id), onMouseLeave: () => onHover(null) })}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-sky">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {h.photo ? <img src={h.photo} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-sm text-muted">No photo yet</span>}
        <span className={`absolute left-3 top-3 rounded px-2 py-1 text-xs font-bold ${h.status === "ACTIVE" ? "bg-white text-pine" : h.status === "SOLD" ? "bg-ink text-white" : "bg-brick text-white"}`}>{STATUS[h.status]}</span>
      </div>
      <div className="pt-3">
        <p className="font-display text-xl font-bold tabular-nums">{money(h.soldPrice ?? h.price)}{h.mode === "rent" && <span className="text-base font-medium text-muted">/mo</span>}</p>
        <Facts h={h} className="text-[15px]" />
        <Link href={`/homes/${h.slug}`} className="block truncate text-[15px] text-muted after:absolute after:inset-0 group-hover:text-ink group-hover:underline">
          {h.address}{h.unit ? ` #${h.unit}` : ""}, {h.neighborhood || h.city}
        </Link>
        <p className="mt-1 truncate text-xs text-muted">{h.officeName}, MLS# {h.mlsNumber}</p>
      </div>
      <Heart id={h.id} initial={saved} className="absolute right-2 top-2 z-10" />
    </article>
  );
}

import { heat } from "@/lib/stages";
const LOOK = { Hot: "bg-brick text-white", Warm: "bg-[#f4d58a] text-ink", Cool: "bg-sky text-ink" };
export function Score({ n }: { n: number }) {
  const h = heat(n);
  return <span className={`inline-flex items-baseline gap-1.5 rounded px-2 py-1 text-sm font-bold tabular-nums ${LOOK[h]}`}>{n} <span className="font-semibold">{h}</span></span>;
}

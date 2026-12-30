"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";

export function Gallery({ photos, label }: { photos: { url: string; caption: string | null }[]; label: string }) {
  const [at, setAt] = useState(0);
  const dlg = useRef<HTMLDialogElement>(null);
  const n = photos.length;
  const go = (d: number) => setAt((i) => (i + d + n) % n);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (!dlg.current?.open) return; if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  if (!n) return <div className="grid aspect-[2/1] place-items-center rounded-lg bg-sky text-muted">No photos yet</div>;
  const alt = (i: number) => photos[i].caption || `${label}, photo ${i + 1}`;
  const open = (i: number) => { setAt(i); dlg.current?.showModal(); };
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-4 sm:grid-rows-2">
        {photos.slice(0, Math.min(n, 5)).map((p, i) => (
          <button key={p.url} onClick={() => open(i)} aria-label={`Open photo ${i + 1} of ${n}`}
            className={`relative overflow-hidden rounded-lg bg-sky ${i === 0 ? "aspect-[4/3] sm:col-span-2 sm:row-span-2" : `hidden aspect-[4/3] sm:block ${n === 4 && i === 3 ? "sm:col-span-2 sm:aspect-auto" : ""}`}`}>
            <img src={p.url} alt={alt(i)} className="absolute inset-0 h-full w-full object-cover" />
            {i === 0 && <span className="absolute bottom-3 left-3 rounded bg-white px-3 py-1.5 text-sm font-semibold">See all {n} photos</span>}
          </button>
        ))}
      </div>
      <dialog ref={dlg} className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink p-0 text-white backdrop:bg-ink" aria-label="Photos">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-4 py-3"><p className="text-sm">{at + 1} of {n}. {photos[at].caption}</p><button className="min-h-11 px-3 font-semibold" onClick={() => dlg.current?.close()}>Close</button></div>
          <img src={photos[at].url} alt={alt(at)} className="min-h-0 flex-1 object-contain" />
          <div className="flex justify-center gap-3 py-4"><button className="btn bg-white/15 hover:bg-white/25" onClick={() => go(-1)}>Previous</button><button className="btn bg-white/15 hover:bg-white/25" onClick={() => go(1)}>Next</button></div>
        </div>
      </dialog>
    </>
  );
}

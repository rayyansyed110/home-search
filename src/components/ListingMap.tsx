"use client";
import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { Card } from "@/lib/search";

const MapView = dynamic(() => import("./MapView"), { ssr: false });
export function ListingMap(p: { id: string; slug: string; lat: number; lng: number; price: number; soldPrice: number | null; status: string; address: string }) {
  const items = useMemo(() => [{ ...p, mode: "", mlsNumber: "", unit: null, city: "", neighborhood: null, zip: null, beds: null, baths: null, sqft: null, officeName: "", listedAt: "", photo: null } satisfies Card],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.id]);
  return <MapView items={items} fitKey={p.id} single />;
}

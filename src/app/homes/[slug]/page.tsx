import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { Footer, MlsNotice } from "@/components/chrome";
import { InquiryForm } from "@/components/forms";
import { Gallery } from "@/components/Gallery";
import { Heart } from "@/components/Heart";
import { Facts, HomeCard } from "@/components/HomeCard";
import { ListingMap } from "@/components/ListingMap";
import { TrackView } from "@/components/TrackView";
import { getUser } from "@/lib/auth";
import { date, daysSince, money, num, STATUS } from "@/lib/format";
import { savedIds } from "@/lib/saved";
import { getListing, similar } from "@/lib/search";

const load = cache(getListing);
type Props = { params: Promise<{ slug: string }> };
const title = (l: { address: string; unit: string | null }) => `${l.address}${l.unit ? ` #${l.unit}` : ""}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = await load((await params).slug);
  if (!l) return {};
  return {
    title: `${title(l)}, ${l.city}, ${l.state} ${l.zip ?? ""}`, description: `${money(l.soldPrice ?? l.price)}. ${l.type} in ${l.neighborhood || l.city}. MLS# ${l.mlsNumber}. Listed by ${l.officeName}.`,
    alternates: { canonical: `/homes/${l.slug}` }, robots: l.isSample ? { index: false } : undefined,
  };
}

export default async function HomePage({ params }: Props) {
  const { slug } = await params;
  const l = await load(slug);
  if (!l) notFound();
  if (l.slug !== slug) permanentRedirect(`/homes/${l.slug}`);
  const user = await getUser();
  const [more, saved] = await Promise.all([similar(l), savedIds(user?.id)]);
  const cut = l.status !== "SOLD" && l.originalPrice && l.originalPrice > l.price ? l.originalPrice - l.price : 0;
  const facts: [string, string | null][] = [
    ["Home type", l.type], ["Year built", l.yearBuilt ? String(l.yearBuilt) : null], ["Lot size", l.lotSqft ? `${num(l.lotSqft)} sq ft` : null],
    [l.type === "Co-op" ? "Monthly maintenance" : "Monthly charges", l.monthlyFee ? money(l.monthlyFee) : null], ["Property tax", l.annualTax ? `${money(l.annualTax)} a year` : null],
    ["Price per sq ft", l.sqft && l.mode === "sale" ? money((l.soldPrice ?? l.price) / l.sqft) : null],
    [l.status === "SOLD" ? "Sold" : "Listed", date(l.status === "SOLD" && l.soldAt ? l.soldAt : l.listedAt)], ["Days on market", l.status === "SOLD" ? null : String(daysSince(l.listedAt))],
  ];
  return (
    <>
      <TrackView listingId={l.id} />
      <div className="wrap py-6">
        <Gallery photos={l.photos} label={title(l)} />
        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-display text-4xl font-extrabold tabular-nums">{money(l.soldPrice ?? l.price)}{l.mode === "rent" && <span className="text-xl font-medium text-muted"> a month</span>}</p>
                {cut > 0 && <p className="text-[15px] font-semibold text-pine">Price cut by {money(cut)}</p>}
                {l.status === "SOLD" && l.soldPrice && <p className="text-[15px] text-muted">Listed for {money(l.price)}</p>}
                <h1 className="mt-2 text-xl font-semibold">{title(l)}, {l.city}, {l.state} {l.zip}</h1>
                <Facts h={l} className="text-lg" />
                <p className="text-muted">{[l.neighborhood, l.borough].filter((x, i, a) => x && a.indexOf(x) === i).join(", ")}</p>
              </div>
              <Heart id={l.id} initial={saved.includes(l.id)} label />
            </div>
            {/* Rule 22: brokerage, listing number, contact and status right beside the property information, at the same size. */}
            <p className="mt-4 rounded-lg bg-mist px-4 py-3">
              <b>{STATUS[l.status]}</b>. MLS# {l.mlsNumber}. Listed by {l.officeName}{l.agentName ? `, ${l.agentName}` : ""}{l.officeContact ? `, ${l.officeContact}` : ""}.
              {l.status === "SOLD" && l.buyerOfficeName && <> Buyer&apos;s brokerage: {l.buyerOfficeName}.</>}
            </p>
            {l.description && <section className="mt-8"><h2 className="text-2xl font-bold">About this home</h2><p className="mt-3 max-w-[68ch] whitespace-pre-line text-[17px] leading-relaxed">{l.description}</p></section>}
            <section className="mt-8">
              <h2 className="text-2xl font-bold">Facts</h2>
              <dl className="mt-3 grid gap-x-10 sm:grid-cols-2">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold tabular-nums">{v}</dd></div>)}</dl>
            </section>
            {l.features.length > 0 && <section className="mt-8"><h2 className="text-2xl font-bold">Features</h2><ul className="mt-3 grid list-inside list-disc gap-1.5 marker:text-pine sm:grid-cols-2">{l.features.map((f) => <li key={f}>{f}</li>)}</ul></section>}
            {l.lat != null && l.lng != null && <section className="mt-8"><h2 className="mb-3 text-2xl font-bold">Location</h2><div className="h-80 overflow-hidden rounded-lg"><ListingMap id={l.id} slug={l.slug} lat={l.lat} lng={l.lng} price={l.price} soldPrice={l.soldPrice} status={l.status} address={l.address} /></div></section>}
          </div>
          <aside id="contact"><div className="rounded-lg border border-line p-5 lg:sticky lg:top-6"><h2 className="mb-4 text-xl font-bold">{l.status === "SOLD" ? "Looking for something similar?" : "Interested in this home?"}</h2><InquiryForm listingId={l.id} me={user ? { name: `${user.firstName} ${user.lastName}`, email: user.email, phone: user.phone || "" } : null} /></div></aside>
        </div>
        {more.length > 0 && <section className="mt-14"><h2 className="mb-5 text-2xl font-bold">Similar homes</h2><div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">{more.map((h) => <HomeCard key={h.id} h={h} saved={saved.includes(h.id)} />)}</div></section>}
        <p className="mt-10"><Link className="link" href={`/search?q=${encodeURIComponent(l.neighborhood || l.city)}${l.mode === "rent" ? "&mode=rent" : ""}`}>More homes in {l.neighborhood || l.city}</Link></p>
        <div className="mt-10"><MlsNotice /></div>
      </div>
      <Footer />
    </>
  );
}

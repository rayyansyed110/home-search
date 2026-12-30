import Link from "next/link";
import { Footer, MlsNotice } from "@/components/chrome";
import { HomeCard } from "@/components/HomeCard";
import { Rowhouses } from "@/components/Rowhouses";
import { SearchBox } from "@/components/SearchBox";
import { getUser } from "@/lib/auth";
import { shortMoney } from "@/lib/format";
import { savedIds } from "@/lib/saved";
import { neighborhoods, newestCards } from "@/lib/search";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getUser();
  const [homes, areas, saved] = await Promise.all([newestCards(8), neighborhoods(12), savedIds(user?.id)]);
  return (
    <>
      <section className="relative bg-sky">
        <div className="wrap pb-44 pt-14 sm:pb-64 sm:pt-20">
          <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">Find your place in the five boroughs and beyond</h1>
          <div className="mt-8 max-w-2xl"><SearchBox big /></div>
          <p className="mt-4 text-[15px]">Or start with <Link className="link" href="/search?type=Co-op&max=400000">co-ops under $400K</Link>, <Link className="link" href="/search?type=Multi-family">multi-family homes</Link> or <Link className="link" href="/search?mode=rent">rentals</Link>.</p>
        </div>
        <Rowhouses />
      </section>
      <section className="wrap pt-14">
        <div className="mb-6 flex items-baseline justify-between gap-4"><h2 className="text-2xl font-bold sm:text-3xl">Just listed</h2><Link className="link" href="/search">See all homes</Link></div>
        <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">{homes.map((h) => <HomeCard key={h.id} h={h} saved={saved.includes(h.id)} />)}</div>
      </section>
      <section className="wrap pt-16">
        <h2 className="mb-4 text-2xl font-bold sm:text-3xl">Browse by neighborhood</h2>
        <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {areas.map((a) => (
            <li key={`${a.name}${a.borough}`} className="border-b border-line">
              <Link href={`/search?q=${encodeURIComponent(a.name)}`} className="group flex items-baseline justify-between gap-3 py-3.5">
                <span><span className="font-display text-lg font-semibold group-hover:underline">{a.name}</span> <span className="text-sm text-muted">{a.borough}</span></span>
                <span className="shrink-0 text-sm tabular-nums text-muted">{a.count} home{a.count === 1 ? "" : "s"}, median {shortMoney(a.median)}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-12"><MlsNotice /></div>
      </section>
      <Footer />
    </>
  );
}

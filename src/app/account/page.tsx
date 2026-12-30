import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { deleteSearch } from "@/app/actions/homes";
import { Footer, MlsNotice } from "@/components/chrome";
import { HomeCard } from "@/components/HomeCard";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { date } from "@/lib/format";
import { savedIds } from "@/lib/saved";
import { cardsByIds } from "@/lib/search";

export const metadata = { title: "Saved homes and searches" };

export default async function Account() {
  const user = await requireUser("/account");
  const s = schema.savedSearches, q = schema.inquiries;
  const [homes, searches, asked] = await Promise.all([
    savedIds(user.id).then(cardsByIds), db.select().from(s).where(eq(s.userId, user.id)).orderBy(desc(s.createdAt)),
    db.select().from(q).where(eq(q.userId, user.id)).orderBy(desc(q.createdAt)).limit(20),
  ]);
  return (
    <>
      <div className="wrap py-10">
        <h1 className="text-3xl font-bold">{user.firstName}&apos;s homes</h1>
        <section className="mt-8">
          <h2 className="mb-4 text-xl font-bold">Saved homes</h2>
          {homes.length ? <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">{homes.map((h) => <HomeCard key={h.id} h={h} saved />)}</div>
            : <p className="text-muted">Tap the heart on any home to keep it here. <Link className="link" href="/search">Search homes</Link></p>}
        </section>
        <section className="mt-12 max-w-2xl">
          <h2 className="mb-2 text-xl font-bold">Saved searches</h2>
          {searches.length ? <ul>{searches.map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-4 border-b border-line py-3"><Link className="link" href={`/search?${x.query}`}>{x.name}</Link>
              <form action={deleteSearch}><input type="hidden" name="id" value={x.id} /><button className="min-h-11 text-sm text-muted hover:text-ink hover:underline" aria-label={`Delete ${x.name}`}>Delete</button></form></li>))}</ul>
            : <p className="text-muted">Set your filters on the search page, then choose Save search.</p>}
        </section>
        {asked.length > 0 && <section className="mt-12 max-w-2xl"><h2 className="mb-2 text-xl font-bold">Your requests</h2><ul>{asked.map((x) => <li key={x.id} className="border-b border-line py-3">{x.kind === "TOUR" ? "Tour" : "Question"}, {x.listingLabel}<span className="block text-sm text-muted">Sent {date(x.createdAt)}</span></li>)}</ul></section>}
        {homes.length > 0 && <div className="mt-12"><MlsNotice /></div>}
      </div>
      <Footer />
    </>
  );
}

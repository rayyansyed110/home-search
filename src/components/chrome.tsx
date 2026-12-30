import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { getUser } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { dataStatus } from "@/lib/search";
import { site } from "@/lib/site";

export async function Header() {
  const [user, { sample }] = await Promise.all([getUser(), dataStatus()]);
  const item = "flex min-h-11 items-center hover:underline underline-offset-4";
  return (
    <>
      {sample && <p className="bg-ink px-4 py-1.5 text-center text-sm text-white">Preview with invented sample homes. None of these are real listings.</p>}
      <header className="border-b border-line bg-white">
        <div className="flex min-h-16 flex-wrap items-center gap-x-6 px-4 sm:px-6">
          <Link href="/" className="mr-auto flex items-center gap-2.5 py-2">
            <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden><path d="M2 30V13l7-6 7 6v17z" fill="#b8432a" /><path d="M16 30V9l7-7 7 7v21z" fill="#0f4c3a" /><path d="M7 18h4v5H7zM21 13h4v5h-4zM21 22h4v8h-4z" fill="#fff" /></svg>
            <span className="leading-tight"><span className="block font-display text-lg font-bold">{site.name}</span><span className="block text-xs text-muted">{site.brokerage}</span></span>
          </Link>
          <nav className="flex w-full items-center gap-5 text-[15px] font-semibold sm:w-auto" aria-label="Main">
            <Link className={item} href="/search">Buy</Link>
            <Link className={item} href="/search?mode=rent">Rent</Link>
            <Link className={item} href="/search?mode=sold">Sold</Link>
            <span className="ml-auto flex items-center gap-5 sm:ml-0">
              {user && user.role !== "BUYER" && <Link className={item} href="/crm">Leads</Link>}
              {user ? <><Link className={item} href="/account">Saved</Link><form action={logout}><button className={item}>Sign out</button></form></> : <Link className={item} href="/login">Sign in</Link>}
            </span>
          </nav>
        </div>
      </header>
    </>
  );
}

/** The notices MLS Grid rules 13, 23, 24 and 29 ask for, next to the listings. */
export async function MlsNotice() {
  const { asOf, sample } = await dataStatus();
  if (sample) return <p className="text-sm text-muted">These homes are invented samples. The OneKey MLS credit and required notices appear here once the real feed is connected.</p>;
  return (
    <div className="space-y-2 text-sm leading-relaxed text-muted">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {site.mlsLogoUrl && <img src={site.mlsLogoUrl} alt="OneKey MLS, distributed by MLS Grid" className="h-8 w-auto" />}
      <p>Listings courtesy of OneKey® MLS as distributed by MLS GRID. Based on information submitted to the MLS GRID as of {asOf ? dateTime(asOf) : "the last update"}. All data is obtained from various sources and may not have been verified by the broker or MLS GRID. Information should be independently reviewed for accuracy. Properties may or may not be listed by {site.brokerage}. Properties displayed may be listed or sold by various participants in the MLS.</p>
      <p>IDX information is provided for consumers&apos; personal, noncommercial use and may only be used to identify properties they may be interested in buying. It is deemed reliable but is not guaranteed by MLS GRID, and may be subject to an end user license agreement set by the MLS. Copying listings from this site by automated means is prohibited.</p>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-mist">
      <div className="wrap flex flex-wrap justify-between gap-8 py-10 text-[15px]">
        <div>
          <p className="font-display text-lg font-bold">{site.brokerage}</p>
          {[site.brokerageAddress, site.phone, site.email].filter(Boolean).map((x) => <p key={x} className="text-muted">{x}</p>)}
        </div>
        <nav className="grid gap-1 sm:grid-flow-col sm:gap-6" aria-label="Footer">
          <Link className="link" href="/legal#privacy">Privacy</Link>
          <Link className="link" href="/legal#dmca">Copyright notices</Link>
          {site.fairHousingUrl && <a className="link" href={site.fairHousingUrl}>NYS Fair Housing Notice</a>}
          {site.sopUrl && <a className="link" href={site.sopUrl}>Standard Operating Procedures</a>}
        </nav>
      </div>
    </footer>
  );
}

export function FormPage({ title, children }: { title: string; children: React.ReactNode }) {
  return <><div className="mx-auto w-full max-w-md px-4 py-12"><h1 className="mb-6 text-3xl font-bold">{title}</h1>{children}</div><Footer /></>;
}

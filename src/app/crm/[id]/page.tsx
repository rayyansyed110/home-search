import Link from "next/link";
import { notFound } from "next/navigation";
import { LeadForm, NoteForm, RemoveLead } from "@/components/crm-forms";
import { Score } from "@/components/Score";
import { requireStaff } from "@/lib/auth";
import { ago, date, dateTime, money, shortMoney, STATUS } from "@/lib/format";
import { getLead, leadDetail, leadScore, PARTS, staff, type Part } from "@/lib/leads";
import { NOTE_KINDS } from "@/lib/stages";

const SOURCE: Record<string, string> = { SIGNUP: "Created an account", INQUIRY: "Asked about a home", MANUAL: "Added by hand" };
const searchText = (d: Record<string, unknown> | null) => {
  if (!d) return "all homes";
  const s = [d.q, d.type && String(d.type).replace(/,/g, " or "), d.beds && `${d.beds}+ beds`, d.min && `from ${shortMoney(Number(d.min))}`, d.max && `up to ${shortMoney(Number(d.max))}`, d.keyword && `"${d.keyword}"`, d.mode === "rent" && "for rent", d.mode === "sold" && "sold"].filter(Boolean);
  return s.length ? s.join(", ") : "all homes";
};

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff();
  const lead = await getLead((await params).id, me);
  if (!lead) notFound();
  const admin = me.role === "ADMIN";
  const [d, score, team] = await Promise.all([leadDetail(lead), leadScore(lead.id), admin ? staff() : null]);
  const DID: Record<string, string> = { VIEW: "Viewed", SAVE: "Saved", UNSAVE: "Removed from saved:", SEARCH: "Searched", SAVE_SEARCH: "Saved a search:", SIGNUP: "Created an account" };
  const timeline = [
    ...d.events.map((e) => ({ id: e.id, at: e.at, who: null as string | null, strong: false, text: <>{DID[e.type] || e.type} {e.type.includes("SEARCH") ? searchText(e.data) : e.type === "SIGNUP" ? "" : e.slug ? <Link className="link" href={`/homes/${e.slug}`}>{e.label}</Link> : "a home no longer listed"}</> })),
    ...d.inquiries.map((q) => ({ id: q.id, at: q.createdAt, who: null, strong: true, text: <><b>{q.kind === "TOUR" ? "Asked for a tour" : "Asked a question"}</b> about {q.listingLabel}{q.message && <span className="mt-1 block whitespace-pre-line rounded-md bg-white p-3">{q.message}</span>}</> })),
    ...d.notes.map((n) => ({ id: n.id, at: n.at, who: n.author, strong: n.kind !== "CHANGE", text: n.kind === "CHANGE" ? <>{n.body}</> : <><b>{NOTE_KINDS[n.kind as keyof typeof NOTE_KINDS]}</b><span className="block whitespace-pre-line">{n.body}</span></> })),
  ].sort((a, b) => +b.at - +a.at);
  const homes = (list: typeof d.saved, extra?: (i: number) => string) => (
    <ul>{list.map((h, i) => <li key={h.slug} className="border-b border-line py-2.5"><Link className="font-semibold hover:underline" href={`/homes/${h.slug}`}>{h.label}</Link><span className="block text-sm text-muted">{money(h.price)}{h.mode === "rent" ? "/mo" : ""}, {STATUS[h.status].toLowerCase()}{extra?.(i)}</span></li>)}</ul>
  );
  return (
    <>
      <Link className="link" href="/crm">Back to leads</Link>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2"><h1 className="text-3xl font-bold">{lead.name}</h1><Score n={score.score} /></div>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1"><a className="link" href={`mailto:${lead.email}`}>{lead.email}</a>{lead.phone && <a className="link" href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}>{lead.phone}</a>}<span className="text-muted">{SOURCE[lead.source]} {date(lead.createdAt)}</span></p>
      <p className="mt-1 text-sm text-muted">{d.account ? (d.account.marketingOptIn ? "Agreed to marketing email." : "Has not agreed to marketing email. Reply to their requests only.") : "No account, so no permission for marketing email on file."}</p>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-10">
          {d.wants && <section className="rounded-lg bg-pine-soft p-5"><h2 className="text-xl font-bold">Looking for</h2><p className="mt-1 text-lg">{d.wants.type === "Other" ? "Homes" : d.wants.type}{d.wants.beds ? `, around ${d.wants.beds} bed${d.wants.beds === 1 ? "" : "s"}` : ""}, {d.wants.low === d.wants.high ? shortMoney(d.wants.low) : `${shortMoney(d.wants.low)} to ${shortMoney(d.wants.high)}`}{d.wants.mode === "rent" ? " a month" : ""}</p><p className="text-sm text-muted">Based on {d.wants.n} home{d.wants.n === 1 ? "" : "s"} they viewed or saved</p></section>}
          <section><h2 className="mb-3 text-xl font-bold">Add a note</h2><NoteForm leadId={lead.id} /></section>
          <section>
            <h2 className="mb-3 text-xl font-bold">History</h2>
            {timeline.length ? <ol className="space-y-1">{timeline.map((t) => <li key={t.id} className={`flex flex-col gap-x-4 rounded-md px-3 py-2 sm:flex-row ${t.strong ? "bg-mist" : ""}`}><time className="w-28 shrink-0 text-sm leading-6 text-muted" dateTime={t.at.toISOString()} title={dateTime(t.at)}>{ago(t.at)}</time><div className="min-w-0 flex-1">{t.text}{t.who && <span className="block text-sm text-muted">{t.who}</span>}</div></li>)}</ol> : <p className="text-muted">Nothing yet.</p>}
          </section>
        </div>
        <aside className="space-y-8">
          <div className="rounded-lg border border-line p-5"><LeadForm lead={lead} agents={team} /></div>
          <section>
            <h2 className="mb-2 text-lg font-bold">Why this score</h2>
            <dl>{(Object.keys(PARTS) as Part[]).map((k) => <div key={k} className="flex justify-between gap-4 border-b border-line py-2 text-sm"><dt>{PARTS[k].label}</dt><dd className="shrink-0 font-semibold tabular-nums">{Math.round(score[k])} <span className="font-normal text-muted">of {PARTS[k].max}</span></dd></div>)}</dl>
            <p className="mt-2 text-sm text-muted">Points fade by half every two weeks without activity.</p>
          </section>
          {d.top.length > 0 && <section><h2 className="mb-1 text-lg font-bold">Most viewed</h2>{homes(d.top, (i) => `, ${d.top[i].views} view${d.top[i].views === 1 ? "" : "s"}${d.top[i].seconds >= 60 ? `, ${Math.round(d.top[i].seconds / 60)} min` : ""}`)}</section>}
          {d.saved.length > 0 && <section><h2 className="mb-1 text-lg font-bold">Saved homes</h2>{homes(d.saved)}</section>}
          {admin && <RemoveLead id={lead.id} email={lead.email} />}
        </aside>
      </div>
    </>
  );
}

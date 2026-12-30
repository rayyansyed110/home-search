import Link from "next/link";
import { AddLead } from "@/components/crm-forms";
import { Score } from "@/components/Score";
import { requireStaff } from "@/lib/auth";
import { ago, day } from "@/lib/format";
import { listLeads, PARTS, staff, VIEWS, type LeadRow, type Part, type View } from "@/lib/leads";
import { STAGES, today } from "@/lib/stages";

const NAMES: Record<View, string> = { all: "All", hot: "Hot", new: "New", due: "Follow up now", unassigned: "No agent" };
const why = (r: LeadRow) => {
  const top = (Object.keys(PARTS) as Part[]).filter((k) => r[k] >= 1).sort((a, b) => r[b] - r[a]).slice(0, 2).map((k) => PARTS[k].label);
  return top.length ? top.join(", ") : r.last_at ? "Little recent activity" : "No activity on the site yet";
};

export default async function Leads({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireStaff(), p = await searchParams;
  const view = (VIEWS as readonly string[]).includes(String(p.view)) ? (p.view as View) : "all";
  const admin = me.role === "ADMIN";
  const [{ rows, counts, limit }, team] = await Promise.all([listLeads(me, { view, q: String(p.q || ""), stage: p.stage, agent: admin ? p.agent : undefined }), admin ? staff() : []]);
  const keep = (v: View) => `/crm?${new URLSearchParams(Object.entries({ ...p, view: v }).filter((e) => !!e[1]) as [string, string][])}`;
  return (
    <>
      <h1 className="text-3xl font-bold">{admin ? "All leads" : "Your leads"}</h1>
      <nav className="mt-5 flex flex-wrap gap-2" aria-label="Lead lists">
        {VIEWS.filter((v) => admin || v !== "unassigned").map((v) => (
          <Link key={v} href={keep(v)} aria-current={v === view ? "page" : undefined} className={`flex min-h-10 items-center gap-2 rounded-md border px-3 text-[15px] font-semibold ${v === view ? "border-pine bg-pine text-white" : "border-line hover:border-ink"}`}>{NAMES[v]} <span className="tabular-nums opacity-75">{counts[v]}</span></Link>
        ))}
      </nav>
      <form className="mt-4 flex flex-wrap gap-2" role="search">
        <input type="hidden" name="view" value={view} />
        <input name="q" defaultValue={p.q} aria-label="Name, email or phone" placeholder="Name, email or phone" className="field sm:!w-64" />
        <select name="stage" defaultValue={p.stage || ""} aria-label="Stage" className="field !w-auto"><option value="">Any stage</option>{Object.entries(STAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        {admin && <select name="agent" defaultValue={p.agent || ""} aria-label="Agent" className="field !w-auto"><option value="">Any agent</option>{team.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}
        <button className="btn-line">Filter</button>
      </form>
      {rows.length ? (
        <div className="mt-6 overflow-hidden rounded-lg border border-line">
          <div className="hidden grid-cols-[7rem_minmax(0,2fr)_minmax(0,2fr)_7rem_minmax(0,1fr)_7rem] gap-4 bg-mist px-4 py-2.5 text-sm font-semibold text-muted lg:grid"><span>Score</span><span>Name</span><span>Why</span><span>Stage</span><span>Agent</span><span>Last active</span></div>
          <ul>
            {rows.map((r) => (
              <li key={r.id} className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 border-t border-line px-4 py-3.5 hover:bg-mist lg:grid-cols-[7rem_minmax(0,2fr)_minmax(0,2fr)_7rem_minmax(0,1fr)_7rem] lg:items-center">
                <span><Score n={r.score} /></span>
                <span className="min-w-0"><Link href={`/crm/${r.id}`} className="block truncate font-semibold after:absolute after:inset-0">{r.name}</Link><span className="block truncate text-sm text-muted">{r.email}</span></span>
                <span className="col-span-2 text-sm lg:col-span-1">{why(r)}</span>
                <span className="text-sm font-semibold">{STAGES[r.stage]}</span>
                <span className="min-w-0 truncate text-sm">{r.agent || <span className="text-muted">No agent</span>}</span>
                <span className="col-span-2 text-sm text-muted lg:col-span-1">{r.last_at ? ago(r.last_at) : "Never"}{r.follow_up_on && <span className={`block ${r.follow_up_on <= today() ? "font-semibold text-brick" : ""}`}>Follow up {day(r.follow_up_on)}</span>}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : <p className="mt-6 rounded-lg bg-mist p-6">{counts.all ? "No leads match. Try another list or clear the filters." : admin ? "No leads yet. People appear here when they create an account or ask about a home." : "No leads are assigned to you yet."}</p>}
      {counts.shown > limit && <p className="mt-3 text-sm text-muted">Showing the top {limit} of {counts.shown}. Use the filters to narrow it down.</p>}
      <div className="mt-6"><AddLead /></div>
    </>
  );
}

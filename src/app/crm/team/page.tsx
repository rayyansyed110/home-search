import { AddStaff, RemoveStaff } from "@/components/crm-forms";
import { requireStaff } from "@/lib/auth";
import { staff } from "@/lib/leads";
export const metadata = { title: "Team" };
export default async function Team() {
  const me = await requireStaff(true), team = await staff();
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section><h1 className="mb-4 text-3xl font-bold">Team</h1>
        <ul>{team.map((t) => <li key={t.id} className="flex items-center justify-between gap-4 border-b border-line py-3"><span><b>{t.name}</b><span className="block text-sm text-muted">{t.email}, {t.role === "ADMIN" ? "admin" : "agent"}</span></span>{t.id === me.id ? <span className="text-sm text-muted">You</span> : <RemoveStaff email={t.email} name={t.name} />}</li>)}</ul></section>
      <section><h2 className="mb-4 text-xl font-bold">Give someone access</h2><p className="mb-4 text-muted">They first create a normal account on the site. Then enter their email here.</p><AddStaff /></section>
    </div>
  );
}

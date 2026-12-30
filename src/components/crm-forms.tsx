"use client";
import { useState } from "react";
import { addLead, addNote, removeLead, setRole, updateLead } from "@/app/actions/crm";
import { NOTE_KINDS, STAGES } from "@/lib/stages";
import { Message, useForm } from "./forms";

type Agent = { id: string; name: string };

export function LeadForm({ lead, agents }: { lead: { id: string; stage: string; followUpOn: string | null; phone: string | null; agentId: string | null }; agents: Agent[] | null }) {
  const f = useForm(updateLead);
  return (
    <form onSubmit={f.onSubmit} className="space-y-4">
      <input type="hidden" name="id" value={lead.id} />
      <label className="block"><span className="label">Stage</span><select name="stage" key={lead.stage} defaultValue={lead.stage} className="field">{Object.entries(STAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="block"><span className="label">Follow up on</span><input type="date" name="followUpOn" defaultValue={lead.followUpOn || ""} className="field" /></label>
      <label className="block"><span className="label">Phone</span><input type="tel" name="phone" defaultValue={lead.phone || ""} className="field" /></label>
      {agents && <label className="block"><span className="label">Agent</span><select name="agentId" defaultValue={lead.agentId || ""} className="field"><option value="">No one yet</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
      <Message s={f.state} />
      <button className="btn-pine w-full" disabled={f.pending}>{f.pending ? "Saving…" : "Save"}</button>
    </form>
  );
}

export function NoteForm({ leadId }: { leadId: string }) {
  const f = useForm(addNote);
  const [body, setBody] = useState("");
  return (
    <form onSubmit={(e) => { f.onSubmit(e); setBody(""); }} className="space-y-3">
      <input type="hidden" name="id" value={leadId} />
      <label className="block"><span className="label">What happened?</span><textarea name="body" rows={3} value={body} onChange={(e) => setBody(e.target.value)} className="field py-2" required maxLength={4000} /></label>
      <div className="flex gap-3">
        <select name="kind" aria-label="Kind of note" className="field !w-auto">{Object.entries(NOTE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn-pine" disabled={f.pending}>{f.pending ? "Adding…" : "Add"}</button>
      </div>
      {f.state?.error && <Message s={f.state} />}
    </form>
  );
}

export function AddLead() {
  const f = useForm(addLead);
  return (
    <details className="rounded-lg border border-line">
      <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold">Add a lead by hand</summary>
      <form onSubmit={f.onSubmit} className="grid gap-3 border-t border-line p-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <label><span className="label">Name</span><input name="name" required className="field" /></label>
        <label><span className="label">Email</span><input name="email" type="email" required className="field" /></label>
        <label><span className="label">Phone (optional)</span><input name="phone" type="tel" className="field" /></label>
        <button className="btn-pine" disabled={f.pending}>Add lead</button>
        <div className="sm:col-span-4"><Message s={f.state} /></div>
      </form>
    </details>
  );
}

export function RemoveLead({ id, email }: { id: string; email: string }) {
  const f = useForm(removeLead);
  return (
    <details>
      <summary className="min-h-11 cursor-pointer text-sm text-muted">Delete this person&apos;s data</summary>
      <form onSubmit={f.onSubmit} className="mt-2 space-y-3 rounded-lg border border-line p-4">
        <input type="hidden" name="id" value={id} />
        <p className="text-sm">This deletes their account, activity, requests and notes for good. Type <b>{email}</b> to confirm.</p>
        <input name="confirm" aria-label="Their email" autoComplete="off" className="field" />
        <Message s={f.state} />
        <button className="btn-brick w-full" disabled={f.pending}>Delete for good</button>
      </form>
    </details>
  );
}

export function AddStaff() {
  const f = useForm(setRole);
  return (
    <form onSubmit={f.onSubmit} className="space-y-3">
      <label className="block"><span className="label">Email of their account on this site</span><input name="email" type="email" required className="field" /></label>
      <label className="block"><span className="label">Role</span><select name="role" className="field"><option value="AGENT">Agent, sees their own leads</option><option value="ADMIN">Admin, sees and assigns everything</option></select></label>
      <Message s={f.state} />
      <button className="btn-pine" disabled={f.pending}>Give access</button>
    </form>
  );
}
export function RemoveStaff({ email, name }: { email: string; name: string }) {
  const f = useForm(setRole);
  return (
    <form onSubmit={(e) => { if (confirm(`Remove ${name}'s access? Their leads go back to unassigned.`)) f.onSubmit(e); else e.preventDefault(); }}>
      <input type="hidden" name="email" value={email} /><input type="hidden" name="role" value="BUYER" />
      <button className="min-h-11 text-sm text-muted hover:text-ink hover:underline" disabled={f.pending}>Remove access</button>
      {f.state?.error && <Message s={f.state} />}
    </form>
  );
}

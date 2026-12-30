"use client";
import Link from "next/link";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { forgotPassword, login, register, resetPassword, type FormState } from "@/app/actions/auth";
import { sendInquiry } from "@/app/actions/homes";

/** Runs a server action without wiping what the person typed when there's an error. */
export function useForm(action: (s: FormState, fd: FormData) => Promise<FormState>) {
  const [state, setState] = useState<FormState>();
  const [pending, start] = useTransition();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    start(async () => { const r = await action(undefined, fd); setState(r); });
  };
  return { state, pending, onSubmit };
}
export const Message = ({ s }: { s: FormState }) => (
  <p role="status" className={s?.error ? "rounded-md bg-brick/10 px-3 py-2 text-sm font-medium text-brick-dark" : s?.ok ? "rounded-md bg-pine-soft px-3 py-2 text-sm font-medium text-pine" : "hidden"}>{s?.error || s?.ok}</p>
);
function Field({ label, name, type = "text", hint, ...rest }: { label: ReactNode; name: string; type?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} className="field" {...rest} />
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function LoginForm({ next }: { next: string }) {
  const f = useForm(login);
  return (
    <form onSubmit={f.onSubmit} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <Message s={f.state} />
      <button className="btn-pine w-full" disabled={f.pending}>{f.pending ? "Signing in…" : "Sign in"}</button>
      <p className="flex justify-between text-sm"><Link className="link" href="/forgot-password">Forgot password</Link><Link className="link" href={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link></p>
    </form>
  );
}
export function RegisterForm({ next }: { next: string }) {
  const f = useForm(register);
  return (
    <form onSubmit={f.onSubmit} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" name="firstName" autoComplete="given-name" required />
        <Field label="Last name" name="lastName" autoComplete="family-name" required />
      </div>
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label={<>Phone <span className="font-normal text-muted">(optional)</span></>} name="phone" type="tel" autoComplete="tel" />
      <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters, with a letter and a number." />
      <label className="flex gap-2 text-sm"><input type="checkbox" name="marketing" className="mt-0.5 h-4 w-4" /> Email me about new homes and market news</label>
      <Message s={f.state} />
      <button className="btn-pine w-full" disabled={f.pending}>{f.pending ? "Creating account…" : "Create account"}</button>
      <p className="text-sm text-muted">We keep track of the homes you view and save so an agent can help you better. <Link className="link" href="/legal#privacy">How we use your information</Link></p>
      <p className="text-sm">Already have an account? <Link className="link" href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></p>
    </form>
  );
}
export function ForgotForm() {
  const f = useForm(forgotPassword);
  return (
    <form onSubmit={f.onSubmit} className="space-y-4">
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Message s={f.state} />
      <button className="btn-pine w-full" disabled={f.pending}>{f.pending ? "Sending…" : "Send reset link"}</button>
    </form>
  );
}
export function ResetForm({ token }: { token: string }) {
  const f = useForm(resetPassword);
  return (
    <form onSubmit={f.onSubmit} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      <Message s={f.state} />
      <button className="btn-pine w-full" disabled={f.pending}>{f.pending ? "Saving…" : "Save new password"}</button>
    </form>
  );
}

export function InquiryForm({ listingId, me }: { listingId: string; me: { name: string; email: string; phone: string } | null }) {
  const f = useForm(sendInquiry);
  const [kind, setKind] = useState<"TOUR" | "QUESTION">("TOUR");
  if (f.state?.ok) return <Message s={f.state} />;
  return (
    <form onSubmit={f.onSubmit} className="space-y-3">
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="kind" value={kind} />
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="grid grid-cols-2 rounded-md bg-mist p-1" role="group" aria-label="What do you need?">
        {([["TOUR", "Tour this home"], ["QUESTION", "Ask a question"]] as const).map(([k, t]) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-10 rounded text-sm font-semibold ${kind === k ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{t}</button>
        ))}
      </div>
      <Field label="Name" name="name" autoComplete="name" defaultValue={me?.name} required />
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={me?.email} required />
      <Field label={<>Phone <span className="font-normal text-muted">(optional)</span></>} name="phone" type="tel" autoComplete="tel" defaultValue={me?.phone} />
      <div>
        <label className="label" htmlFor="message">{kind === "TOUR" ? "Days and times that work" : "Your question"}</label>
        <textarea id="message" name="message" rows={3} className="field py-2" required={kind === "QUESTION"} />
      </div>
      <Message s={f.state} />
      <button className="btn-brick w-full" disabled={f.pending}>{f.pending ? "Sending…" : kind === "TOUR" ? "Request a tour" : "Send question"}</button>
    </form>
  );
}

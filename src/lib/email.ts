import "server-only";
import { site } from "./site";

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Sends through Resend, or prints to the log when no key is set. Returns whether it went out. */
export async function sendEmail(m: { to: string; subject: string; body: string; replyTo?: string }) {
  if (!process.env.RESEND_API_KEY) {
    console.log(`[email not set up] to=${m.to} subject="${m.subject}"\n${m.body}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM, to: m.to, reply_to: m.replyTo, subject: m.subject,
        html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#14211d;max-width:560px">${m.body}<p style="color:#55655f;font-size:13px;margin-top:28px">${esc(site.name)}, ${esc(site.brokerage)}</p></div>`,
      }),
    });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    return true;
  } catch (e) {
    console.error("[email failed]", m.subject, e);
    return false;
  }
}

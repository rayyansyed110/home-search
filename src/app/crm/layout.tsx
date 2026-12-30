import Link from "next/link";
import { requireStaff } from "@/lib/auth";
export const metadata = { title: "Leads", robots: { index: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  return (
    <div className="wrap py-8">
      {me.role === "ADMIN" && <nav className="mb-6 flex gap-6 font-semibold" aria-label="CRM"><Link className="link" href="/crm">Leads</Link><Link className="link" href="/crm/team">Team</Link></nav>}
      {children}
    </div>
  );
}

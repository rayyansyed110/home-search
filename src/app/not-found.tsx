import Link from "next/link";
export default function NotFound() {
  return <div className="mx-auto max-w-md px-4 py-24"><h1 className="text-3xl font-bold">This page isn&apos;t here</h1><p className="mt-3 text-muted">If you followed a link to a home, it may have been taken off the market.</p><Link className="btn-pine mt-6" href="/search">Search homes</Link></div>;
}

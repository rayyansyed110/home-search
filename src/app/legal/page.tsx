import { Footer } from "@/components/chrome";
import { site } from "@/lib/site";
export const metadata = { title: "Privacy and copyright notices" };

export default function Legal() {
  const p = "mt-3 leading-relaxed";
  return (
    <>
      <div className="mx-auto w-full max-w-2xl px-4 py-12">
        <h1 className="text-3xl font-bold">Privacy and copyright notices</h1>
        <section id="privacy" className="mt-8">
          <h2 className="text-xl font-bold">How we use your information</h2>
          <p className={p}>We record the homes you view, how long you look at them, what you search for and what you save. If you create an account or contact us, that history is connected to your name and shared with an agent at {site.brokerage} so they can help you.</p>
          <p className={p}>We use one cookie to keep you signed in and one to recognize your browser. If your browser sends a Global Privacy Control signal and you aren&apos;t signed in, we don&apos;t record your activity.</p>
          <p className={p}>To see or delete your information, contact {[site.brokerage, site.phone, site.email].filter(Boolean).join(", ")}.</p>
        </section>
        <section id="dmca" className="mt-10">
          <h2 className="text-xl font-bold">Copyright (DMCA) notices</h2>
          {/* Before launch: replace this section with the two paragraphs from the IDX rules, word for word. */}
          <p className={p}>If you believe a photo or text on this site infringes your copyright, email {site.dmcaEmail || "our designated agent"} with a description of the work, the address of the page it appears on, your contact details and a signed statement that you are the owner or act for the owner.</p>
        </section>
      </div>
      <Footer />
    </>
  );
}

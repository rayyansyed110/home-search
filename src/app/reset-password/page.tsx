import { FormPage } from "@/components/chrome";
import { ResetForm } from "@/components/forms";
export const metadata = { title: "Choose a new password", referrer: "no-referrer" as const };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <FormPage title="Choose a new password"><ResetForm token={String((await searchParams).token || "")} /></FormPage>;
}

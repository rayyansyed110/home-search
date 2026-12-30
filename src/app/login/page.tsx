import type { Metadata } from "next";
import { FormPage } from "@/components/chrome";
import { LoginForm } from "@/components/forms";
import { safeNext } from "@/lib/auth";
export const metadata: Metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <FormPage title="Sign in"><LoginForm next={safeNext((await searchParams).next)} /></FormPage>;
}

import type { Metadata } from "next";
import { FormPage } from "@/components/chrome";
import { RegisterForm } from "@/components/forms";
import { safeNext } from "@/lib/auth";
export const metadata: Metadata = { title: "Create an account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <FormPage title="Save homes and searches"><RegisterForm next={safeNext((await searchParams).next)} /></FormPage>;
}

import type { Metadata } from "next";
import "@fontsource-variable/figtree";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import { Header } from "@/components/chrome";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: homes for sale in Queens and New York City`, template: `%s | ${site.name}` },
  description: "Search homes for sale and rent across Queens, New York City and Nassau County.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Header /><main>{children}</main></body></html>;
}

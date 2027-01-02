import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { product } from "@config";
import { env } from "@/server/env";
import "./globals.css";

const archivo = localFont({
  src: "../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2",
  weight: "100 900", variable: "--archivo", display: "swap", declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

// The public address is only known when the server runs.
export const dynamic = "force-dynamic";
const say = "Check your register's SNAP flags against the rule. Get the same item list back with the wrong flags fixed.";
export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(env.appUrl),
  title: { default: `${product.name}: fix the SNAP flags in your register`, template: `%s | ${product.name}` },
  description: say,
  openGraph: { siteName: product.name, type: "website", description: say, images: [{ url: "/share.png", width: 1200, height: 630, alt: "SnapFlag shelf tags for seven items, each marked yes, no or look under Indiana's rule" }] },
  twitter: { card: "summary_large_image" },
});
export const viewport: Viewport = { themeColor: "#14324a" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={archivo.variable}><body>{children}</body></html>;
}

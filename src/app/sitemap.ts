import type { MetadataRoute } from "next";
import { covered } from "@/engine/places";
import { env } from "@/server/env";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/how-it-works", "/states", "/states/US", ...covered.map((p) => `/states/${p.id}`), "/pricing", "/method", "/open-data", "/help", "/contact", "/privacy", "/terms"].map((p) => ({ url: env.appUrl + p }));
}

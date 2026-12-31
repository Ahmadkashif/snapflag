import Database from "better-sqlite3";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Label } from "../engine/label.ts";
import { env } from "./env.ts";

/**
 * Two public sources, kept apart from customers' data and filled by scripts/reference.ts:
 * the label facts from Open Food Facts, and the barcode lists that states publish.
 * The product works without either. It then asks more questions.
 */
export const referenceSchema = `
create table if not exists label (code text primary key, name text not null, brand text not null, size text not null, categories text not null, labels text not null,
  ingredients text not null, serving real, sugars real, added real, caffeine real, updated text not null) without rowid;
create table if not exists listed (place text not null, code text not null, name text not null, mended text, primary key (place, code)) without rowid;
create table if not exists source (id text primary key, title text not null, url text not null, licence text not null, fetched_at text not null, rows integer not null);`;
export type SourceInfo = { id: string; title: string; url: string; licence: string; fetched_at: string; rows: number };

export const referencePath = () => env.named("REFERENCE_DB") ?? join(env.dataDir, "reference.db");
const kept = globalThis as typeof globalThis & { __ref?: { path: string; db: Database.Database } };

export function reference(): Database.Database | undefined {
  const path = referencePath();
  if (kept.__ref?.path === path) return kept.__ref.db;
  kept.__ref?.db.close();
  kept.__ref = undefined;
  if (!existsSync(/*turbopackIgnore: true*/ path)) return undefined;
  kept.__ref = { path, db: new Database(path, { readonly: true, fileMustExist: true }) };
  return kept.__ref.db;
}

export const sources = (): SourceInfo[] => (reference()?.prepare("select * from source order by id").all() ?? []) as SourceInfo[];
export function findLabel(code: string): Label | undefined {
  return reference()?.prepare("select * from label where code = ?").get(code) as Label | undefined;
}
export function findListed(place: string, code: string): { as: string; repaired?: string } | undefined {
  const r = reference()?.prepare("select name, mended from listed where place = ? and code = ?").get(place, code) as { name: string; mended: string | null } | undefined;
  return r && { as: r.name, repaired: r.mended ?? undefined };
}

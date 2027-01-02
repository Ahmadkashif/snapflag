// Measures the engine on real public data. Both files are made by you, and neither is in this folder:
//   node eval/run.ts REFERENCE.db OKLAHOMA.csv [dev|test] [--show]
// The state's list is split by maker into a building half and an unseen half. Words were taken from the building half only.
import Database from "better-sqlite3";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Label } from "../src/engine/label.ts";
import { labelFacts, labelKind } from "../src/engine/label.ts";
import { judge, type Verdict } from "../src/engine/judge.ts";
import { type Facts, kinds } from "../src/engine/facts.ts";
import { covered, placeFor } from "../src/engine/places.ts";
import { readOklahomaList } from "../src/engine/state-list.ts";
import { parseCsv } from "../src/engine/table.ts";

const [refPath, listPath, part = "test"] = process.argv.slice(2);
const show = process.argv.includes("--show");
const place = (id: string) => covered.find((p) => p.id === id)!;
const pct = (n: number, of: number) => `${n} of ${of} (${((100 * n) / Math.max(1, of)).toFixed(1)}%)`;
const ref = new Database(refPath, { readonly: true });
const label = ref.prepare("select * from label where code = ?");
const count = (vs: Verdict[]) => ({ barred: vs.filter((v) => v.answer === "barred").length, look: vs.filter((v) => v.answer === "look").length, allowed: vs.filter((v) => v.answer === "allowed").length });

const csv = new TextDecoder("windows-1252").decode(readFileSync(listPath));
const raw = parseCsv(csv).rows.slice(1).map((r) => ({ cat: r[0].text, gtin: r[1].text, upc: r[3].text, brand: r[4].text, name: r[5].text }));
const half = (upc: string) => (parseInt(createHash("sha256").update(`snap${upc.replace(/^0+/, "").slice(0, 5)}`).digest("hex").slice(-1), 16) % 2 ? "dev" : "test");
const mine = raw.filter((r) => half(r.upc) === part);

console.log(`## 1. Items Oklahoma bars, ${part} half, read from the name alone (the list itself switched off)`);
for (const [what, rows] of [["register-style names", mine.filter((r) => r.cat === "N/A")], ["full names", mine.filter((r) => r.cat !== "N/A")]] as const) {
  const vs = rows.map((r) => ({ r, v: judge({ name: r.cat === "N/A" ? r.name : `${r.brand} ${r.name}` }, place("OK")) }));
  const c = count(vs.map((x) => x.v));
  console.log(`${what}: barred ${pct(c.barred, rows.length)}, needs a look ${pct(c.look, rows.length)}, called allowed ${pct(c.allowed, rows.length)}`);
  if (show) for (const { r, v } of vs.filter((x) => x.v.answer === "allowed").slice(0, 120)) console.log(`   ${v.kind} [${v.because}] ${r.brand} ${r.name}`);
}

console.log("\n## 2. The state's list as published, against the mended list");
const mended = new Set(readOklahomaList(csv).map((r) => r.code));
const published = new Set(raw.map((r) => r.upc.padStart(14, "0")));
const real = (ref.prepare("select code from label").all() as { code: string }[]).map((r) => r.code);
const [a, b] = [real.filter((c) => published.has(c)).length, real.filter((c) => mended.has(c)).length];
console.log(`Real barcodes from ${real.length} US products found: as published ${a}, mended ${b}`);

console.log("\n## 3. Ordinary groceries, read from the name alone");
const cats = { bread: "en:breads", cheese: "en:cheeses", meat: "en:meats", soup: "en:soups", pasta: "en:pastas", vegetables: "en:vegetables", cereal: "en:breakfast-cereals", chips: "en:chips-and-fries", crackers: "en:crackers", yogurt: "en:yogurts", nuts: "en:nuts", milk: "en:milks", water: "en:spring-waters" };
const all: Verdict[] = [];
for (const [what, cat] of Object.entries(cats)) {
  const rows = (ref.prepare("select * from label where categories like ? and categories not like '%confection%' and categories not like '%cand%' and categories not like '%chocolate%' and categories not like '%snack%bar%' and ingredients <> '' order by substr(code, 8) limit 400").all(`%${cat}%`) as Label[]);
  const vs = rows.map((r) => ({ r, v: judge({ name: `${r.brand.split(",")[0]} ${r.name}` }, place("OK")) }));
  all.push(...vs.map((x) => x.v));
  const c = count(vs.map((x) => x.v));
  console.log(`${what}: allowed ${pct(c.allowed, rows.length)}, look ${c.look}, barred ${c.barred}`);
  if (show) for (const { r, v } of vs.filter((x) => x.v.answer === "barred").slice(0, 12)) console.log(`   ${v.kind} [${v.because}] ${r.brand} ${r.name}`);
}
const c3 = count(all);
console.log(`together: allowed ${pct(c3.allowed, all.length)}, look ${pct(c3.look, all.length)}, wrongly barred ${pct(c3.barred, all.length)}`);
// The same names in a place with only the federal rule. All are food, so none should be barred.
const federalOnly = placeFor("CA");
if (federalOnly.ok) {
  const names = Object.values(cats).flatMap((cat) => (ref.prepare("select * from label where categories like ? and categories not like '%confection%' and categories not like '%cand%' and categories not like '%chocolate%' and categories not like '%snack%bar%' and ingredients <> '' order by substr(code, 8) limit 400").all(`%${cat}%`) as Label[]).map((r) => `${r.brand.split(",")[0]} ${r.name}`));
  const barred = mine.map((r) => (r.cat === "N/A" ? r.name : `${r.brand} ${r.name}`));
  for (const [what, list] of [["ordinary groceries", names], ["soda, energy drinks and candy from Oklahoma's list", barred]] as const) {
    const c = count(list.map((name) => judge({ name }, federalOnly.place)));
    console.log(`federal rule only, ${what}: allowed ${pct(c.allowed, list.length)}, look ${pct(c.look, list.length)}, wrongly barred ${pct(c.barred, list.length)}`);
  }
}

console.log("\n## 4. What the name says, against what the label says");
const drinks = ref.prepare("select * from label where ingredients <> '' and categories like '%beverages%' order by substr(code, 8) limit 40000").all() as Label[];
const sweets = ref.prepare("select * from label where ingredients <> '' and (categories like '%en:candies%' or categories like '%en:confectioneries%' or categories like '%en:chocolate%') order by substr(code, 8) limit 40000").all() as Label[];
const tally = new Map<string, { n: number; [k: string]: number }>();
for (const l of [...drinks, ...sweets]) {
  const k = labelKind(l).kind; if (!k) continue;
  const t: Facts = kinds[k].typical, f = labelFacts(l, t.beverage === true);
  const row = tally.get(k) ?? { n: 0 }; tally.set(k, row); row.n++;
  for (const key of ["flour", "carbonated", "sweetened", "artificial", "milk"] as const) if (t[key] !== undefined && f[key] !== undefined) { row[`${key}:seen`] = (row[`${key}:seen`] ?? 0) + 1; if (t[key] !== f[key]) row[`${key}:off`] = (row[`${key}:off`] ?? 0) + 1; }
  if (f.sugar8 !== undefined) { row["sugar:seen"] = (row["sugar:seen"] ?? 0) + 1; if (f.sugar8 > 10) row["sugar:over10"] = (row["sugar:over10"] ?? 0) + 1; }
  if (f.addedSugar !== undefined) { row["added:seen"] = (row["added:seen"] ?? 0) + 1; if (f.addedSugar >= 5) row["added:5up"] = (row["added:5up"] ?? 0) + 1; }
  if (f.caffeine8 !== undefined && f.caffeine8 > 0) { row["caf:seen"] = (row["caf:seen"] ?? 0) + 1; if (f.caffeine8 >= 65) row["caf:65up"] = (row["caf:65up"] ?? 0) + 1; }
}
if (show) for (const [k, r] of [...tally].sort((x, y) => y[1].n - x[1].n)) console.log(k, Object.entries(r).map((e) => e.join(" ")).join(", "));

console.log("\n## 5. Whole departments against the rule (candy and drinks with a label we can read)");
for (const p of covered) for (const [what, rows] of [["candy", sweets], ["drinks", drinks]] as const) {
  const vs = rows.filter((l) => { const k = labelKind(l).kind; return k && (what === "candy" ? kinds[k].group === "Candy" : kinds[k].group === "Drinks"); }).map((l) => judge({ name: `${l.brand.split(",")[0]} ${l.name}` }, p, { label: l }));
  const c = count(vs);
  console.log(`${p.name}, ${what}: ${vs.length} products. Barred ${pct(c.barred, vs.length)}, allowed ${pct(c.allowed, vs.length)}, needs a look ${pct(c.look, vs.length)}`);
}

const speed = mine.slice(0, 10000);
const t0 = performance.now();
for (const r of speed) judge({ name: r.name }, place("OK"), { label: label.get(r.gtin) as Label | undefined });
console.log(`\n${speed.length} items judged in ${Math.round(performance.now() - t0)} ms`);

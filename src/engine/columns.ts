import { readBarcode } from "./barcode.ts";

export const roles = ["barcode", "name", "department", "flag", "sales"] as const;
export type Role = (typeof roles)[number];
export type Columns = Partial<Record<Role, number>>;

const titles: Record<Role, RegExp[]> = {
  barcode: [/^(upc|barcode|bar code|ean|gtin|scan ?code|pos ?code|upc ?\/ ?plu|plu ?\/ ?upc)( ?(code|number|no\.?|#))?$/i, /upc|barcode|poscode$|scan.?code|gtin/i, /^(plu|item ?(code|number|no|id|#)|sku|code)$/i],
  name: [/^(description|item ?name|product ?name|name|item ?description|product|item|long ?description)$/i, /description|name/i],
  department: [/^(department|dept|category|dept ?name|department ?name|merchandise ?code)( ?(name|desc\w*))?$/i, /dep(artmen)?t|categor|merch\w*code|group/i],
  flag: [/food ?-?stamp|snap|\bebt\b|foodstamp|\bfs\b|fs ?(eligible|able|flag|allowed)/i],
  sales: [/sales|revenue|amount ?sold|sold ?\$|total ?\$|net ?\$/i, /units? ?sold|qty ?sold|sold/i],
};

/** Guesses which column is which from the titles, then from what is in them. The person confirms. */
export function guessColumns(header: string[], rows: string[][]): Columns {
  const out: Columns = {}, used = new Set<number>();
  const take = (role: Role, i: number) => { if (i >= 0 && !used.has(i)) { out[role] = i; used.add(i); } };
  const words = header.map((h) => h.split("/").at(-1)!.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim());
  for (const role of ["flag", "barcode", "department", "name", "sales"] as Role[])
    for (const re of titles[role]) if (out[role] === undefined) take(role, words.findIndex((h, i) => !used.has(i) && re.test(h) && !(role === "name" && /dep|cat|brand|vendor/i.test(h)) && !(role === "sales" && /tax|price|unit cost/i.test(h))));
  const sample = rows.slice(0, 300);
  const share = (i: number, ok: (s: string) => boolean) => sample.filter((r) => ok(r[i] ?? "")).length / Math.max(1, sample.length);
  const best = (ok: (s: string) => boolean, least: number) => header.map((_, i) => (used.has(i) ? 0 : share(i, ok))).reduce((b, s, i) => (s > least && s > b.s ? { i, s } : b), { i: -1, s: 0 }).i;
  if (out.barcode === undefined) take("barcode", best((s) => readBarcode(s).forms.length > 0, 0.4));
  if (out.name === undefined) {
    const long = header.map((_, i) => (used.has(i) ? 0 : sample.reduce((n, r) => n + (/[a-z]{2}/i.test(r[i] ?? "") ? Math.min(r[i].length, 40) : 0), 0)));
    take("name", long.indexOf(Math.max(...long)));
  }
  if (out.flag === undefined) take("flag", header.findIndex((_, i) => !used.has(i) && rows.length > 3 && isFlag(rows.slice(0, 2000).map((r) => r[i] ?? "")) && !/tax|active|deleted|weigh|taxable|age|wic|scale/i.test(words[i]) && /^Column \d+$/.test(header[i])));
  return out;
}
const isFlag = (v: string[]) => { const s = new Set(v.map((x) => x.trim().toLowerCase())); return s.size <= 3 && s.size > 0 && [...s].every((x) => yesWord.test(x) || noWord.test(x)) && [...s].some((x) => x !== ""); };

export const yesWord = /^(y|yes|true|t|1|-1|on|x|snap|ebt|fs|food ?stamp\w*|eligible|allowed)$/i;
export const noWord = /^(n|no|false|f|0|off|none|not eligible|ineligible|not allowed|)$/i;

export type FlagWords = { yes: string; no: string };
/** How this file writes yes and no. New values are written the same way. */
export function flagWords(values: string[]): FlagWords {
  const count = new Map<string, number>();
  for (const v of values) count.set(v.trim(), (count.get(v.trim()) ?? 0) + 1);
  const top = (re: RegExp) => [...count].filter(([v]) => re.test(v)).sort((a, b) => b[1] - a[1])[0]?.[0];
  const yes = top(yesWord), no = [...count].filter(([v]) => v !== "" && noWord.test(v)).sort((a, b) => b[1] - a[1])[0]?.[0];
  const pairs: [string, string][] = [["Y", "N"], ["y", "n"], ["Yes", "No"], ["YES", "NO"], ["yes", "no"], ["TRUE", "FALSE"], ["True", "False"], ["true", "false"], ["T", "F"], ["1", "0"], ["-1", "0"], ["ON", "OFF"], ["on", "off"]];
  const y = yes ?? pairs.find((p) => p[1] === no)?.[0] ?? "Y";
  const blanks = count.has("");
  return { yes: y, no: no ?? (blanks && yes ? "" : pairs.find((p) => p[0] === y)?.[1] ?? "") };
}
/** true, false, or undefined when we can't tell. */
export const readFlag = (v: string): boolean | undefined => (yesWord.test(v.trim()) ? true : noWord.test(v.trim()) ? false : undefined);
export const readNumber = (v: string): number | undefined => { const n = Number(v.replace(/[$,\s]/g, "").replace(/^\((.*)\)$/, "-$1")); return v.trim() && Number.isFinite(n) ? n : undefined; };

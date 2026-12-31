import { strFromU8, strToU8, type Unzipped, unzipSync, zipSync } from "fflate";
import { type Change, splice } from "./table.ts";
import { escapeXml, unescapeXml } from "./xml.ts";

type XCell = { text: string; start: number; end: number; style: string; type: string; formula: boolean };
export type XlsxSheet = { name: string; path: string; xml: string; files: Unzipped; rows: { n: number; cells: Map<number, XCell>; start: number; end: number; closed: boolean }[]; width: number };

export class BadXlsx extends Error {}
export const colNumber = (ref: string) => [.../^[A-Z]+/.exec(ref)![0]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
export const colName = (i: number): string => (i < 26 ? "" : colName(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));

/** Opens the sheet with the most rows. */
export function readXlsx(bytes: Uint8Array): XlsxSheet {
  let files: Unzipped, total = 0;
  try {
    files = unzipSync(bytes, { filter: (f) => { total += f.originalSize; if (total > 300e6) throw new BadXlsx("too big"); return true; } });
  } catch { throw new BadXlsx("We could not open this Excel file. Save it again as .xlsx or CSV and try once more."); }
  const get = (p: string) => (files[p] ? strFromU8(files[p]) : "");
  const book = get("xl/workbook.xml"), rels = get("xl/_rels/workbook.xml.rels");
  if (!book) throw new BadXlsx("This is not an Excel workbook we can read.");
  const target = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => [/\bId="([^"]*)"/.exec(m[0])?.[1] ?? "", /\bTarget="([^"]*)"/.exec(m[0])?.[1] ?? ""]));
  const strings = [...get("xl/sharedStrings.xml").matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => [...(m[1] ?? "").replace(/<rPh[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => unescapeXml(t[1])).join(""));
  let best: XlsxSheet | undefined;
  for (const s of book.matchAll(/<sheet\b[^>]*>/g)) {
    const rid = /\br:id="([^"]*)"/.exec(s[0])?.[1] ?? "";
    const t = target.get(rid) ?? "";
    const path = t.startsWith("/") ? t.slice(1) : `xl/${t}`;
    const xml = get(path);
    if (!xml) continue;
    const rows: XlsxSheet["rows"] = [];
    let width = 0;
    for (const r of xml.matchAll(/<row\b([^>]*?)(\/>|>([\s\S]*?)<\/row>)/g)) {
      const cells = new Map<number, XCell>();
      const inner = r[3] ?? "", base = r.index + r[0].indexOf(">") + 1;
      const n = Number(/\br="(\d+)"/.exec(r[1])?.[1] ?? rows.length + 1);
      let next = 0;
      for (const c of inner.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1];
        const i = ref ? colNumber(ref) : next;
        next = i + 1; width = Math.max(width, next);
        const type = /\bt="(\w+)"/.exec(c[1])?.[1] ?? "n", body = c[2] ?? "";
        const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "";
        const text = type === "s" ? strings[Number(v)] ?? "" : type === "inlineStr" ? [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => unescapeXml(t[1])).join("") : type === "b" ? (v === "1" ? "TRUE" : v === "0" ? "FALSE" : "") : unescapeXml(v);
        cells.set(i, { text, start: base + c.index, end: base + c.index + c[0].length, style: /\bs="(\d+)"/.exec(c[1])?.[1] ?? "", type, formula: /<f\b/.test(body) });
      }
      rows.push({ n, cells, start: base, end: base + inner.length, closed: r[3] === undefined });
    }
    if (!best || rows.length > best.rows.length) best = { name: unescapeXml(/\bname="([^"]*)"/.exec(s[0])?.[1] ?? "Sheet"), path, xml, files, rows, width };
  }
  if (!best?.rows.length) throw new BadXlsx("This workbook has no rows.");
  return best;
}

/** Writes new values into one column and leaves every other cell, sheet and style as it was. */
export function patchXlsx(sheet: XlsxSheet, col: number, values: Map<number, string>): Uint8Array {
  const changes: Change[] = [];
  for (const [i, value] of values) {
    const row = sheet.rows[i], old = row.cells.get(col), ref = `${colName(col)}${row.n}`;
    const style = old?.style ? ` s="${old.style}"` : "";
    const cell = old?.type === "b" && /^(true|false)$/i.test(value) ? `<c r="${ref}"${style} t="b"><v>${/true/i.test(value) ? 1 : 0}</v></c>`
      : (!old || old.type === "n") && /^\d+$/.test(value) ? `<c r="${ref}"${style}><v>${value}</v></c>`
      : `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    if (old) changes.push({ start: old.start, end: old.end, text: cell });
    else if (!row.closed) {
      const after = [...row.cells.entries()].filter(([c]) => c < col).at(-1)?.[1].end ?? row.start;
      changes.push({ start: after, end: after, text: cell });
    }
  }
  return zipSync({ ...sheet.files, [sheet.path]: strToU8(splice(sheet.xml, changes)) }, { level: 6 });
}

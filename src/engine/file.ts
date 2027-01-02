import { BadXlsx, patchXlsx, readXlsx } from "./xlsx.ts";
import { BadXml, readXml, xmlChange } from "./xml.ts";
import { csvCell, parseCsv, splice } from "./table.ts";

export class BadFile extends Error {}
export type Encoding = "utf-8" | "windows-1252" | "utf-16le";
export type Format = "csv" | "xlsx" | "xml";
/** A register's item list, whatever file it came in, with a way to write one column back. */
export type Opened = {
  format: Format; encoding: Encoding; header: string[]; hasHeader: boolean; rows: string[][];
  /** Rows whose value in this column can't be changed, and why. */
  locked: (col: number) => { rows: Set<number>; why: string } | undefined;
  /** The same file with only these cells of this column changed. Keys are row numbers in `rows`. */
  write: (col: number, values: Map<number, string>) => Uint8Array<ArrayBuffer>;
};

export function decode(bytes: Uint8Array): { text: string; encoding: Encoding } {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { text: new TextDecoder("utf-16le", { ignoreBOM: true }).decode(bytes), encoding: "utf-16le" };
  try { return { text: new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes), encoding: "utf-8" }; } catch { return { text: new TextDecoder("windows-1252").decode(bytes), encoding: "windows-1252" }; }
}
let back: Map<string, number> | undefined;
export function encode(text: string, encoding: Encoding): Uint8Array<ArrayBuffer> {
  if (encoding === "utf-8") return new TextEncoder().encode(text);
  if (encoding === "utf-16le") {
    const out = new Uint8Array(text.length * 2);
    for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); out[i * 2] = c & 255; out[i * 2 + 1] = c >> 8; }
    return out;
  }
  back ??= new Map(Array.from({ length: 256 }, (_, i) => [new TextDecoder("windows-1252").decode(Uint8Array.of(i)), i]));
  return Uint8Array.from(text, (c) => back!.get(c) ?? 63);
}

const codeLike = (s: string) => /^\s*'?\d{3,14}\s*$/.test(s);
const nameLike = (s: string) => /[a-z]{2}/i.test(s);
/** The first row is a header when it holds words only and a later row holds a code. */
function splitHeader(all: string[][]): { header: string[]; hasHeader: boolean; skip: number } {
  // Some exports put a title above the header: skip to the first row that is as wide as the rest.
  const wide = Math.max(...all.slice(0, 50).map((r) => r.filter((c) => c.trim()).length));
  let first = all.findIndex((r) => r.filter((c) => c.trim()).length >= Math.max(2, Math.ceil(wide * 0.6)));
  if (first < 0) first = 0;
  const top = all[first] ?? [];
  const known = top.some((c) => /^(upc|plu|barcode|sku|item|description|name|department|dept|price)\b/i.test(c.trim()));
  const hasHeader = known || (!top.some(codeLike) && top.some(nameLike) && all.slice(first + 1, first + 20).some((r) => r.some(codeLike)));
  const width = Math.max(...all.map((r) => r.length));
  return { hasHeader, skip: hasHeader ? first + 1 : first, header: Array.from({ length: width }, (_, i) => (hasHeader && top[i]?.trim()) || `Column ${i + 1}`) };
}

export function openFile(bytes: Uint8Array, name = ""): Opened {
  try {
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      const s = readXlsx(bytes);
      const all = s.rows.map((r) => Array.from({ length: s.width }, (_, i) => r.cells.get(i)?.text ?? ""));
      const { header, hasHeader, skip } = splitHeader(all);
      return {
        format: "xlsx", encoding: "utf-8", header, hasHeader, rows: all.slice(skip),
        locked: (col) => { const rows = new Set(s.rows.slice(skip).flatMap((r, i) => (r.cells.get(col)?.formula ? [i] : []))); return rows.size ? { rows, why: "The SNAP column holds formulas. Copy the column, paste it back as values, save and upload again." } : undefined; },
        write: (col, values) => patchXlsx(s, col, new Map([...values].map(([i, v]) => [i + skip, v]))) as Uint8Array<ArrayBuffer>,
      };
    }
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new BadFile("This is the old Excel format (.xls). Open it in Excel, save it as .xlsx or CSV, and upload that.");
    const { text, encoding } = decode(bytes);
    if (text.includes("\0")) throw new BadFile("This file is not a list we can read. Export the item list from your register as CSV, Excel or XML.");
    if (/^\ufeff?\s*</.test(text)) {
      const x = readXml(text);
      return {
        format: "xml", encoding, header: x.header, hasHeader: true, rows: x.rows.map((r) => r.map((c) => c?.text ?? "")),
        locked: (col) => { const rows = new Set(x.rows.flatMap((r, i) => (r[col] ? [] : [i]))); return rows.size ? { rows, why: "Some items in this XML file have no SNAP value at all, so there is no place to write one. They are on the printed list instead." } : undefined; },
        write: (col, values) => encode(splice(text, [...values].flatMap(([i, v]) => { const spot = x.rows[i][col]; return spot ? [xmlChange(spot, v)] : []; })), encoding),
      };
    }
    const sheet = parseCsv(text);
    const all = sheet.rows.map((r) => r.map((c) => c.text));
    if (!all.length) throw new BadFile("That file is empty.");
    const { header, hasHeader, skip } = splitHeader(all);
    const body = sheet.rows.slice(skip);
    return {
      format: "csv", encoding, header, hasHeader, rows: all.slice(skip),
      locked: (col) => { const rows = new Set(body.flatMap((r, i) => (r[col] ? [] : [i]))); return rows.size ? { rows, why: "Some rows are shorter than the rest and have no SNAP cell. They are on the printed list instead." } : undefined; },
      write: (col, values) => encode(splice(text, [...values].flatMap(([i, v]) => { const c = body[i][col]; return c ? [{ start: c.start, end: c.end, text: csvCell(v, sheet.delimiter, c.quoted) }] : []; })), encoding),
    };
  } catch (e) {
    if (e instanceof BadXml || e instanceof BadXlsx) throw new BadFile(e.message);
    throw e;
  }
}

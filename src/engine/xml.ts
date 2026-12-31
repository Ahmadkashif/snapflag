import type { Change } from "./table.ts";

type Spot = { text: string; start: number; end: number; /** The element is written <x/> and must be opened to hold text. */ empty?: string; attribute?: boolean };
type Node = { name: string; path: string; parent?: Node; start: number; open: number; close: number; attrs: Record<string, Spot>; children: Node[]; selfClosed: boolean };
export type XmlSheet = { header: string[]; rows: (Spot | undefined)[][] };

const entity: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export const unescapeXml = (s: string) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
  const n = hex ? parseInt(hex, 16) : dec ? Number(dec) : 0;
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : entity[name] ?? all;
});
export const escapeXml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export class BadXml extends Error {}

/** A small reader for data files. It never fetches or expands anything: a file with a DOCTYPE is refused. */
function tree(text: string): Node {
  const root: Node = { name: "", path: "", start: 0, open: 0, close: text.length, attrs: {}, children: [], selfClosed: false };
  let at = root, depth = 0, count = 0;
  const tag = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE|<(\/?)([^\s/>!?]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/gi;
  for (let m = tag.exec(text); m; m = tag.exec(text)) {
    if (/^<!DOCTYPE/i.test(m[0])) throw new BadXml("This XML file has a DOCTYPE. For safety we don't open those.");
    const name = m[2];
    if (!name) continue;
    if (m[1]) {
      if (at.name !== name) throw new BadXml(`This XML file is broken near "${m[0].slice(0, 40)}".`);
      at.close = m.index; at = at.parent!; depth--;
      continue;
    }
    if (++count > 3_000_000 || depth > 60) throw new BadXml("This XML file is too big or too deep to read.");
    const node: Node = { name, path: `${at.path}/${name}`, parent: at, start: m.index, open: m.index + m[0].length, close: m.index + m[0].length, attrs: {}, children: [], selfClosed: !!m[4] };
    const base = m.index + 1 + name.length;
    for (const a of m[3].matchAll(/([^\s=]+)\s*=\s*(["'])([\s\S]*?)\2/g)) {
      const start = base + a.index + a[0].length - 1 - a[3].length;
      node.attrs[a[1]] = { text: unescapeXml(a[3]), start, end: start + a[3].length, attribute: true };
    }
    at.children.push(node);
    if (!node.selfClosed) { at = node; depth++; }
  }
  if (at !== root) throw new BadXml("This XML file is cut short.");
  return root;
}

const local = (name: string) => name.slice(name.indexOf(":") + 1);

/** Finds the element that repeats once for each item, and turns its values into columns. */
export function readXml(text: string): XmlSheet {
  const root = tree(text);
  const groups = new Map<string, Node[]>();
  const walk = (n: Node) => { for (const c of n.children) { const g = groups.get(c.path); if (g) g.push(c); else groups.set(c.path, [c]); walk(c); } };
  walk(root);
  const leaves = (n: Node, prefix = "", out = new Map<string, Spot>()): Map<string, Spot> => {
    for (const [k, v] of Object.entries(n.attrs)) if (!out.has(`${prefix}@${k}`)) out.set(`${prefix}@${k}`, v);
    for (const c of n.children) {
      const key = `${prefix}${local(c.name)}`;
      if (c.children.length) leaves(c, `${key}/`, out);
      else {
        for (const [k, v] of Object.entries(c.attrs)) if (!out.has(`${key}@${k}`)) out.set(`${key}@${k}`, v);
        const raw = text.slice(c.open, c.close), cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(raw);
        const spot: Spot = c.selfClosed ? { text: "", start: c.start, end: c.open, empty: c.name } : { text: cdata ? cdata[1] : unescapeXml(raw).trim(), start: c.open, end: c.close };
        if (!out.has(key)) out.set(key, spot);
      }
    }
    return out;
  };
  let best: Node[] = [], score = 0;
  for (const g of groups.values()) {
    if (g.length < 2 && groups.size > 40) continue;
    const width = leaves(g[0]).size;
    const s = width >= 2 ? g.length * Math.min(width, 12) : 0;
    if (s > score) { best = g; score = s; }
  }
  if (!best.length) throw new BadXml("We could not find a list of items in this XML file.");
  const maps = best.map((n) => leaves(n));
  const header = [...new Set(maps.flatMap((m) => [...m.keys()]))];
  return { header, rows: maps.map((m) => header.map((h) => m.get(h))) };
}

export function xmlChange(spot: Spot, value: string): Change {
  const v = escapeXml(value);
  return { start: spot.start, end: spot.end, text: spot.empty ? `<${spot.empty}>${v}</${spot.empty}>` : v };
}

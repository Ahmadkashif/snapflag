/** A cell and where it sits in the file, so it can be replaced without touching anything else. */
export type Cell = { text: string; start: number; end: number; quoted?: boolean };
export type Sheet = { rows: Cell[][]; delimiter: string };

/** Tab, comma, semicolon or bar: the one that splits the first lines most evenly. */
export function findDelimiter(text: string): string {
  const lines = text.slice(0, 20000).split(/\r?\n/).filter((l) => l.trim()).slice(0, 20);
  let best = ",", score = 0;
  for (const d of ["\t", ",", ";", "|"]) {
    const counts = lines.map((l) => l.replace(/"[^"]*"/g, "").split(d).length - 1);
    const usual = [...counts].sort((a, b) => a - b)[counts.length >> 1] ?? 0;
    const s = usual * counts.filter((c) => c === usual).length;
    if (usual > 0 && s > score) { best = d; score = s; }
  }
  return best;
}

/** Reads delimited text and remembers the place of every cell. */
export function parseCsv(text: string, delimiter = findDelimiter(text)): Sheet {
  const rows: Cell[][] = [];
  let row: Cell[] = [], i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const n = text.length;
  while (i <= n) {
    const start = i;
    let cell: Cell;
    if (text[i] === '"') {
      let j = i + 1;
      while (j < n && !(text[j] === '"' && text[j + 1] !== '"')) j += text[j] === '"' ? 2 : 1;
      let end = Math.min(j + 1, n);
      const value = text.slice(i + 1, j).replaceAll('""', '"');
      while (end < n && text[end] !== delimiter && text[end] !== "\n" && text[end] !== "\r") end++;
      cell = { text: value, start, end, quoted: true };
      i = end;
    } else {
      while (i < n && text[i] !== delimiter && text[i] !== "\n" && text[i] !== "\r") i++;
      cell = { text: text.slice(start, i), start, end: i };
    }
    row.push(cell);
    if (text[i] === delimiter && i < n) { i++; continue; }
    if (row.length > 1 || row[0].text !== "" || row[0].quoted) rows.push(row);
    row = [];
    if (i >= n) break;
    i += text[i] === "\r" && text[i + 1] === "\n" ? 2 : 1;
    if (i >= n) break;
  }
  return { rows, delimiter };
}

export type Change = { start: number; end: number; text: string };
/** Puts new text in place of old, leaving every other character as it was. */
export function splice(source: string, changes: Change[]): string {
  const parts: string[] = [];
  let at = 0;
  for (const c of [...changes].sort((a, b) => a.start - b.start)) {
    if (c.start < at) throw new Error("Two changes overlap");
    parts.push(source.slice(at, c.start), c.text);
    at = c.end;
  }
  parts.push(source.slice(at));
  return parts.join("");
}
export const csvCell = (text: string, delimiter: string, quoted = false) => (quoted || text.includes(delimiter) || /["\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

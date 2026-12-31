// Fetches the two public sources and builds data/reference.db. Run it once at setup and again when a state updates its list.
//   npm run reference                         downloads both (the label file is about 1.6 GB)
//   npm run reference -- --list FILE          uses a list you already downloaded
//   npm run reference -- --labels FILE.gz     uses a label file you already downloaded
//   npm run reference -- --only list|labels
import Database from "better-sqlite3";
import { createReadStream, readFileSync, renameSync, rmSync } from "node:fs";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";
import { createGunzip } from "node:zlib";
import { readOklahomaList } from "../src/engine/state-list.ts";
import { referencePath, referenceSchema } from "../src/server/reference.ts";

const LIST = "https://oklahoma.gov/content/dam/ok/en/okdhs/documents/okdhs-document-library/excel/Healthy%20Food%20Waiver%20UPC%20list%20updated%2005132026.csv";
const LABELS = "https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz";
const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? undefined : process.argv[i + 1]; };
const only = arg("only");
const today = new Date().toISOString().slice(0, 10);
const headers = { "user-agent": "reference-setup/1.0" };

const path = referencePath(), work = `${path}.new`;
rmSync(work, { force: true });
const db = new Database(work);
db.pragma("journal_mode = OFF");
db.exec(referenceSchema);
// Keep the half that isn't being refreshed.
if (only) try {
  db.prepare("attach ? as old").run(path);
  if (only === "list") db.exec("insert into label select * from old.label; insert into source select * from old.source where id = 'labels'");
  else db.exec("insert into listed select * from old.listed; insert into source select * from old.source where id = 'OK'");
  db.exec("detach old");
} catch { console.log("No earlier file to keep the other half from."); }

if (only !== "labels") {
  const file = arg("list");
  let bytes: Uint8Array;
  if (file) bytes = readFileSync(file);
  else {
    const res = await fetch(LIST, { headers });
    if (!res.ok) throw new Error(`Oklahoma's list did not open (${res.status}). Look for the new address on https://oklahoma.gov/okdhs/ebt/retailers.html`);
    bytes = new Uint8Array(await res.arrayBuffer());
  }
  const rows = readOklahomaList(new TextDecoder("windows-1252").decode(bytes));
  const put = db.prepare("insert or ignore into listed values ('OK', ?, ?, ?)");
  db.transaction(() => { for (const r of rows) put.run(r.code, r.name, r.mended ?? null); })();
  db.prepare("insert into source values ('OK', ?, ?, ?, ?, ?)").run("Oklahoma Human Services, Retailer Prohibited Item UPC List (May 13, 2026)", LIST, "Published by the State of Oklahoma for retailers", today, rows.length);
  console.log(`Oklahoma list: ${rows.length} barcodes, ${rows.filter((r) => r.mended).length} mended`);
}

if (only !== "list") {
  const file = arg("labels");
  let input: Readable;
  if (file) input = createReadStream(file);
  else {
    const res = await fetch(LABELS, { headers });
    if (!res.ok || !res.body) throw new Error(`The label file did not open (${res.status}).`);
    input = Readable.fromWeb(res.body as ReadableStream);
  }
  const lines = createInterface({ input: input.pipe(createGunzip()), crlfDelay: Infinity });
  const put = db.prepare("insert or ignore into label values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  let col: Record<string, number> | undefined, n = 0, batch: unknown[][] = [];
  const flush = db.transaction(() => { for (const b of batch) n += put.run(...b).changes; batch = []; });
  const num = (s: string) => (s === "" || !Number.isFinite(Number(s)) ? null : Number(s));
  for await (const line of lines) {
    const c = line.split("\t");
    if (!col) { col = Object.fromEntries(c.map((name, i) => [name, i])); continue; }
    if (!c[col.countries_tags]?.includes("en:united-states")) continue;
    const code = c[col.code];
    if (!/^\d{7,14}$/.test(code)) continue;
    const name = c[col.product_name].trim(), ingredients = c[col.ingredients_text].trim(), cats = c[col.categories_tags];
    if (!name || (!ingredients && !cats && !c[col.sugars_100g])) continue;
    batch.push([code.replace(/^0+/, "").padStart(14, "0"), name.slice(0, 200), c[col.brands].slice(0, 100), c[col.quantity].slice(0, 40), cats.slice(0, 400), c[col.labels_tags].slice(0, 300),
      ingredients.slice(0, 1500), num(c[col.serving_quantity]), num(c[col.sugars_100g]), num(c[col["added-sugars_100g"]]), num(c[col.caffeine_100g]), c[col.last_modified_datetime].slice(0, 10)]);
    if (batch.length >= 5000) flush();
  }
  flush();
  db.prepare("insert into source values ('labels', ?, ?, ?, ?, ?)").run("Open Food Facts, products sold in the United States", "https://world.openfoodfacts.org/data", "Open Database License 1.0", today, n);
  console.log(`Labels: ${n} products`);
}
db.close();
renameSync(work, path);
console.log(`Saved ${path}`);

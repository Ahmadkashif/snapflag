import { randomUUID } from "node:crypto";
import { z } from "zod";
import { listStyle, lookupForm } from "../engine/barcode.ts";
import { type Columns, flagWords, guessColumns, readFlag, readNumber, roles } from "../engine/columns.ts";
import type { Facts } from "../engine/facts.ts";
import { isKind, questions } from "../engine/facts.ts";
import { BadFile, decode, encode, type Encoding, type Opened, openFile } from "../engine/file.ts";
import { type Answer, type Item, judge, sourceOf, type Verdict } from "../engine/judge.ts";
import { type Place, placeFor } from "../engine/places.ts";
import { spell } from "../engine/reader.ts";
import { type Bucket, bucketOf, newFlag, type Totals } from "../engine/report.ts";
import { csvCell } from "../engine/table.ts";
import { csv } from "../server/export.ts";
import { db } from "../server/db.ts";
import { notFound, Oops } from "../server/errors.ts";
import { deleteFile, readFile, saveFile } from "../server/files.ts";
import { findLabel, findListed, sources } from "../server/reference.ts";
import type { Scoped } from "../server/scoped.ts";
import { dayOf, today } from "../server/zone.ts";

export type Store = { id: string; name: string; place: string; created_at: string };
export type ItemList = {
  id: string; workspace_id: string; store_id: string; file_id: string | null; name: string; format: Opened["format"]; encoding: Encoding; columns: string; yes_word: string; no_word: string;
  style: "full" | "no check digit"; status: "mapping" | "checked" | "approved"; item_count: number; locked_why: string | null; round: number;
  approved_by: string | null; approved_at: string | null; approved_on: string | null; loaded_by: string | null; loaded_at: string | null; loaded_on: string | null; created_by: string | null; created_at: string; kept_at: string | null;
};
export type ItemRow = {
  id: string; list_id: string; row: number; key: string; barcode: string; code: string | null; name: string; department: string; flag_raw: string; flag: number | null; sold: number | null;
  answer: Verdict["answer"]; bucket: Bucket; limit_name: string | null; grp: string | null; verdict: string; fresh: number; skip: number; locked: number;
};
export type Remembered = { id: string; place: string; key: string; name: string; kind: string | null; facts: string; allowed: number | null; user_name: string; created_at: string; updated_at: string };
export type Change = { id: string; list_id: string; round: number; row: number; barcode: string; name: string; before: string; after: string; why: string; words: string; title: string; url: string; read_on: string; decided_by: string; approved_by: string; approved_at: string };
/** The part of a workspace this file needs. The seed script has no signed-in person. */
export type Shop = { id: string; userId: string | null; userName: string; data: Scoped };

export const MAX_ROWS = 60_000;
const LIST_TYPES = ["text/csv", "text/plain", "application/xml", "text/xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];

const Place = z.string().regex(/^[A-Z]{2}$/, "Choose a state");
export const NewStore = z.object({ name: z.string().trim().min(1, "Give the store a name").max(100), place: Place });
export const StoreChange = NewStore.partial();
const col = z.number().int().min(0).max(500).optional();
export const Mapping = z.object({
  columns: z.object({ barcode: col, name: col, department: col, flag: col, sales: col }),
  yes: z.string().max(30), no: z.string().max(30),
});
const factShape = Object.fromEntries(Object.entries(questions).map(([k, q]) => [k, q.number ? z.number().min(0).max(5000).optional() : z.boolean().optional()]));
export const Telling = z.object({
  kind: z.string().refine(isKind, "Choose what it is from the list").optional(),
  facts: z.strictObject(factShape).optional(),
  allowed: z.boolean().optional(),
}).refine((a) => a.kind || a.allowed !== undefined || Object.keys(a.facts ?? {}).length > 0, "Answer at least one question");
export const Told = z.intersection(z.object({ items: z.array(z.string().max(64)).max(2000).optional(), group: z.string().max(300).optional() }), Telling);
export const Choice = z.object({ items: z.array(z.string().max(64)).min(1).max(2000), skip: z.boolean() });

/** The rules for a store's state today, or a clear no. */
export function rulesFor(ws: { id: string }, code: string): Place {
  const p = placeFor(code, today(ws));
  if (!p.ok) throw new Oops(400, `We don't cover ${p.name} yet: ${p.why}`, "not_covered");
  return p.place;
}

/** The same product gets the same key in every list: its full barcode, or its PLU and name, or its name. */
export function keyOf(barcode: string, name: string, style: ItemList["style"]): { key: string; code?: string } {
  const code = lookupForm(barcode, style);
  if (code) return { key: code, code };
  const words = spell(name).slice(0, 120), digits = barcode.replace(/\D/g, "");
  return { key: digits ? `p:${digits}|${words}` : `n:${words}` };
}

const hasList = (place: Place) => !!place.sources.list && sources().some((s) => s.id === place.id);
export const answerOf = (r: Pick<Remembered, "kind" | "facts" | "allowed" | "updated_at"> | undefined): Answer | undefined =>
  r && { kind: r.kind ?? undefined, facts: JSON.parse(r.facts) as Facts, allowed: r.allowed === null ? undefined : !!r.allowed, on: r.updated_at.slice(0, 10) };

/** Everything we know about one item, put to the rule. */
export function check(item: Item, code: string | undefined, place: Place, told?: Answer, listLoaded = hasList(place)): Verdict {
  const listed = code && place.sources.list ? findListed(place.id, code) : undefined;
  return judge(item, place, { label: code ? findLabel(code) : undefined, listed, notListed: listLoaded && !!code && !listed, answer: told });
}

export const rememberedFor = (workspaceId: string, place: string) =>
  new Map((db().prepare("select * from remembered where workspace_id = ? and place = ?").all(workspaceId, place) as Remembered[]).map((r) => [r.key, r]));

/** Reads the upload, keeps it as it came, and guesses the columns. */
export async function addList(ws: Shop, store: Store, given: { name: string; bytes: Uint8Array }): Promise<ItemList> {
  const opened = open(given.bytes);
  if (!opened.rows.length) throw new Oops(400, "We found no items in that file.");
  if (opened.rows.length > MAX_ROWS) throw new Oops(413, `That list has ${opened.rows.length.toLocaleString("en-US")} rows. The most we take at once is ${MAX_ROWS.toLocaleString("en-US")}.`);
  // Text is stored as UTF-8. The original encoding is remembered and put back in the file we return.
  const text = opened.format !== "xlsx";
  const bytes = text && opened.encoding !== "utf-8" ? encode(decode(given.bytes).text, "utf-8") : given.bytes;
  const file = await saveFile(ws.id, ws.userId, { name: given.name, bytes }, LIST_TYPES);
  const columns = guessColumns(opened.header, opened.rows);
  const words = flagWords(columns.flag === undefined ? [] : opened.rows.map((r) => r[columns.flag!] ?? ""));
  return ws.data.insert<ItemList>("item_list", {
    store_id: store.id, file_id: file.id, name: file.name, format: opened.format, encoding: opened.encoding, columns, yes_word: words.yes, no_word: words.no, item_count: opened.rows.length, created_by: ws.userName,
  });
}

function open(bytes: Uint8Array): Opened {
  try { return openFile(bytes); } catch (e) {
    if (e instanceof BadFile) throw new Oops(400, e.message, "bad_file");
    throw e;
  }
}
export function openList(ws: Pick<Shop, "id">, list: ItemList): Opened {
  if (!list.file_id) throw new Oops(410, "The file you uploaded was deleted. Upload the list again.", "file_gone");
  return open(new Uint8Array(readFile(ws.id, list.file_id).data));
}

/** Judges every row of a list and stores the result. Runs again when the columns change. */
export function checkList(ws: Shop, list: ItemList, map: z.infer<typeof Mapping>): ItemList {
  if (list.status === "approved") throw new Oops(409, "This list is approved. Reopen it to make changes.", "approved");
  const file = openList(ws, list), c = map.columns as Columns;
  const used = roles.map((r) => c[r]).filter((x) => x !== undefined);
  if (c.name === undefined) throw new Oops(400, "Tell us which column has the item's name.");
  if (used.some((i) => i >= file.header.length)) throw new Oops(400, "That column is not in the file.");
  if (new Set(used).size !== used.length) throw new Oops(400, "Each column can only be used once.");
  if (map.yes.trim() === map.no.trim()) throw new Oops(400, "The words for yes and no must be different.");
  const store = ws.data.get<Store>("store", list.store_id, "That store"), place = rulesFor(ws, store.place);
  const style = listStyle(c.barcode === undefined ? [] : file.rows.map((r) => r[c.barcode!]));
  const locked = c.flag === undefined ? undefined : file.locked(c.flag);
  const told = rememberedFor(ws.id, store.place), loaded = hasList(place);
  const before = db().prepare("select id from item_list where workspace_id = ? and store_id = ? and id <> ? and status <> 'mapping' and created_at <= ? order by created_at desc limit 1").get(ws.id, store.id, list.id, list.created_at) as { id: string } | undefined;
  const old = before && new Set((db().prepare("select key from item where workspace_id = ? and list_id = ?").all(ws.id, before.id) as { key: string }[]).map((r) => r.key));
  const yes = map.yes.trim().toLowerCase(), no = map.no.trim().toLowerCase();
  const flagOf = (raw: string) => { const v = raw.trim().toLowerCase(); return v === yes ? true : v === no ? false : v === "" ? undefined : readFlag(raw); };

  const put = db().prepare(`insert into item (id, workspace_id, list_id, row, key, barcode, code, name, department, flag_raw, flag, sold, answer, bucket, limit_name, grp, verdict, fresh, locked)
    values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  return db().transaction(() => {
    db().prepare("delete from item where workspace_id = ? and list_id = ?").run(ws.id, list.id);
    let n = 0;
    file.rows.forEach((r, row) => {
      const cell = (i: number | undefined) => (i === undefined ? "" : (r[i] ?? "").trim().slice(0, 300));
      const barcode = cell(c.barcode), name = cell(c.name), department = cell(c.department), raw = cell(c.flag);
      if (!name && !barcode) return;
      const { key, code } = keyOf(barcode, name, style);
      const v = check({ barcode, name, department }, code, place, answerOf(told.get(key)), loaded);
      const flag = c.flag === undefined ? undefined : flagOf(raw);
      put.run(randomUUID(), ws.id, list.id, row, key, barcode, code ?? null, name, department, raw, flag === undefined ? null : Number(flag), c.sales === undefined ? null : readNumber(cell(c.sales)) ?? null,
        v.answer, bucketOf(flag, v.answer), v.limit ?? null, v.group ?? null, JSON.stringify(v), Number(!!old && !old.has(key)), Number(!!locked?.rows.has(row)));
      n++;
    });
    if (!n) throw new Oops(400, "We found no items in those columns.");
    return ws.data.update<ItemList>("item_list", list.id, { columns: c, yes_word: map.yes.trim(), no_word: map.no.trim(), style, status: "checked", item_count: n, locked_why: locked?.why ?? null });
  })();
}

/** Puts items to the rule again after an answer was given or taken back. Approved lists stay as they were approved. */
export function recheck(ws: Shop, place: Place, keys?: string[]): number {
  const told = rememberedFor(ws.id, place.id), loaded = hasList(place);
  const rows = db().prepare(`select i.* from item i join item_list l on l.id = i.list_id join store s on s.id = l.store_id
    where i.workspace_id = ? and s.place = ? and l.status = 'checked' ${keys ? "and i.key in (select value from json_each(?))" : ""}`).all(ws.id, place.id, ...(keys ? [JSON.stringify(keys)] : [])) as ItemRow[];
  const put = db().prepare("update item set answer = ?, bucket = ?, limit_name = ?, grp = ?, verdict = ? where id = ? and workspace_id = ?");
  for (const i of rows) {
    const v = check(i, i.code ?? undefined, place, answerOf(told.get(i.key)), loaded);
    put.run(v.answer, bucketOf(i.flag === null ? undefined : !!i.flag, v.answer), v.limit ?? null, v.group ?? null, JSON.stringify(v), i.id, ws.id);
  }
  return rows.length;
}

/** Keeps what a person said about these products. New facts join the old ones. A new kind starts over. */
export function remember(ws: Shop, place: Place, things: { key: string; name: string }[], told: z.infer<typeof Telling>) {
  const old = rememberedFor(ws.id, place.id);
  for (const t of new Map(things.map((x) => [x.key, x])).values()) {
    const had = old.get(t.key), again = had && (!told.kind || told.kind === had.kind);
    const row = {
      place: place.id, key: t.key, name: t.name, user_name: ws.userName,
      kind: told.kind ?? had?.kind ?? null,
      facts: { ...(again ? JSON.parse(had.facts) : {}), ...told.facts },
      // Saying what it is or what the label says replaces an earlier plain yes or no.
      allowed: told.allowed ?? null,
    };
    if (had) ws.data.update("remembered", had.id, row); else ws.data.insert("remembered", row);
  }
}

export function tell(ws: Shop, list: ItemList, told: z.infer<typeof Told>): { answered: number } {
  if (list.status !== "checked") throw new Oops(409, list.status === "approved" ? "This list is approved. Reopen it to make changes." : "Check the columns first.");
  const items = (told.group !== undefined
    ? db().prepare("select * from item where workspace_id = ? and list_id = ? and grp = ? and bucket = 'look'").all(ws.id, list.id, told.group)
    : db().prepare("select * from item where workspace_id = ? and list_id = ? and id in (select value from json_each(?))").all(ws.id, list.id, JSON.stringify(told.items ?? []))) as ItemRow[];
  if (!items.length) throw notFound("That item");
  const place = rulesFor(ws, ws.data.get<Store>("store", list.store_id).place);
  db().transaction(() => { remember(ws, place, items, told); recheck(ws, place, [...new Set(items.map((i) => i.key))]); })();
  return { answered: items.length };
}

export type Group = { grp: string; n: number; verdict: Verdict; names: string[]; ids: string[] };
/** The open questions, biggest first. Items in one group share a question. */
export function openGroups(ws: Pick<Shop, "id">, listId: string, count = 40): { groups: Group[]; more: number } {
  const all = db().prepare("select grp, count(*) n, min(row) first from item where workspace_id = ? and list_id = ? and bucket = 'look' group by grp order by n desc, first").all(ws.id, listId) as { grp: string; n: number; first: number }[];
  const some = db().prepare("select id, name, verdict from item where workspace_id = ? and list_id = ? and bucket = 'look' and grp is ? order by row limit 200");
  return {
    groups: all.slice(0, count).map((g) => { const rows = some.all(ws.id, listId, g.grp) as ItemRow[]; return { grp: g.grp, n: g.n, verdict: JSON.parse(rows[0].verdict) as Verdict, names: rows.map((r) => r.name), ids: rows.map((r) => r.id) }; }),
    more: Math.max(0, all.length - count),
  };
}

export function listTotals(workspaceId: string, listId: string): Totals & { skipped: number; fresh: number; locked: number; hasSales: boolean } {
  const t = { refused: 0, passing: 0, look: 0, unset: 0, fine: 0, all: 0 } as Totals;
  const rows = db().prepare("select bucket, count(*) n, sum(case when skip then 1 else 0 end) skipped, sum(sold) sold, count(sold) sales from item where workspace_id = ? and list_id = ? group by bucket").all(workspaceId, listId) as { bucket: Bucket; n: number; skipped: number; sold: number | null; sales: number }[];
  for (const r of rows) { t[r.bucket] = r.n; t.all += r.n; }
  const refused = rows.find((r) => r.bucket === "refused");
  if (refused?.sales) t.refusedSales = refused.sold ?? 0;
  const x = db().prepare("select coalesce(sum(fresh), 0) fresh, coalesce(sum(locked and bucket in ('refused', 'passing', 'unset') and not skip), 0) locked, coalesce(sum(skip and bucket in ('refused', 'passing', 'unset')), 0) skipped from item where workspace_id = ? and list_id = ?").get(workspaceId, listId) as { fresh: number; locked: number; skipped: number };
  return { ...t, ...x, hasSales: rows.some((r) => r.sales > 0) };
}

export type Filter = { show?: string; q?: string; page?: number; size?: number };
export function findItems(workspaceId: string, listId: string, { show = "", q = "", page = 1, size = 50 }: Filter): { items: ItemRow[]; found: number } {
  const where = ["workspace_id = ?", "list_id = ?"], given: (string | number)[] = [workspaceId, listId];
  if (["refused", "passing", "look", "unset", "fine"].includes(show)) { where.push("bucket = ?"); given.push(show); }
  if (show === "fresh") where.push("fresh = 1");
  if (q.trim()) { where.push("(instr(lower(name), ?) or instr(barcode, ?) or instr(lower(department), ?))"); const s = q.trim().toLowerCase(); given.push(s, s, s); }
  const sql = where.join(" and ");
  return {
    items: db().prepare(`select * from item where ${sql} order by coalesce(sold, 0) desc, row limit ? offset ?`).all(...given, size, (Math.max(1, page) - 1) * size) as ItemRow[],
    found: (db().prepare(`select count(*) n from item where ${sql}`).get(...given) as { n: number }).n,
  };
}

type Ready = { rows: ItemRow[]; told: Map<string, Remembered>; place: Place };
function readyToApprove(ws: Shop, list: ItemList): Ready {
  if (list.status !== "checked") throw new Oops(409, list.status === "approved" ? "This list is already approved." : "Check the columns first.");
  const place = rulesFor(ws, ws.data.get<Store>("store", list.store_id).place);
  const rows = db().prepare("select * from item where workspace_id = ? and list_id = ? and bucket in ('refused', 'passing', 'unset') and skip = 0 order by row").all(ws.id, list.id) as ItemRow[];
  if (!rows.length) throw new Oops(409, "There is nothing to change in this list.");
  return { rows, told: rememberedFor(ws.id, place.id), place };
}
const wordFor = (list: ItemList, i: ItemRow) => (newFlag(i.flag === null ? undefined : !!i.flag, i.answer) ? list.yes_word : list.no_word);

/** Keeps the finished file, then writes the approved changes down with the official words as they are today, and locks the list. */
export async function approve(ws: Shop, list: ItemList): Promise<{ changes: number }> {
  const { rows, told, place } = readyToApprove(ws, list), round = list.round + 1;
  // The rules may have changed since this list was checked. Nobody approves an answer that we would not give today.
  const loaded = hasList(place), moved = rows.filter((i) => check(i, i.code ?? undefined, place, answerOf(told.get(i.key)), loaded).answer !== i.answer);
  if (moved.length) { recheck(ws, place, moved.map((i) => i.key)); throw new Oops(409, `The rule for ${moved.length === 1 ? moved[0].name : `${moved.length} items`} changed after you uploaded this list. Look at it again, then approve.`, "rule_changed"); }
  const made = buildFile(ws.id, list, rows.map((i) => ({ row: i.row, after: wordFor(list, i) })));
  const kept = await storeFile(ws, made);
  try {
    const at = new Date().toISOString(), on = today(ws);
    const put = db().prepare(`insert into change (id, workspace_id, list_id, round, row, barcode, name, before, after, why, words, title, url, read_on, decided_by, approved_by, approved_at)
      values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    db().transaction(() => {
      // A colleague may have answered something while the file was being stored.
      const last = ws.data.get<ItemList>("item_list", list.id, "That list"), now = readyToApprove(ws, last);
      if (JSON.stringify([last, now.rows]) !== JSON.stringify([list, rows])) throw new Oops(409, "The list changed just now. Look at it again, then approve.", "changed");
      for (const i of rows) {
        const v = JSON.parse(i.verdict) as Verdict, s = sourceOf(v.ref), person = now.told.get(i.key);
        put.run(randomUUID(), ws.id, list.id, round, i.row, i.barcode, i.name, i.flag_raw, wordFor(list, i),
          v.why, s.words, s.title, s.url, s.read, person ? person.user_name : "SnapFlag, from the rule", ws.userName, at);
      }
      ws.data.update("item_list", list.id, { status: "approved", round, approved_by: ws.userName, approved_at: at, approved_on: on, loaded_by: null, loaded_at: null, loaded_on: null });
      ws.data.insert("approved_file", { list_id: list.id, round, file_id: kept, name: made.name, encoding: made.encoding, approved_on: on });
    })();
  } catch (e) { deleteFile(ws.id, kept); throw e; }
  return { changes: rows.length };
}

/** Opens an approved list for changes. The record and the file of the approval stay. */
export async function reopen(ws: Shop, list: ItemList): Promise<void> {
  if (list.status !== "approved") throw new Oops(409, "This list is not approved.");
  // Lists approved before we kept the files get their copy now, while it can still be made.
  const made = keptFile(ws.id, list.id, list.round) ? undefined : buildFile(ws.id, list, changesOf(ws.id, list));
  const kept = made && await storeFile(ws, made);
  try {
    db().transaction(() => {
      if (ws.data.get<ItemList>("item_list", list.id, "That list").status !== "approved") throw new Oops(409, "This list is not approved.");
      if (made) ws.data.insert("approved_file", { list_id: list.id, round: list.round, file_id: kept, name: made.name, encoding: made.encoding, approved_on: list.approved_on });
      ws.data.update("item_list", list.id, { status: "checked", approved_by: null, approved_at: null, approved_on: null });
    })();
  } catch (e) { if (kept) deleteFile(ws.id, kept); throw e; }
}

export const changesOf = (workspaceId: string, list: Pick<ItemList, "id" | "round">) =>
  db().prepare("select * from change where workspace_id = ? and list_id = ? and round = ? order by row").all(workspaceId, list.id, list.round) as Change[];

type Made = { bytes: Uint8Array<ArrayBuffer>; name: string; encoding: Encoding };
/** The store's own file with only the approved cells changed. Without a SNAP column, a new three-column file. Text is still in UTF-8 here. */
function buildFile(workspaceId: string, list: ItemList, changes: { row: number; after: string }[]): Made {
  const c = JSON.parse(list.columns) as Columns, base = list.name.replace(/\.[^.]{1,5}$/, "");
  if (c.flag === undefined) {
    const rows = db().prepare("select barcode, name, answer from item where workspace_id = ? and list_id = ? and answer <> 'look' and skip = 0 order by row").all(workspaceId, list.id) as ItemRow[];
    const lines = rows.map((r) => [r.barcode, r.name, r.answer === "allowed" ? list.yes_word : list.no_word].map((x) => csvCell(x, ",")).join(","));
    return { bytes: encode(["barcode,name,SNAP", ...lines, ""].join("\r\n"), "utf-8"), name: `${base}-snap.csv`, encoding: "utf-8" };
  }
  const file = openList({ id: workspaceId }, list), locked = file.locked(c.flag)?.rows;
  const bytes = file.write(c.flag, new Map(changes.filter((x) => !locked?.has(x.row)).map((x) => [x.row, x.after])));
  const end = { csv: /\.(csv|txt|tsv)$/i.exec(list.name)?.[1] ?? "csv", xlsx: "xlsx", xml: "xml" }[list.format];
  return { bytes, name: `${base}-snap.${end}`, encoding: list.format === "xlsx" ? "utf-8" : list.encoding };
}
const storeFile = async (ws: Shop, made: Made) => (await saveFile(ws.id, ws.userId, made, LIST_TYPES)).id;
const keptFile = (workspaceId: string, listId: string, round: number) =>
  db().prepare("select file_id, name, encoding from approved_file where workspace_id = ? and list_id = ? and round = ?").get(workspaceId, listId, round) as { file_id: string; name: string; encoding: Encoding } | undefined;

/** The file of the approval that counts now, or of an earlier one: the copy we kept that day. */
export function finishedFile(workspaceId: string, list: ItemList, round?: number): { bytes: Uint8Array<ArrayBuffer>; name: string; type: string } {
  if (round === undefined && list.status !== "approved") throw new Oops(409, "An owner has to approve the changes first.", "not_approved");
  const kept = keptFile(workspaceId, list.id, round ?? list.round);
  let made: Made;
  if (kept) made = { bytes: new Uint8Array(readFile(workspaceId, kept.file_id).data), name: kept.name, encoding: kept.encoding };
  else if (list.status === "approved" && (round ?? list.round) === list.round) made = buildFile(workspaceId, list, changesOf(workspaceId, list));
  else throw notFound("That file");
  const bytes = made.encoding === "utf-8" ? made.bytes : encode(new TextDecoder("utf-8", { ignoreBOM: true }).decode(made.bytes), made.encoding);
  const end = made.name.slice(made.name.lastIndexOf(".") + 1).toLowerCase();
  const type = end === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : end === "xml" ? "application/xml" : made.encoding === "utf-8" ? "text/csv; charset=utf-8" : "text/csv";
  return { bytes, name: round === undefined ? made.name : made.name.replace(/(\.[^.]+)$/, `-approval-${round}$1`), type };
}

export type Approval = { round: number; changes: number; by: string; on: string; file: boolean };
/** Every approval of this list, newest first. */
export const approvalsOf = (ws: { id: string }, listId: string): Approval[] =>
  (db().prepare(`select c.round, count(*) changes, c.approved_by by, max(c.approved_at) at, max(f.approved_on) kept
    from change c left join approved_file f on f.list_id = c.list_id and f.round = c.round where c.workspace_id = ? and c.list_id = ? group by c.round order by c.round desc`).all(ws.id, listId) as { round: number; changes: number; by: string; at: string; kept: string | null }[])
    .map(({ at, kept, ...r }) => ({ ...r, on: kept ?? dayOf(ws, at), file: !!kept }));

export function recordCsv(workspaceId: string, list: ItemList): string {
  const rows = db().prepare("select * from change where workspace_id = ? and list_id = ? order by round, row").all(workspaceId, list.id) as Record<string, unknown>[];
  return csv(["round", "row", "barcode", "name", "before", "after", "why", "words", "title", "url", "read_on", "decided_by", "approved_by", "approved_at"], rows);
}

/** Why this person can't delete a list, or null. Once it was approved only an owner can, also after it was reopened. */
export function keptFrom(ws: { id: string; role?: string }, list: ItemList): string | null {
  if (!list.kept_at || ws.role === "owner") return null;
  const owners = (db().prepare("select u.name from member m join user u on u.id = m.userId where m.organizationId = ? and m.role = 'owner' order by m.createdAt").all(ws.id) as { name: string }[]).map((o) => o.name);
  return `This list was approved, so it is kept. Only an owner can delete it.${owners.length ? ` Ask ${owners.length > 3 ? `${owners.slice(0, 3).join(", ")} or another owner` : owners.join(" or ")}.` : ""}`;
}
/** Deletes a list, its items, its approvals and their files, and the file it came from. */
export function removeList(ws: Shop & { role: string }, id: string): ItemList {
  const list = ws.data.get<ItemList>("item_list", id, "That list"), blocked = keptFrom(ws, list);
  if (blocked) throw new Oops(403, blocked, "owner_only");
  const files = (db().prepare("select file_id from approved_file where workspace_id = ? and list_id = ?").all(ws.id, id) as { file_id: string }[]).map((f) => f.file_id);
  ws.data.remove("item_list", id);
  for (const f of [...files, list.file_id]) if (f) try { deleteFile(ws.id, f); } catch { /* already gone */ }
  return list;
}

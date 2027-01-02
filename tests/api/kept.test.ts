import Database from "better-sqlite3";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { beforeEach, expect, test } from "vitest";
import { type ItemList, approvalsOf, approve } from "@/product/lists";
import { db, migrate } from "@/server/db";
import { getFile } from "@/server/files";
import { scoped } from "@/server/scoped";
import { Browser, join, type Person, signUp } from "./helpers";
import { CSV, listOf, storeOf } from "./shop";

const words = "This list was approved, so it is kept. Only an owner can delete it. Ask ";
const first = CSV.replace("COCA COLA 20Z,GROCERY,TRUE", "COCA COLA 20Z,GROCERY,FALSE").replace("CHIPS,SNACKS,FALSE", "CHIPS,SNACKS,TRUE");
const second = first.replace("MISC 4417,GROCERY,TRUE", "MISC 4417,GROCERY,FALSE");
const row = (id: string) => db().prepare("select * from item_list where id = ?").get(id) as ItemList | undefined;
const kept = (id: string) => db().prepare("select round, file_id from approved_file where list_id = ? order by round").all(id) as { round: number; file_id: string }[];
const files = () => (db().prepare("select count(*) n from file where workspace_id = ?").get(o.ws) as { n: number }).n;
const text = async (p: Browser, id: string, n?: number) => { const r = await p.get(`/api/lists/${id}/file${n === undefined ? "" : `?approval=${n}`}`); return { status: r.status, body: await r.text(), name: decodeURIComponent(/filename\*=UTF-8''(.+)/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "") }; };
async function refused(id: string) { const r = await m.call("DELETE", `/api/lists/${id}`); expect(r.status).toBe(403); expect(await r.json()).toMatchObject({ error: words + o.email.split("@")[0] + ".", code: "owner_only" }); expect(row(id)).toBeTruthy(); }

let o: Person, m: Person;
beforeEach(async () => { o = await signUp(); m = await join(o); });
async function twice() {
  const l = await listOf(o, "register.csv", { approved: true });
  await o.ok("DELETE", `/api/lists/${l.id}/approve`);
  const misc = (await o.ok("GET", `/api/lists/${l.id}?show=look`)).items[0];
  await o.ok("POST", `/api/lists/${l.id}/answers`, { items: [misc.id], kind: "soda" });
  await o.ok("POST", `/api/lists/${l.id}/approve`);
  return l.id;
}

test("a member deletes a list that was never approved", async () => {
  const l = await listOf(o);
  await m.ok("DELETE", `/api/lists/${l.id}`);
  expect([row(l.id), files()]).toEqual([undefined, 0]);
});

test("once a list is approved only an owner deletes it, also after it is reopened", async () => {
  const l = await listOf(o, "register.csv", { approved: true });
  await refused(l.id);
  await o.ok("DELETE", `/api/lists/${l.id}/approve`);
  await refused(l.id);
  expect(() => db().prepare("update item_list set kept_at = null where id = ?").run(l.id)).toThrow("never changed");
  const at = kept(l.id).map((f) => getFile(o.ws, f.file_id).path);
  expect(at.map(existsSync)).toEqual([true]);
  await o.ok("DELETE", `/api/lists/${l.id}`);
  expect([row(l.id), files(), at.map(existsSync)]).toEqual([undefined, 0, [false]]);
});

test("the file of every approval is kept as it was, also while the list is open", async () => {
  const id = await twice();
  expect([(await text(m, id, 1)).body, (await text(m, id, 2)).body, (await text(m, id)).body]).toEqual([first, second, second]);
  expect([(await text(m, id)).name, (await text(m, id, 1)).name]).toEqual(["register-snap.csv", "register-snap-approval-1.csv"]);
  expect(approvalsOf({ id: o.ws }, id).map((a) => [a.round, a.changes, a.by, a.file])).toEqual([[2, 3, o.email.split("@")[0], true], [1, 2, o.email.split("@")[0], true]]);
  await o.ok("DELETE", `/api/lists/${id}/approve`);
  expect([(await text(o, id)).status, (await text(o, id, 2)).body, (await text(o, id, 3)).status, (await text(o, id, NaN)).status]).toEqual([409, second, 404, 404]);
  // Nobody removes a kept file by itself, and its row can't point to another.
  expect((await o.call("DELETE", `/api/files/${kept(id)[0].file_id}`)).status).toBe(409);
  expect(() => db().prepare("update approved_file set round = 9 where list_id = ?").run(id)).toThrow("never changed");
  expect((await (await signUp()).get(`/api/lists/${id}/file?approval=1`)).status).toBe(404);
});

test("the dealer's link gives only the file that counts now", async () => {
  const id = await twice(), { url } = (await o.ok("POST", "/api/shares", { do: "make", kind: "item_list", id })).link, at = `/api/shared/${url.split("/s/")[1]}`, dealer = new Browser();
  expect(await (await dealer.get(`${at}?approval=1`)).text()).toBe(second);
  await o.ok("DELETE", `/api/lists/${id}/approve`);
  expect((await dealer.get(`${at}?approval=1`)).status).toBe(409);
});

test("a file in an old Windows encoding is kept and comes back in it", async () => {
  const data = "UPC;Description;SNAP\n041000000034;LAYS POT CHIPS CAF\u00c9;N\n041000000010;WHT BREAD;Y\n";
  const l = await listOf(o, "old.csv", { data: Uint8Array.from(data, (c) => c.charCodeAt(0)), approved: true });
  await o.ok("DELETE", `/api/lists/${l.id}/approve`);
  const back = await o.get(`/api/lists/${l.id}/file?approval=1`);
  expect(Buffer.from(await back.arrayBuffer()).toString("latin1")).toBe(data.replace("\u00c9;N", "\u00c9;Y"));
});

test("an answer given while the list is being approved stops the approval and leaves no file", async () => {
  const l = await listOf(o), n = files(), ws = { id: o.ws, userId: o.userId, userName: "Owner", data: scoped(o.ws) };
  const running = approve(ws, row(l.id)!);
  db().prepare("update item set skip = 1 where list_id = ? and bucket = 'refused'").run(l.id);
  await expect(running).rejects.toThrow("The list changed just now");
  expect([row(l.id)!.status, row(l.id)!.kept_at, files(), kept(l.id)]).toEqual(["checked", null, n, []]);
});

test("lists approved before this version are kept, and get their file when they are reopened", async () => {
  const l = await listOf(o, "register.csv", { approved: true }), open = await listOf(o, "open.csv");
  const dir = mkdtempSync(path(tmpdir(), "kept-")), file = path(dir, "a.db");
  try {
    db().prepare("vacuum into ?").run(file); const d = new Database(file);
    d.exec("drop trigger item_list_kept; drop trigger item_list_stays_kept; drop table approved_file; alter table item_list drop column kept_at"); d.prepare("delete from migrations where name = '0102_kept.sql'").run();
    migrate(d); const mark = (id: string) => (d.prepare("select kept_at from item_list where id = ?").get(id) as { kept_at: string | null }).kept_at;
    expect([mark(l.id), mark(open.id)]).toEqual([row(l.id)!.approved_at, null]); d.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
  db().prepare("delete from file where id = ?").run(kept(l.id)[0].file_id);
  expect([kept(l.id), (await text(o, l.id)).body]).toEqual([[], first]);
  await o.ok("DELETE", `/api/lists/${l.id}/approve`);
  expect((await text(o, l.id, 1)).body).toBe(first);
});

test("deleting a store removes the kept files too", async () => {
  await twice(); await o.ok("DELETE", `/api/stores/${(await storeOf(o)).id}`); expect(files()).toBe(0);
});

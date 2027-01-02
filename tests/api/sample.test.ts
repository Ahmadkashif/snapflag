import { afterEach, expect, test, vi } from "vitest";
import { sampleCsv } from "@/product/sample";
import { workday } from "@/product/seed";
import { db } from "@/server/db";
import { Browser } from "./helpers";

afterEach(() => { vi.useRealTimers(); });

test("the sample store has a finished list, answers and a history, and its new list uses them", async () => {
  const b = new Browser();
  await b.ok("POST", "/api/sample");
  const id = (db().prepare("select id from workspace where sample = 1 order by rowid desc limit 1").get() as { id: string }).id;
  const lists = db().prepare("select name, status, loaded_by, id from item_list where workspace_id = ? order by created_at").all(id) as { name: string; status: string; loaded_by: string | null; id: string }[];
  expect(lists.map((l) => [l.name, l.status, l.loaded_by])).toEqual([["last-month-items.csv", "approved", "Sample register dealer"], ["sample-items.csv", "checked", null]]);
  expect(db().prepare("select count(*) n from change where list_id = ?").get(lists[0].id)).toEqual({ n: 8 });
  expect(db().prepare("select count(*) n from remembered where workspace_id = ?").get(id)).toEqual({ n: 3 });
  expect(db().prepare("select count(*) n from item where list_id = ? and name in ('TAQUITO BEEF ROLLER', 'PEACH TEA 20Z', 'PROTEIN SHAKE VAN') and bucket = 'fine'").get(lists[1].id)).toEqual({ n: 3 });
  const log = db().prepare("select action, at from audit where workspace_id = ? order by id").all(id) as { action: string; at: string }[];
  expect(log.length).toBeGreaterThanOrEqual(10);
  expect(log.map((l) => l.at)).toEqual(log.map((l) => l.at).toSorted());
});

test("the blank tag on the home page answers for every state and keeps nothing", async () => {
  const b = new Browser();
  const { tag, words } = await b.ok("GET", "/api/try?name=TROLLI%20SOUR%20GUMMY%20WRMS") as { tag: { seen: Record<string, { answer: string; ref: string }> }; words: Record<string, { url: string }> };
  expect(tag.seen.VA.answer).toBe("allowed"); expect(tag.seen.IN.answer).toBe("barred"); expect(tag.seen.US.answer).toBe("allowed");
  expect(words[tag.seen.IN.ref].url).toMatch(/^https:/);
  expect((await b.get("/api/try?name=")).status).toBe(400);
  expect((await b.get(`/api/try?name=${"x".repeat(101)}`)).status).toBe(400);
});

const totals = (id: string) => Object.fromEntries((db().prepare("select bucket, count(*) n from item where list_id = ? group by bucket").all(id) as { bucket: string; n: number }[]).map((r) => [r.bucket, r.n]));
// The days a sample may be opened on: before a holiday, after one, and at weekends.
test.each(["2027-01-05", "2027-01-20", "2027-01-31", "2027-02-14", "2027-03-01", "2027-03-17", "2027-06-19", "2027-08-04", "2027-10-06", "2027-12-25", "2028-01-31"])("opened on %s, the dealer came on a working day, and the counts are the same", async (day) => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${day}T17:00:00Z`) });
  await new Browser().ok("POST", "/api/sample");
  const id = (db().prepare("select id from workspace where sample = 1 order by rowid desc limit 1").get() as { id: string }).id;
  const [old, now] = db().prepare("select id, loaded_on, approved_on from item_list where workspace_id = ? order by created_at").all(id) as { id: string; loaded_on: string; approved_on: string }[];
  expect(workday(old.loaded_on)).toBe(true); expect(old.loaded_on > old.approved_on).toBe(true); expect(old.loaded_on < day).toBe(true);
  expect(totals(now.id)).toEqual({ refused: 8, passing: 12, look: 15, fine: 20 });
});
test("working days leave out weekends and federal holidays, also when they are kept on a Friday or a Monday", () => {
  for (const d of ["2026-12-25", "2027-01-01", "2027-01-18", "2027-02-15", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-10-11", "2027-11-11", "2027-11-25", "2027-12-24", "2027-12-31", "2027-01-02", "2027-01-03"]) expect(workday(d), d).toBe(false);
  for (const d of ["2027-01-04", "2027-01-11", "2027-01-25", "2027-02-08", "2027-05-24", "2027-06-21", "2027-09-13", "2027-11-18", "2027-11-26", "2027-12-23"]) expect(workday(d), d).toBe(true);
});
test("each row of the sample has a price that fits the goods", () => {
  const rows = sampleCsv().trim().split("\r\n").slice(1).map((r) => r.split(",")), price = Object.fromEntries(rows.map((r) => [r[1], Number(r[3])]));
  expect(rows.length).toBe(55); for (const r of rows) { expect(r[3]).toMatch(/^\d+\.\d\d$/); expect(Number(r[3])).toBeGreaterThan(0.5); expect(Number(r[3])).toBeLessThan(12); }
  for (const [cheap, dear] of [["BANANA EA", "HRSH KIT KAT KS"], ["SNICKERS BAR", "HRSH KIT KAT KS"], ["COCA COLA 20Z", "BUD LIGHT 6PK"], ["PAPER TOWEL 1RL", "DOG FOOD 4LB"], ["BUD LIGHT 6PK", "MARLBORO RED KS"], ["RAMEN NDL BEEF", "CHKN TENDERS 3PC"]]) expect(price[cheap], `${cheap}, ${dear}`).toBeLessThan(price[dear]);
  for (const x of ["MTN DEW 20Z", "SPRITE 20Z"]) expect(price[x]).toBe(price["COCA COLA 20Z"]);
});

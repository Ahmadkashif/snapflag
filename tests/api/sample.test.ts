import { expect, test } from "vitest";
import { db } from "@/server/db";
import { Browser } from "./helpers";

test("the sample shop has a finished list, answers and a history, and its new list uses them", async () => {
  const b = new Browser();
  await b.ok("POST", "/api/sample");
  const id = (db().prepare("select id from workspace where sample = 1 order by rowid desc limit 1").get() as { id: string }).id;
  const lists = db().prepare("select name, status, loaded_by, id from item_list where workspace_id = ? order by created_at").all(id) as { name: string; status: string; loaded_by: string | null; id: string }[];
  expect(lists.map((l) => [l.name, l.status, l.loaded_by])).toEqual([["last-month-items.csv", "approved", "Sample till dealer"], ["sample-items.csv", "checked", null]]);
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

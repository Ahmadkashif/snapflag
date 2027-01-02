import { afterEach, expect, test, vi } from "vitest";
import { placeFor } from "@/engine/places";
import { db } from "@/server/db";
import { Browser, type Person, signUp } from "./helpers";
import { listOf } from "./shop";

afterEach(() => { vi.useRealTimers(); });
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const row = (id: string) => db().prepare("select * from item_list where id = ?").get(id) as { approved_on: string | null; loaded_on: string | null };
const inZone = async (zone: string) => { const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone }); return p; };
const shared = async (p: Person, id: string) => (await p.ok("POST", "/api/shares", { kind: "item_list", id, do: "make" })).link;
const load = async (url: string) => expect((await new Browser().post(`/api/shared/${url.split("/").at(-1)}`, { by: "Dealer" })).status).toBe(200);

// In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14", "2027-04-14"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-14", "2027-04-14"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15", "2027-04-15"]])("%s: a list is approved and loaded on the day there", async (zone, now, day, last) => {
  at(now);
  const p = await inZone(zone), { id } = await listOf(p, "SECRET-A.csv", { approved: true }); expect(row(id).approved_on).toBe(day);
  // The dealer has no account, so the day is the store's.
  const link = await shared(p, id); expect([link.until, link.opened]).toEqual([last, null]);
  await load(link.url); expect(row(id).loaded_on).toBe(day);
  expect((await p.get("/api/workspace/export")).headers.get("content-disposition")).toContain(day);
});

test("a state's own limits start at midnight at the store", async () => {
  const add = async (zone: string, now: string) => { at(now); return (await (await inZone(zone)).post("/api/stores", { name: "Corner", place: "KS" })).status; };
  expect(await add("America/Chicago", "2027-02-15T01:00:00Z")).toBe(200); expect(await add("America/Chicago", "2027-02-15T06:00:00Z")).toBe(400);
  expect(await add("Pacific/Honolulu", "2027-02-15T06:00:00Z")).toBe(200);
  at("2027-02-15T04:59:00Z"); expect(placeFor("KS").ok).toBe(true); at("2027-02-15T05:00:00Z"); expect(placeFor("KS").ok).toBe(false);
});

test("a new zone doesn't move the day a list was approved or loaded", async () => {
  at("2027-01-15T01:00:00Z");
  const p = await signUp(), { id } = await listOf(p, "SECRET-A.csv", { approved: true }); await load((await shared(p, id)).url);
  const before = row(id); expect([before.approved_on, before.loaded_on]).toEqual(["2027-01-14", "2027-01-14"]);
  for (const zone of ["Pacific/Honolulu", "Pacific/Auckland"]) { await p.ok("PUT", "/api/workspace/zone", { zone }); expect(row(id)).toEqual(before); }
  await p.ok("DELETE", `/api/lists/${id}/approve`); expect(row(id).approved_on).toBeNull();
});

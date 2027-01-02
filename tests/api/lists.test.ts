import { zipSync, strToU8, unzipSync, strFromU8 } from "fflate";
import { expect, test } from "vitest";
import { db } from "@/server/db";
import { join, type Person, signUp } from "./helpers";
import { CSV, listOf, send, storeOf } from "./shop";

const items = async (p: Person, id: string, show = "") => (await p.ok("GET", `/api/lists/${id}?show=${show}`)).items as { id: string; name: string; bucket: string; fresh: number; answer: string }[];
const names = async (p: Person, id: string, show: string) => (await items(p, id, show)).map((i) => i.name).sort();

test("a list comes back with only the SNAP column changed", async () => {
  const p = await signUp(), l = await listOf(p);
  expect(await names(p, l.id, "refused")).toEqual(["LAYS POT CHIPS"]);
  expect(await names(p, l.id, "passing")).toEqual(["COCA COLA 20Z"]);
  expect(await names(p, l.id, "look")).toEqual(["MISC 4417"]);
  expect((await p.get(`/api/lists/${l.id}/file`)).status).toBe(409);
  await p.ok("POST", `/api/lists/${l.id}/approve`);
  const out = await (await p.get(`/api/lists/${l.id}/file`)).text();
  expect(out).toBe(CSV.replace("COCA COLA 20Z,GROCERY,TRUE", "COCA COLA 20Z,GROCERY,FALSE").replace("CHIPS,SNACKS,FALSE", "CHIPS,SNACKS,TRUE"));
  const record = await (await p.get(`/api/lists/${l.id}/record`)).text();
  expect(record).toContain("https://www.in.gov/"); expect(record).toContain("TRUE,FALSE"); expect(record.trim().split("\r\n")).toHaveLength(3);
});

test("windows text and its odd letters survive", async () => {
  const p = await signUp(), text = "UPC;Description;SNAP\n041000000034;LAYS POT CHIPS CAF\u00c9;N\n041000000010;WHT BREAD;Y\n";
  const l = await listOf(p, "old.csv", { data: Uint8Array.from(text, (c) => c.charCodeAt(0)), approved: true });
  expect(Buffer.from(await (await p.get(`/api/lists/${l.id}/file`)).arrayBuffer()).toString("latin1")).toBe(text.replace("É;N", "É;Y"));
});

test("register XML comes back as the same XML", async () => {
  const p = await signUp(), xml = '<?xml version="1.0"?>\n<Items>\n  <Item><UPC>041000000034</UPC><Description>LAYS POT CHIPS</Description><FoodStamp>N</FoodStamp></Item>\n  <Item><UPC>041000000027</UPC><Description>COCA COLA 20Z</Description><FoodStamp>Y</FoodStamp></Item>\n</Items>\n';
  const l = await listOf(p, "items.xml", { data: xml, approved: true });
  expect(await (await p.get(`/api/lists/${l.id}/file`)).text()).toBe(xml.replace("<FoodStamp>N", "<FoodStamp>#").replace("<FoodStamp>Y", "<FoodStamp>N").replace("#", "Y"));
});

test("an Excel file comes back as Excel", async () => {
  const p = await signUp(), cell = (r: string, v: string) => `<c r="${r}" t="inlineStr"><is><t>${v}</t></is></c>`;
  const sheet = `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${[["UPC", "Description", "SNAP"], ["041000000034", "LAYS POT CHIPS", "N"], ["041000000010", "WHT BREAD", "Y"]].map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell("ABC"[c] + (i + 1), v)).join("")}</row>`).join("")}</sheetData></worksheet>`;
  const file = zipSync({
    "[Content_Types].xml": strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
    "_rels/.rels": strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    "xl/workbook.xml": strToU8('<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Items" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    "xl/_rels/workbook.xml.rels": strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
    "xl/worksheets/sheet1.xml": strToU8(sheet),
  });
  const l = await listOf(p, "items.xlsx", { data: new Uint8Array(file), approved: true });
  const back = strFromU8(unzipSync(new Uint8Array(await (await p.get(`/api/lists/${l.id}/file`)).arrayBuffer()))["xl/worksheets/sheet1.xml"]);
  expect(back).toContain("LAYS POT CHIPS"); expect(back.match(/<row r="2">.*?<\/row>/)![0]).toMatch(/>Y</);
});

test("a list without a SNAP column gives a new file, without the open questions", async () => {
  const p = await signUp(), l = await listOf(p, "plain.csv", { data: "UPC,Description\n041000000034,LAYS POT CHIPS\n041000000041,MISC 4417\n", approved: true });
  expect(await (await p.get(`/api/lists/${l.id}/file`)).text()).toBe("barcode,name,SNAP\r\n041000000034,LAYS POT CHIPS,Y\r\n");
});

test("an answer settles the item, is kept for the next list, and can be taken back", async () => {
  const p = await signUp(), l = await listOf(p), [misc] = await items(p, l.id, "look");
  await p.ok("POST", `/api/lists/${l.id}/answers`, { items: [misc.id], kind: "soda" });
  expect(await names(p, l.id, "passing")).toEqual(["COCA COLA 20Z", "MISC 4417"]);
  const next = await listOf(p, "next week.csv", { data: `${CSV}041000000065,CHERRY GUMMY BEARS,CANDY,TRUE,3\r\n` });
  expect(await names(p, next.id, "look")).toEqual([]);
  expect(await names(p, next.id, "fresh")).toEqual(["CHERRY GUMMY BEARS"]);
  const { answers } = await p.ok("GET", "/api/answers");
  await p.ok("DELETE", `/api/answers/${answers[0].id}`);
  expect(await names(p, next.id, "look")).toEqual(["MISC 4417"]);
});

test("nobody can allow alcohol, tobacco or hot food, whatever they answer", async () => {
  const p = await signUp(), l = await listOf(p), all = await items(p, l.id);
  await p.ok("POST", `/api/lists/${l.id}/answers`, { items: [all.find((i) => i.name.startsWith("MARLBORO"))!.id], allowed: true });
  expect((await items(p, l.id)).find((i) => i.name.startsWith("MARLBORO"))!.answer).toBe("barred");
});

test("only an owner approves, and an approved list stays put until it is reopened", async () => {
  const o = await signUp(), l = await listOf(o), m = await join(o);
  expect((await m.post(`/api/lists/${l.id}/approve`)).status).toBe(403);
  const skip = (await items(o, l.id, "passing"))[0];
  await m.ok("POST", `/api/lists/${l.id}/choice`, { items: [skip.id], skip: true });
  expect((await o.ok("POST", `/api/lists/${l.id}/approve`)).changes).toBe(1);
  expect((await m.post(`/api/lists/${l.id}/choice`, { items: [skip.id], skip: false })).status).toBe(409);
  expect((await m.post(`/api/lists/${l.id}/answers`, { items: [skip.id], allowed: true })).status).toBe(409);
  await o.ok("DELETE", `/api/lists/${l.id}/approve`);
  await o.ok("POST", `/api/lists/${l.id}/choice`, { items: [skip.id], skip: false });
  expect((await o.ok("POST", `/api/lists/${l.id}/approve`)).changes).toBe(2);
  expect(db().prepare("select round, count(*) n from change where list_id = ? group by round").all(l.id)).toEqual([{ round: 1, n: 1 }, { round: 2, n: 2 }]);
});

test("states we have not read and files we can't read are refused with a reason", async () => {
  const p = await signUp();
  const no = await p.post("/api/stores", { name: "Austin", place: "TX" });
  expect([no.status, (await no.json()).error]).toEqual([400, expect.stringContaining("Texas")]);
  for (const [name, data] of [["old.xls", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1, 2])], ["empty.csv", "UPC,Description\n"], ["photo.csv", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0])]] as const)
    expect([name, (await send(p, name, data)).status]).toEqual([name, 400]);
  expect((await p.ok("GET", "/api/lists")).lists).toHaveLength(0);
});

test("the counter lookup answers, asks and remembers", async () => {
  const p = await signUp(), { id } = await storeOf(p);
  const ask = (q: string) => p.ok("GET", `/api/check?store=${id}&q=${encodeURIComponent(q)}`);
  expect((await ask("coca cola")).verdict.answer).toBe("barred");
  expect((await ask("widget thing")).verdict.answer).toBe("look");
  expect((await p.ok("POST", "/api/check", { store: id, q: "widget thing", kind: "chips" })).verdict.answer).toBe("allowed");
  expect((await ask("widget thing")).toldBy).toBe(p.email.split("@")[0]);
});

test("changing a store's state checks its open lists again", async () => {
  const p = await signUp(), l = await listOf(p, "gum.csv", { data: "UPC,Description,SNAP\n041000000072,SNICKERS BAR,Y\n041000000010,WHT BREAD,Y\n" });
  expect(await names(p, l.id, "passing")).toEqual(["SNICKERS BAR"]);
  await p.ok("PATCH", `/api/stores/${(await storeOf(p)).id}`, { place: "VA" });
  expect(await names(p, l.id, "passing")).toEqual([]);
});

test("10,000 items are read, checked and stored in under 10 seconds", async () => {
  const p = await signUp(), rows = Array.from({ length: 10_000 }, (_, i) => `${41000100000 + i},${["COCA COLA", "LAYS CHIPS", "MISC", "KIT KAT", "WHT BREAD"][i % 5]} ${i},GROCERY,Y`);
  const start = performance.now(), l = await listOf(p, "big.csv", { data: ["UPC,Description,Department,SNAP", ...rows, ""].join("\n") });
  const took = performance.now() - start;
  expect((await p.ok("GET", `/api/lists/${l.id}`)).found).toBe(10_000);
  expect(took).toBeLessThan(10_000);
  console.log(`10,000 items: ${Math.round(took)} ms`);
});

const hen = "UPC,Description,Department,SNAP\n041000000034,LAYS POT CHIPS,SNACKS,N\n041000000089,ROTISS CHKN,DELI,Y\n";
/** Puts an answer and a verdict back to how they were in December 2026, when every hot food was barred. */
const december = (ws: string, list: string) => {
  db().prepare("update remembered set updated_at = '2026-12-20T10:00:00.000Z' where workspace_id = ?").run(ws);
  db().prepare("update item set answer = 'barred', bucket = 'passing' where list_id = ? and name = 'ROTISS CHKN'").run(list);
};
test("a list approved before the rotisserie chicken law keeps its answer, and the next list asks again", async () => {
  const p = await signUp(), l = await listOf(p, "december.csv", { data: hen });
  await p.ok("POST", `/api/lists/${l.id}/answers`, { items: [(await items(p, l.id, "look"))[0].id], allowed: false });
  await p.ok("POST", `/api/lists/${l.id}/approve`);
  december(p.ws, l.id);
  const file = async () => (await p.get(`/api/lists/${l.id}/file`)).text(), was = await file();
  expect(was).toContain("ROTISS CHKN,DELI,N");
  const next = await listOf(p, "january.csv", { data: hen });
  expect(await names(p, next.id, "look")).toEqual(["ROTISS CHKN"]);
  await p.ok("POST", `/api/lists/${next.id}/answers`, { items: [(await items(p, next.id, "look"))[0].id], allowed: true });
  expect([await file(), await names(p, l.id, "passing")]).toEqual([was, ["ROTISS CHKN"]]);
  // The new answer is from after the law, so it counts from now on.
  expect(await names(p, (await listOf(p, "february.csv", { data: hen })).id, "fine")).toEqual(["ROTISS CHKN"]);
});

test("a list that was still open when a rule changed can't be approved with the old answer", async () => {
  const p = await signUp(), l = await listOf(p, "open.csv", { data: hen });
  december(p.ws, l.id);
  const no = await p.post(`/api/lists/${l.id}/approve`);
  expect([no.status, await no.json()]).toEqual([409, expect.objectContaining({ error: "The rule for ROTISS CHKN changed after you uploaded this list. Look at it again, then approve.", code: "rule_changed" })]);
  expect(await names(p, l.id, "look")).toEqual(["ROTISS CHKN"]);
  expect((await p.ok("POST", `/api/lists/${l.id}/approve`)).changes).toBe(1);
  expect(await (await p.get(`/api/lists/${l.id}/file`)).text()).toBe(hen.replace("SNACKS,N", "SNACKS,Y"));
});

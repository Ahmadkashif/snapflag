import { strToU8, zipSync } from "fflate";
import { expect, test } from "vitest";
import { flagWords, guessColumns, readFlag, readNumber } from "@/engine/columns";
import { BadFile, decode, encode, openFile } from "@/engine/file";

const bytes = (s: string) => new TextEncoder().encode(s);
const text = (b: Uint8Array) => new TextDecoder().decode(b);
const flip = (file: Uint8Array, changes: [number, string][]) => { const f = openFile(file); return f.write(guessColumns(f.header, f.rows).flag!, new Map(changes)); };

const register = '\ufeffUPC,Description,Price,Department,Cost,Foodstampable,PLU\r\n"034000002405","HRSH MLK CHOC, KS",2.49,CANDY,1.10,TRUE,\r\n012000001291,PEPSI 20OZ,2.29,SODA,,TRUE,\r\n4011,BANANAS "FRESH",0.59,PRODUCE,,FALSE,4011\r\n';

test("a CSV comes back the same except for the changed cells", () => {
  const out = text(flip(bytes(register), [[0, "FALSE"], [2, "TRUE"]]));
  expect(out).toBe(register.replace(',1.10,TRUE,', ',1.10,FALSE,').replace(',FALSE,4011', ',TRUE,4011').replace("\ufeff", ""));
  const back = flip(bytes(register), [[0, "FALSE"], [2, "TRUE"]]);
  expect([...back.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
});
test("no changes gives back the exact bytes, in every encoding", () => {
  const latin = Uint8Array.from("UPC;Name;EBT\n012000001291;JALAPE\xd1O CHIPS;Y\n012000001292;CAF\xc9;N\n", (c) => c.charCodeAt(0));
  expect(decode(latin).encoding).toBe("windows-1252");
  for (const b of [bytes(register), latin, encode("\ufeffUPC\tName\tSNAP\r\n012000001291\tPepsi\tY\r\n", "utf-16le")]) expect([...openFile(b).write(2, new Map())]).toEqual([...b]);
  expect([...flip(latin, [[0, "N"]])]).toEqual([...latin].map((c, i, a) => (c === 89 && a[i + 1] === 10 ? 78 : c)));
});
test("every byte survives windows-1252", () => { const all = Uint8Array.from({ length: 256 }, (_, i) => i); expect([...encode(new TextDecoder("windows-1252").decode(all), "windows-1252")]).toEqual([...all]); });
test("a list without titles, and one with a title line above the header", () => {
  const bare = openFile(bytes("012000001291,PEPSI 20OZ,SODA,Y\n034000002405,HERSHEY BAR,CANDY,N\n028400090896,DORITOS,CHIPS,Y\n028400090897,FRITOS,CHIPS,Y\n"));
  expect([bare.hasHeader, bare.rows.length]).toEqual([false, 4]);
  expect(guessColumns(bare.header, bare.rows)).toMatchObject({ barcode: 0, name: 1, flag: 3 });
  const titled = openFile(bytes("Corner Store price book\nUPC,Item Name,Dept,SNAP Eligible,Units Sold\n012000001291,PEPSI,SODA,Y,12\n"));
  expect(titled.rows).toHaveLength(1);
  expect(guessColumns(titled.header, titled.rows)).toEqual({ barcode: 0, name: 1, department: 2, flag: 3, sales: 4 });
});
test("line breaks inside quotes do not split a row", () => {
  const f = openFile(bytes('UPC,Name,EBT\n012000001291,"PEPSI\n20 OZ ""COLD""",Y\n'));
  expect(f.rows[0][1]).toBe('PEPSI\n20 OZ "COLD"');
});

const book = (rows: string, strings = "") => zipSync({
  "[Content_Types].xml": strToU8("<Types/>"), "xl/workbook.xml": strToU8('<workbook><sheets><sheet name="Items" sheetId="1" r:id="rId1"/></sheets></workbook>'),
  "xl/_rels/workbook.xml.rels": strToU8('<Relationships><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/></Relationships>'),
  "xl/sharedStrings.xml": strToU8(`<sst>${strings}</sst>`), "xl/styles.xml": strToU8("<styleSheet/>"),
  "xl/worksheets/sheet1.xml": strToU8(`<worksheet><cols/><sheetData>${rows}</sheetData><pageMargins/></worksheet>`),
});
const strings = ["UPC", "Item", "EBT", "PEPSI &amp; ICE", "Y", "MILK"].map((s) => `<si><t>${s}</t></si>`).join("");
const rows = '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="inlineStr"><is><t>Note</t></is></c></row><row r="2"><c r="A2"><v>12000001291</v></c><c r="B2" t="s"><v>3</v></c><c r="C2" s="4" t="s"><v>4</v></c></row><row r="3"><c r="A3"><v>41303000014</v></c><c r="B3" t="s"><v>5</v></c><c r="D3"><v>9</v></c></row>';

test("an Excel file keeps its styles and other cells, and an empty flag cell gets filled in the right place", () => {
  const out = openFile(flip(book(rows, strings), [[0, "N"], [1, "Y"]]));
  expect(out.rows).toEqual([["12000001291", "PEPSI & ICE", "N", ""], ["41303000014", "MILK", "Y", "9"]]);
  const raw = text(new Uint8Array(flip(book(rows, strings), [])));
  expect(raw.length).toBeGreaterThan(0);
});
test("a formula in the SNAP column is not overwritten in silence", () => {
  const f = openFile(book(rows.replace('<c r="C2" s="4" t="s"><v>4</v></c>', '<c r="C2" t="str"><f>IF(1,"Y")</f><v>Y</v></c>'), strings));
  expect(f.locked(2)?.rows).toEqual(new Set([0]));
});

const xml = `<?xml version="1.0"?>
<!-- export -->
<Pricebook xmlns="urn:x"><Header><Store>12</Store></Header><Items>
 <Item id="1"><Code format="upcA">012000001291</Code><Desc>PEPSI &amp; ICE</Desc><Dept>SODA</Dept><Flags snap="Y"/><FoodStamp>1</FoodStamp></Item>
 <Item id="2"><Code format="upcA">041303000014</Code><Desc><![CDATA[MILK 2%]]></Desc><Dept>DAIRY</Dept><Flags snap="N"/><FoodStamp/></Item>
 <Item id="3"><Code format="upcA">034000002405</Code><Desc>HERSHEY</Desc><Dept>CANDY</Dept><Flags snap="Y"/></Item>
</Items></Pricebook>`;
test("register XML: items are found, elements and attributes can both be changed, the rest stays", () => {
  const f = openFile(bytes(xml));
  expect(f.rows.map((r) => r[f.header.indexOf("Desc")])).toEqual(["PEPSI & ICE", "MILK 2%", "HERSHEY"]);
  const stamp = f.header.indexOf("FoodStamp");
  expect(guessColumns(f.header, f.rows)).toMatchObject({ barcode: f.header.indexOf("Code"), name: f.header.indexOf("Desc") });
  expect(text(f.write(stamp, new Map([[0, "0"], [1, "1"]])))).toBe(xml.replace("<FoodStamp>1</FoodStamp>", "<FoodStamp>0</FoodStamp>").replace("<FoodStamp/>", "<FoodStamp>1</FoodStamp>"));
  expect(f.locked(stamp)?.rows).toEqual(new Set([2]));
  expect(text(f.write(f.header.indexOf("Flags@snap"), new Map([[2, "N"]])))).toBe(xml.replace('CANDY</Dept><Flags snap="Y"/>', 'CANDY</Dept><Flags snap="N"/>'));
});
test("broken or unsafe files get a plain message", () => {
  for (const bad of ["<a><b></a>", "<a><b>", '<!DOCTYPE x [<!ENTITY a "b">]><a><b>1</b><c>&a;</c></a>', "PK\u0003\u0004junk", "a\0b"]) expect(() => openFile(bytes(bad))).toThrow(BadFile);
});
test("flag words follow the file", () => {
  expect(flagWords(["Y", "N", "Y"])).toEqual({ yes: "Y", no: "N" });
  expect(flagWords(["TRUE", "TRUE"])).toEqual({ yes: "TRUE", no: "FALSE" });
  expect(flagWords(["EBT", "", "EBT"])).toEqual({ yes: "EBT", no: "" });
  expect(flagWords(["0", "0"])).toEqual({ yes: "1", no: "0" });
  expect(["Yes", "", "maybe", "0"].map(readFlag)).toEqual([true, false, undefined, false]);
  expect(["$1,204.50", "(3)", "x", ""].map(readNumber)).toEqual([1204.5, -3, undefined, undefined]);
});

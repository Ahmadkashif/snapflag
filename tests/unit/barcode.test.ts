import { expect, test } from "vitest";
import { checkDigit, expandUpcE, hasCheckDigit, listStyle, lookupForm, readBarcode } from "@/engine/barcode";
import { readOklahomaList } from "@/engine/state-list";

test("check digits and short codes", () => {
  expect(checkDigit("03600029145")).toBe(2);
  expect(hasCheckDigit("036000291452")).toBe(true);
  expect(expandUpcE("04252614")).toBe("042100005264");
  expect(expandUpcE("04252615")).toBeUndefined();
});
test("the same product, however the register writes it", () => {
  const forms = ["036000291452", "36000291452", "00036000291452", "0036000291452", "3600029145", "03600029145", "3.6000291452E+10", " 036000-291452"];
  for (const f of forms) expect(readBarcode(f).forms, f).toContain("00036000291452");
  expect(readBarcode("4011").forms).toEqual([]);
  expect(readBarcode("ABC123").forms).toEqual([]);
});
test("a list that leaves check digits off is read that way, even where a code passes by chance", () => {
  const bare = ["01200000129", "03400000240", "02840009089", "04130300001", "07084700101", "01200000159"];
  expect(listStyle(bare)).toBe("no check digit");
  expect(listStyle(bare.map((b) => b + checkDigit(b)))).toBe("full");
  expect(lookupForm("01200000129", "no check digit")).toBe(`0001200000129${checkDigit("01200000129")}`);
});
test("Oklahoma's list is mended", () => {
  const rows = readOklahomaList("gs1_category_hierarchy,gtin,gtin_version,upc,brand_name,product_name,,,\nCandy,00036000291452,GTIN-14,036000291452,ACME,ACME BAR,,,\nCandy,04012345678901,GTIN-14,012345678901,ACME,SWEET,,,\nN/A,,N/A,003600029145,,POP,,,\n");
  expect(rows[0]).toEqual({ code: "00036000291452", name: "ACME BAR", mended: undefined });
  expect(rows[1]).toMatchObject({ code: "04012345678901", name: "ACME SWEET" });
  expect(rows[1].mended).toContain("012345678901");
  expect(rows).toHaveLength(2); // the third is the first again, with its last digit worked out
});

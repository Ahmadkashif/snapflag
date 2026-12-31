import type { Facts } from "../engine/facts.ts";

/** A made-up shop's item list. Codes start with 4, the range kept for a shop's own numbers, so none is a real product's barcode. Sales are made up. */
const rows: [string, string, boolean, number][] = [
  // Refused though the rule allows them
  ["TRAIL MIX NUT RAISIN 6Z", "SNACKS", false, 212], ["NV OATS HNY GRANOLA BAR", "CANDY", false, 184], ["PROTEIN BAR PNT BTR", "CANDY", false, 167.5],
  ["CHOC MILK PINT", "DRINKS", false, 341.25], ["GAL WATER SPRING", "DRINKS", false, 298], ["ORNG JUICE 100% 14OZ", "DRINKS", false, 254.9],
  ["VAN ICE CREAM CUP", "CANDY", false, 143], ["LAYS POT CHIPS 2.6Z", "SNACKS", false, 389.4], ["SUNFLOWER SEEDS 3Z", "CANDY", false, 121], ["APPLE FRSH EA", "PRODUCE", false, 64],
  ["OREO CKY KS", "CANDY", false, 176], ["CLD TURKEY SANDWICH", "DELI", false, 412], ["BEEF JERKY PEPPRD", "SNACKS", false, 367], ["YOGURT STRAW 6Z", "DAIRY", false, 88],
  // Let through though the rule bars them
  ["COCA COLA 20Z", "GROCERY", true, 611], ["MTN DEW 20Z", "GROCERY", true, 402], ["HRSH KIT KAT KS", "GROCERY", true, 233], ["SNICKERS BAR", "GROCERY", true, 257],
  ["TROLLI SOUR GUMMY WRMS", "GROCERY", true, 96], ["GATORADE FRT PNCH 28Z", "GROCERY", true, 318], ["TRIDENT GUM SPRMNT", "GROCERY", true, 74], ["MNSTR ENRGY 16Z", "GROCERY", true, 505],
  ["ARIZONA SWT TEA 23Z", "GROCERY", true, 199], ["TYLENOL 2CT PKT", "GROCERY", true, 58], ["PAPER TOWEL 1RL", "GROCERY", true, 41],
  // Needs a look
  ["BRKFST BURRITO", "DELI", true, 520], ["PIZZA SLICE", "DELI", true, 466], ["CHKN TENDERS 3PC", "DELI", false, 389], ["COLD BREW BLK 11Z", "DRINKS", true, 133], ["FRT PCH 1/2GAL SPCL", "GROCERY", true, 71],
  ["MISC 4417", "GROCERY", true, 36], ["TROPICAL JUICE 16Z", "DRINKS", false, 112], ["LIME SPRKLNG 12Z", "DRINKS", true, 84],
  // Already right
  ["WHT BREAD 20Z", "GROCERY", true, 340], ["2% MILK HALF GAL", "DAIRY", true, 512], ["EGGS LRG DZ", "DAIRY", true, 476], ["AMER CHEESE SLICES", "DAIRY", true, 142], ["CHKN NOODLE SOUP CAN", "GROCERY", true, 97],
  ["RAMEN NDL BEEF", "GROCERY", true, 83], ["PEANUT BTR 16Z", "GROCERY", true, 104], ["CHEERIOS 9Z", "GROCERY", true, 91], ["BANANA EA", "PRODUCE", true, 118], ["RICE LG GRN 2LB", "GROCERY", true, 66],
  ["MARLBORO RED KS", "TOBACCO", false, 2140], ["BUD LIGHT 6PK", "BEER", false, 1320], // Fixed in last month's list, and still right
  ["CHEEZ IT 3Z", "SNACKS", true, 158], ["PNUT SALTED 2Z", "SNACKS", true, 92], ["SPRITE 20Z", "GROCERY", false, 287], ["RED BULL 8.4Z", "GROCERY", false, 402], ["M&M PNT KS", "GROCERY", false, 171],
  ["TAQUITO BEEF ROLLER", "DELI", false, 233], ["PEACH TEA 20Z", "DRINKS", false, 96], ["PROTEIN SHAKE VAN", "DRINKS", true, 148],
  ["AA BATTERIES 4PK", "GENERAL", false, 77], ["DOG FOOD 4LB", "GENERAL", false, 69],
];
const check = (body: string) => { let s = 0; for (let i = 0; i < 11; i++) s += Number(body[i]) * (i % 2 ? 1 : 3); return body + ((10 - (s % 10)) % 10); };
const title = "UPC,Description,Department,Price,Foodstampable,Sales 30 days";
const line = ([name, dept, flag, sold]: (typeof rows)[number], i: number) => `${check(`4000000${String(i + 101).padStart(4, "0")}`)},${name},${dept},${(1.49 + (i % 9) * 0.75).toFixed(2)},${flag ? "TRUE" : "FALSE"},${sold.toFixed(2)}`;
export const sampleCsv = () => [title, ...rows.map(line), ""].join("\r\n");

/** Last month's list: fewer items, and the flags that were fixed since were still wrong. */
const fixedSince = new Set(["CHEEZ IT 3Z", "PNUT SALTED 2Z", "SPRITE 20Z", "RED BULL 8.4Z", "M&M PNT KS", "TAQUITO BEEF ROLLER", "PEACH TEA 20Z", "PROTEIN SHAKE VAN"]);
const wasThere = new Set([...fixedSince, "WHT BREAD 20Z", "2% MILK HALF GAL", "EGGS LRG DZ", "BANANA EA", "PEANUT BTR 16Z", "MARLBORO RED KS", "BUD LIGHT 6PK"]);
export const earlierCsv = () => [title, ...rows.flatMap((r, i) => (wasThere.has(r[0]) ? [line([r[0], r[1], fixedSince.has(r[0]) ? !r[2] : r[2], r[3]], i)] : [])), ""].join("\r\n");
/** What the owner read off the package last month. */
export const earlierAnswers: { name: string; facts: Facts }[] = [{ name: "TAQUITO BEEF ROLLER", facts: { hot: true } }, { name: "PEACH TEA 20Z", facts: { sweetened: true } }, { name: "PROTEIN SHAKE VAN", facts: { milk: true } }];

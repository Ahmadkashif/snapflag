import type { Facts } from "../engine/facts.ts";

/** A made-up store's item list. Codes start with 4, the range kept for a store's own numbers, so none is a real product's barcode. Sales and prices are made up. */
const rows: [name: string, department: string, flag: boolean, sold: number, price: number][] = [
  // Refused though the rule allows them
  ["TRAIL MIX NUT RAISIN 6Z", "SNACKS", false, 212, 3.99], ["NV OATS HNY GRANOLA BAR", "CANDY", false, 184, 1.49], ["PROTEIN BAR PNT BTR", "CANDY", false, 167.5, 2.99],
  ["CHOC MILK PINT", "DRINKS", false, 341.25, 2.49], ["GAL WATER SPRING", "DRINKS", false, 298, 1.99], ["ORNG JUICE 100% 14OZ", "DRINKS", false, 254.9, 2.79],
  ["VAN ICE CREAM CUP", "CANDY", false, 143, 1.99], ["LAYS POT CHIPS 2.6Z", "SNACKS", false, 389.4, 2.79], ["SUNFLOWER SEEDS 3Z", "CANDY", false, 121, 1.99], ["APPLE FRSH EA", "PRODUCE", false, 64, 0.99],
  ["OREO CKY KS", "CANDY", false, 176, 2.49], ["CLD TURKEY SANDWICH", "DELI", false, 412, 5.99], ["BEEF JERKY PEPPRD", "SNACKS", false, 367, 7.49], ["YOGURT STRAW 6Z", "DAIRY", false, 88, 1.79],
  // Let through though the rule bars them
  ["COCA COLA 20Z", "GROCERY", true, 611, 2.69], ["MTN DEW 20Z", "GROCERY", true, 402, 2.69], ["HRSH KIT KAT KS", "GROCERY", true, 233, 3.49], ["SNICKERS BAR", "GROCERY", true, 257, 2.29],
  ["TROLLI SOUR GUMMY WRMS", "GROCERY", true, 96, 2.99], ["GATORADE FRT PNCH 28Z", "GROCERY", true, 318, 3.29], ["TRIDENT GUM SPRMNT", "GROCERY", true, 74, 1.99], ["MNSTR ENRGY 16Z", "GROCERY", true, 505, 3.79],
  ["ARIZONA SWT TEA 23Z", "GROCERY", true, 199, 1.29], ["TYLENOL 2CT PKT", "GROCERY", true, 58, 1.99], ["PAPER TOWEL 1RL", "GROCERY", true, 41, 2.49],
  // Needs a look
  ["BRKFST BURRITO", "DELI", true, 520, 4.49], ["PIZZA SLICE", "DELI", true, 466, 3.49], ["CHKN TENDERS 3PC", "DELI", false, 389, 5.99], ["COLD BREW BLK 11Z", "DRINKS", true, 133, 3.99], ["FRT PCH 1/2GAL SPCL", "GROCERY", true, 71, 2.29],
  ["MISC 4417", "GROCERY", true, 36, 1.99], ["TROPICAL JUICE 16Z", "DRINKS", false, 112, 2.29], ["LIME SPRKLNG 12Z", "DRINKS", true, 84, 1.49],
  // Already right
  ["WHT BREAD 20Z", "GROCERY", true, 340, 3.49], ["2% MILK HALF GAL", "DAIRY", true, 512, 2.99], ["EGGS LRG DZ", "DAIRY", true, 476, 4.29], ["AMER CHEESE SLICES", "DAIRY", true, 142, 4.99], ["CHKN NOODLE SOUP CAN", "GROCERY", true, 97, 2.49],
  ["RAMEN NDL BEEF", "GROCERY", true, 83, 0.79], ["PEANUT BTR 16Z", "GROCERY", true, 104, 3.99], ["CHEERIOS 9Z", "GROCERY", true, 91, 5.99], ["BANANA EA", "PRODUCE", true, 118, 0.79], ["RICE LG GRN 2LB", "GROCERY", true, 66, 3.29],
  ["MARLBORO RED KS", "TOBACCO", false, 2140, 10.99], ["BUD LIGHT 6PK", "BEER", false, 1320, 9.49], // Fixed in last month's list, and still right
  ["CHEEZ IT 3Z", "SNACKS", true, 158, 2.49], ["PNUT SALTED 2Z", "SNACKS", true, 92, 1.29], ["SPRITE 20Z", "GROCERY", false, 287, 2.69], ["RED BULL 8.4Z", "GROCERY", false, 402, 3.29], ["M&M PNT KS", "GROCERY", false, 171, 3.49],
  ["TAQUITO BEEF ROLLER", "DELI", false, 233, 2.49], ["PEACH TEA 20Z", "DRINKS", false, 96, 2.49], ["PROTEIN SHAKE VAN", "DRINKS", true, 148, 4.29],
  ["AA BATTERIES 4PK", "GENERAL", false, 77, 6.99], ["DOG FOOD 4LB", "GENERAL", false, 69, 7.99],
];
const check = (body: string) => { let s = 0; for (let i = 0; i < 11; i++) s += Number(body[i]) * (i % 2 ? 1 : 3); return body + ((10 - (s % 10)) % 10); };
const title = "UPC,Description,Department,Price,Foodstampable,Sales 30 days";
const line = ([name, dept, flag, sold, price]: (typeof rows)[number], i: number) => `${check(`4000000${String(i + 101).padStart(4, "0")}`)},${name},${dept},${price.toFixed(2)},${flag ? "TRUE" : "FALSE"},${sold.toFixed(2)}`;
export const sampleCsv = () => [title, ...rows.map(line), ""].join("\r\n");

/** Last month's list: fewer items, and the flags that were fixed since were still wrong. */
const fixedSince = new Set(["CHEEZ IT 3Z", "PNUT SALTED 2Z", "SPRITE 20Z", "RED BULL 8.4Z", "M&M PNT KS", "TAQUITO BEEF ROLLER", "PEACH TEA 20Z", "PROTEIN SHAKE VAN"]);
const wasThere = new Set([...fixedSince, "WHT BREAD 20Z", "2% MILK HALF GAL", "EGGS LRG DZ", "BANANA EA", "PEANUT BTR 16Z", "MARLBORO RED KS", "BUD LIGHT 6PK"]);
export const earlierCsv = () => [title, ...rows.flatMap((r, i) => (wasThere.has(r[0]) ? [line([r[0], r[1], fixedSince.has(r[0]) ? !r[2] : r[2], r[3], r[4]], i)] : [])), ""].join("\r\n");
/** What the owner read off the package last month. */
export const earlierAnswers: { name: string; facts: Facts }[] = [{ name: "TAQUITO BEEF ROLLER", facts: { hot: true } }, { name: "PEACH TEA 20Z", facts: { sweetened: true } }, { name: "PROTEIN SHAKE VAN", facts: { milk: true } }];

import type { Facts, KindId } from "./facts.ts";
import { readName, type Reading } from "./reader.ts";

/** One product from the open label database. Amounts are per 100 g or 100 ml, in grams, as that database keeps them. */
export type Label = {
  code: string; name: string; brand: string; size: string; categories: string; labels: string; ingredients: string;
  serving: number | null; sugars: number | null; added: number | null; caffeine: number | null; updated: string;
};

const EIGHT_OZ = 2.36588; // 8 US fluid ounces, in units of 100 ml

/** Categories from the label database, most exact first. Only used when the product's name says nothing. */
const byCategory: [RegExp, KindId][] = [
  [/en:(energy-drinks)/, "energy"], [/en:(diet-sodas|diet-cola)/, "dietSoda"], [/en:(sodas|colas)/, "soda"],
  [/en:(chewing-gum|bubble-gum)/, "gum"], [/en:(licorice)/, "licorice"], [/en:(gummi-candies|gummy-candies|jelly-beans|chewy-candies)/, "gummy"], [/en:(hard-candies|lollipops|mints)/, "hardCandy"],
  [/en:(chocolate-candies|bonbons|milk-chocolates|dark-chocolates|chocolate-bars|filled-chocolates|chocolates)(,|$)/, "chocolate"], [/en:(candies|confectioneries)(,|$)/, "candy"],
  [/en:(marshmallows)/, "marshmallow"], [/en:(ice-creams|frozen-desserts|ice-creams-and-sorbets)/, "iceCream"], [/en:(protein-bars)/, "proteinBar"], [/en:(cereal-bars|granola-bars)/, "granolaBar"],
  [/en:(biscuits|cookies)(,|$)/, "cookies"], [/en:(cakes|snack-cakes|brownies|doughnuts)(,|$)/, "snackCake"], [/en:(jerky)/, "jerky"], [/en:(chips-and-fries|crisps|crackers|pretzels|salty-snacks)/, "chips"], [/en:(popcorn)/, "popcorn"],
  [/en:(nuts|peanuts|seeds)(,|$)/, "nuts"], [/en:(sports-drinks)/, "sports"], [/en:(iced-teas|tea-based-beverages)/, "teaDrink"], [/en:(fruit-juices|juices|orange-juices)/, "juice"], [/en:(spring-waters|mineral-waters)/, "water"],
  [/en:(plant-based-milk|soy-milk|almond-milk|oat-based-drinks|plant-based-milk-alternatives)/, "plantMilk"], [/en:(milks)(,|$)/, "milk"],
  [/en:(breads|cheeses|yogurts|meats|canned-foods|frozen-foods|soups|pastas|sauces|condiments|breakfast-cereals|vegetables|eggs|rice|fats|seafood|fermented-milk-products|meals|spreads|fishes|pizzas|sandwiches|dressings)/, "grocery"],
];

const has = (text: string, re: RegExp) => re.test(text);
const round = (n: number) => Math.round(n * 10) / 10;

/** Facts printed on the label. Silence only counts as "no" when there is a real ingredients list to be silent. */
export function labelFacts(l: Label, drink: boolean): Facts {
  const f: Facts = {};
  const text = l.ingredients.toLowerCase().replace(/(may contain|contains?:|made on|produced in|manufactured|processed (in|on)|facility|allergen)[\s\S]*/g, "");
  const full = text.replace(/[^a-z]/g, "").length >= 12 && has(text, /\b(sugar|water|salt|syrup|flavou?rs?|milk|oil|acid|flour|juice|corn|cocoa|color|nuts?|peanuts?|tea|coffee|soda)\b/);
  if (full) {
    f.flour = has(text, /\bflours?\b/) ? true : has(text, /\b(wheat|oats?|barley|rye|malted cereal)\b/) ? undefined : false;
    const sweet = has(text, /\b(sugars?|syrups?|honey|dextrose|fructose|glucose|sucrose|agave|stevia\w*|steviol|reb(audioside)? ?[a-m]|sucralose|aspartame|acesulfame|saccharin|neotame|erythritol|allulose|monk ?fruit|xylitol|sorbitol|maltitol|isomalt|molasses|cane juice|sweeteners?|nectar)\b/);
    f.sweetened = sweet;
    f.artificial = has(text, /\b(sucralose|aspartame|acesulfame|ace-?k|saccharin|neotame|advantame)\b/);
    if (drink) {
      f.milk = has(text.replace(/cream of tartar|creamer|milk thistle|cocoa butter/g, ""), /\b(milk|cream|whey|casein\w*|half and half)\b/) ? true : has(text, /\b(soy|soybeans?|oats?|almonds?|coconut|rice|cashews?|peas?)\b/) ? undefined : false;
      f.carbonated = has(text, /\bcarbonated\b|\bsparkling\b|\bcarbon dioxide\b/);
      // Caffeine or a plant extract alone settles nothing: what we know of the kind stands, or we ask.
      if (has(text, /\b(taurine|guarana|ginseng|glucuronolactone|yerba|mate)\b/)) f.stimulant = true;
      else if (!has(text, /\b(extract|caffeine|ginkgo|botanical)\b/)) f.stimulant = false;
      if (!has(text, /\b(juices?|puree|concentrate)\b/)) f.juice = 0;
    }
  }
  if (has(`${l.name} ${l.labels}`, /100% ?(\w+ ){0,3}juice/i)) f.juice = 100;
  if (has(`${l.name} ${l.labels}`, /sugar[- ]?free|zero sugar/i)) f.sugarFree = true;
  const sane = (n: number | null, top: number) => n !== null && n >= 0 && n <= top;
  if (drink) {
    if (sane(l.sugars, 20)) f.sugar8 = round(l.sugars! * EIGHT_OZ);
    if (sane(l.caffeine, 1.5)) f.caffeine8 = Math.round(l.caffeine! * 1000 * EIGHT_OZ);
  }
  if (l.sugars === 0) f.addedSugar = 0;
  else if (sane(l.added, 100) && l.serving && l.serving > 0 && l.serving < 1000) f.addedSugar = round((l.added! * l.serving) / 100);
  for (const k of Object.keys(f) as (keyof Facts)[]) if (f[k] === undefined) delete f[k];
  return f;
}

/** What the label says the product is, when the register's own name can't be read. */
export function labelKind(l: Label): Reading {
  const byName = readName(`${l.brand.split(",")[0]} ${l.name}`);
  if (byName.kind && !byName.weak) return { ...byName, how: "label", because: `the label says ${l.name.slice(0, 80)}` };
  const cats = l.categories;
  const hit = byCategory.find(([re]) => re.test(cats));
  return hit ? { kind: hit[1], facts: {}, how: "label", because: `the label says ${l.name.slice(0, 80)}` } : { facts: {}, because: "", how: "none" };
}

import { all, any, atLeast, is, no, not, over, type Rule } from "./logic.ts";

/** One thing a place does not allow, with the official words it comes from. */
export type Limit = { id: string; name: string; rule: Rule; words: string; source: string; /** A second text that changes the first. */ also?: Text };
/** Official words with their own source and the day we read them. */
export type Text = { words: string; title: string; url: string; read: string; say: string };
/** Products an official page names one by one. These win over our reading of the definition. */
export type Named = { match: RegExp; allowed: boolean; words: string; source: string };
export type Place = {
  id: string; name: string;
  /** First day the state's own limits count. */
  from?: string;
  /** The day we opened and read the sources. */
  read: string;
  sources: Record<string, { title: string; url: string }>;
  limits: Limit[]; named: Named[];
  /** Things the state's text leaves open. These always go to "needs a look". */
  open?: { rule: Rule; say: string; /** Settled when the barcode was looked up and is not on the state's list. */ settledByList?: boolean }[];
  /** How much the state leaves open, in plain words. Shown to the store. */
  notes: string[];
  contact?: string;
};

const READ = "2026-12-31";
const ecfr = { title: "Code of Federal Regulations, 7 CFR 271.2, \"Eligible foods\"", url: "https://www.ecfr.gov/current/title-7/subtitle-B/chapter-II/subchapter-C/part-271/section-271.2" };
const federalWords = "Any food or food product intended for human consumption except alcoholic beverages, tobacco, and hot foods and hot food products prepared for immediate consumption";

/** Signed on December 23, 2026. Until someone answers, hot rotisserie chicken goes to "needs a look". */
export const rotisserieLaw: Text = {
  title: "Farm, Food, and National Security Act of 2026 (H.R. 11270), section 4101", url: "https://www.govinfo.gov/content/pkg/BILLS-119hr11270enr/html/BILLS-119hr11270enr.htm", read: "2027-01-01",
  words: "by inserting \"hot rotisserie chicken and\" before \"those authorized\"",
  say: "A law signed on December 23, 2026 adds hot rotisserie chicken to the hot foods SNAP can buy. We found no start date for it and no notice to stores yet.",
};

export const federal: Place = {
  id: "US", name: "Federal rule only", read: READ, sources: { cfr: ecfr }, named: [], notes: [],
  limits: [
    { id: "alcohol", name: "Alcohol", rule: is("alcohol"), words: federalWords, source: "cfr" },
    { id: "tobacco", name: "Tobacco", rule: is("tobacco"), words: federalWords, source: "cfr" },
    { id: "hot", name: "Hot food (except hot rotisserie chicken)", rule: is("hot"), words: federalWords, source: "cfr", also: rotisserieLaw },
    { id: "nonfood", name: "Not food", rule: no("food"), words: "Any food or food product intended for human consumption", source: "cfr" },
  ],
};

const notBar = no("bar");
/** Dessert and candy limits only make sense for solid food. */
const solid = no("beverage");

const florida: Place = {
  id: "FL", name: "Florida", from: "2026-04-20", read: READ, contact: "https://app.smartsheet.com/b/form/01981e00c6d278d59f06f5016b1b059e",
  open: [
    { rule: is("gum"), say: "Florida's handbook does not mention gum. Ask the state, then answer here." },
    { rule: is("poppedCorn"), say: "Florida's handbook does not mention caramel corn. Ask the state, then answer here." },
  ],
  sources: {
    book: { title: "Florida Healthy SNAP, Retailer Operational Handbook 1.0", url: "https://healthysnap.myflfamilies.com/retailer/HealthySNAPRetailerOperationalHandbook.pdf" },
    page: { title: "Florida Healthy SNAP, Retailers", url: "https://healthysnap.myflfamilies.com/retailer/index.html" },
  },
  notes: [
    "The handbook's definition leaves out drinks with less than 5 grams of added sugar, but it lists diet sodas as not allowed. We follow the list.",
    "The handbook does not mention gum. We ask you to check with the state.",
  ],
  limits: [
    { id: "soda", name: "Soda", source: "book",
      rule: all(is("beverage"), is("carbonated"), any(is("artificial"), all(is("sweetened"), atLeast("addedSugar", 5))), not(over("juice", 50)), no("kombucha"), no("milk")),
      words: "\"Soda\" means a beverage that is made with carbonated water and that is flavored or sweetened with added sugar or artificial sweeteners [...] does not include carbonated water which is plain or naturally flavored or any beverage that is greater than 50 percent vegetable or fruit juice by volume, or that contains less than five grams of added sugar." },
    { id: "energy", name: "Energy drink", source: "book",
      rule: all(is("beverage"), is("energy"), atLeast("caffeine8", 65), no("coffeeTea")),
      words: "\"Energy drinks\" means a beverage containing at least sixty-five (65) milligrams of caffeine per eight (8) fluid ounces that are advertised as being specifically designed to provide metabolic stimulation or an increase to the consumer's mental or physical energy. \"Energy drinks\" do not include coffee or tea or any substantially coffee or tea-based beverage." },
    { id: "candy", name: "Candy", source: "book",
      rule: any(all(solid, is("confection"), no("baking"), notBar, no("marshmallow"), no("gum"), no("trailMix")), all(is("trailMix"), is("candyPieces"))),
      words: "\"Candy\" means a product that involves the preparation of sugar or artificial sweeteners in combination with chocolate, fruits, nuts, caramels, gummies, and hard candies or other ingredients or flavorings in the form of bars, drops, or pieces." },
    { id: "dessert", name: "Packaged dessert", source: "book",
      rule: all(solid, is("dessert"), no("bakery"), no("chilled"), no("breakfastPastry"), notBar),
      words: "\"Prepared Desserts\" means processed, shelf-stable, ready-to-eat, pre-packaged sweet food intended for immediate consumption without any further preparation." },
  ],
  named: [
    { match: /\b(poppi|zevia(?!.*energy)|la ?croix|perrier|waterloo|bubly(?! burst)|topo chico(?!.*(margarita|hard))|polar seltzer)\b/i, allowed: true, words: "Listed under \"SNAP-Eligible Items\" for soda: Perrier, Poppi, LaCroix, Polar Seltzer, Schweppes, Waterloo, Poland Spring, Bubly, Zevia.", source: "book" },
    { match: /\bsparkling ice\b/i, allowed: false, words: "Listed under \"Ineligible Items\": \"All other similar carbonated and sweetened beverages like: Sparkling Ice\".", source: "book" },
    { match: /\b(gatorade|gatorlyte|powerade|body ?armor)\b(?!.*(bar|chew))/i, allowed: true, words: "Listed under \"SNAP-Eligible Items\": non-carbonated sports drinks like Gatorade, Powerade and Body Armor.", source: "book" },
    { match: /\b(red ?bull|monster|rockstar|bang|c4|celsius|5.?hour|nos|reign|alani|venom|ghost)\b.*\b(energy|shot|drink|oz|can|\d+ ?pk)\b|\b(red ?bull|celsius|rockstar|5.?hour|alani ?nu)\b|\barizona.*energy\b/i, allowed: false, words: "Listed under \"Ineligible Items\" for energy drinks: Red Bull, Monster Energy, Rockstar Energy, Bang Energy, C4 Energy, Celsius, 5-Hour Energy, NOS Energy, Reign, Alani Nu, Venom Energy, Ghost Energy, AriZona Energy.", source: "book" },
    { match: /\b(pop.?tarts?|toaster strudel|breakfast biscuits?)\b/i, allowed: true, words: "Listed under \"SNAP-Eligible Items\": breakfast biscuits, breakfast toaster strudels, Pop-Tarts.", source: "book" },
    { match: /\bcandy pop\b|\bgushers?\b/i, allowed: false, words: "Listed under \"Ineligible Items\" for candy: Gushers, Candy Pop Popcorn.", source: "book" },
  ],
};
const indiana: Place = {
  id: "IN", name: "Indiana", from: "2026-01-01", read: READ, contact: "SmartSNAPInquiries@fssa.IN.gov",
  sources: {
    drinks: { title: "Indiana Smart SNAP, Definition: Sugary drinks (December 15, 2025)", url: "https://www.in.gov/fssa/dfr/snap-food-assistance/smart-snap/smart-snap-retailers/" },
    candy: { title: "Indiana Smart SNAP, Definition: Candy (December 12, 2025)", url: "https://www.in.gov/fssa/dfr/snap-food-assistance/smart-snap/smart-snap-retailers/" },
    page: { title: "Indiana Smart SNAP, Retailers: commonly questioned items", url: "https://www.in.gov/fssa/dfr/snap-food-assistance/smart-snap/smart-snap-retailers/" },
  },
  notes: ["Indiana gives no list of barcodes. It says its list of examples is \"for general guidance purposes only\".", "Candy with flour, such as wafer bars, still counts as candy here."],
  limits: [
    { id: "drinks", name: "Sugary drink", source: "drinks",
      rule: all(is("beverage"), is("sweetened"), no("milk"), no("medical")),
      words: "Non-alcoholic beverages that contain natural or artificial sweeteners. The term does not include beverages that contain milk or milk products, soy, rice or similar milk substitutes, or are exclusively naturally sweetened using natural vegetable and/or fruit juice." },
    { id: "candy", name: "Candy", source: "candy",
      rule: any(all(solid, is("confection"), notBar, no("trailMix"), no("chilled")), all(is("poppedCorn"), solid)),
      words: "A preparation of sugar, honey or other natural or artificial sweeteners in combination with chocolate, fruits, nuts or other ingredients or flavorings in the form of bars, drops or pieces. The term does not include any preparation requiring refrigeration." },
  ],
  named: [
    { match: /\bpedialyte\b/i, allowed: true, words: "\"Pedialyte will be allowable.\"", source: "page" },
    { match: /\b(gatorade|gatorlyte|powerade)\b(?!.*(bar|chew))/i, allowed: false, words: "\"Gatorade or other sports drinks will not be allowed to be purchased with SNAP benefits.\"", source: "page" },
    { match: /\bcelsius\b/i, allowed: false, words: "\"Celsius is an energy drink so would no longer be eligible for purchase with SNAP.\"", source: "page" },
    { match: /\bchoc\w*\.? (chips?|morsels?)\b(?!.*(cookie|muffin|cake|granola|bar))/i, allowed: false, words: "Chocolate chips are listed as not allowed.", source: "page" },
    { match: /\bsprinkles?\b|\bcake decorat/i, allowed: true, words: "\"Sprinkles and other cake decorating toppings\" are listed as allowed.", source: "page" },
  ],
};

const idaho: Place = {
  id: "ID", name: "Idaho", from: "2026-02-15", read: READ, contact: "SNAPWaiver@dhw.idaho.gov",
  sources: { page: { title: "Idaho SNAP Retailer Information Page (updated April 27, 2026)", url: "https://healthandwelfare.idaho.gov/providers/snap-candy-and-soda-restrictions/idaho-snap-retailer-information-page" } },
  open: [{ rule: is("trailMix"), say: "Idaho's page does not mention trail mix. Ask the state, then answer here." }],
  notes: ["Idaho's candy and soda reference sheets did not open for us. We use the definitions on its retailer page.", "Candy that contains flour is allowed here, and powders you mix at home are not soda."],
  limits: [
    { id: "soda", name: "Soda", source: "page",
      rule: all(is("beverage"), is("ready"), is("sweetened"), no("milk"), not(over("juice", 50))),
      words: "\"Soda\" is any nonalcoholic beverage that contains natural or artificial sweeteners. \"Soda\" does not include any beverages: that contain milk or milk substitutes; that are greater than fifty percent (50%) vegetable juice or fruit juice by volume; that require preparation before consumption, such as powders or concentrates." },
    { id: "candy", name: "Candy", source: "page",
      rule: all(solid, any(is("confection"), is("poppedCorn")), no("flour"), no("chilled")),
      words: "\"Candy\" is a preparation of sugar, honey, or other natural or artificial sweeteners combined with chocolate, fruits, nuts, or other ingredients or flavorings in the form of confections, bars, drops, or pieces. \"Candy\" shall not include any preparation containing flour and shall require no refrigeration." },
  ],
  named: [],
};

const montana: Place = {
  id: "MT", name: "Montana", from: "2026-11-01", read: READ, contact: "HealthySNAP@mt.gov",
  sources: { page: { title: "Montana DPHHS, Healthy SNAP Food Restriction: definitions and product answers", url: "https://dphhs.mt.gov/HCSD/SNAP/SNAP-Food-Restriction" } },
  notes: ["Montana counts total sugar, not added sugar, for every 8 fluid ounces. Exactly 10 grams is allowed.", "Montana says to follow its definitions when its product list disagrees, and to tell the state."],
  limits: [
    { id: "candy", name: "Candy", source: "page",
      rule: any(
        all(solid, is("confection"), no("baking"), notBar, no("trailMix"), no("chilled"), no("marshmallow"), not(all(is("gum"), is("sugarFree"))), not(all(is("fruitSnack"), is("realFruit")))),
        all(is("poppedCorn"), solid)),
      words: "A shelf-stable preparation of sugar, honey, or other nutritive or non-nutritive sweeteners, in combination with chocolate, fruits, nuts, or other ingredients, or flavorings, in the form of bars, drops, or pieces. [...] Does not include baking ingredients, fruit snacks made with real fruit and no added sugar, granola, trail mix and similar products that are substantially nut and/or real fruit based, protein bars, or meal replacement bars." },
    { id: "sugar", name: "High-sugar drink", source: "page",
      rule: all(is("beverage"), over("sugar8", 10), not(over("juice", 50)), no("meal"), no("medical"), not(all(is("milk"), no("coffeeTea")))),
      words: "Nonalcoholic beverages that are made with carbonated water or flat water and sweetened with more than 10 g of sugar per 8 fluid ounces. Does not include [...] artificially sweetened beverages, or any beverage that is greater than 50 percent vegetable or fruit juice by volume, meal replacement beverages, medical-grade electrolyte replacement beverages, milk, or milk substitute products." },
    { id: "energy", name: "Energy drink", source: "page",
      rule: all(is("beverage"), any(over("caffeine8", 48), over("caffeineTotal", 140)), is("stimulant"), no("coffeeTea")),
      words: "Beverages that contain more than 6 mg of caffeine per fluid ounce, or more than 140 mg total caffeine per container, plus one or more of the following ingredients: taurine, guarana, glucuronolactone, ginseng, yerba mate, or other stimulants, including herbal stimulants. Does not include coffee, tea, or any beverages that are substantially coffee- or tea-based." },
    { id: "dessert", name: "Packaged dessert", source: "page",
      rule: all(solid, is("dessert"), no("bakery"), no("chilled"), notBar),
      words: "Prepared desserts mean processed, shelf-stable, ready-to-eat, pre-packaged sweet food intended for immediate consumption without any further preparation. [...] Does not include store-made bakery items." },
  ],
  named: [
    { match: /\bpeeps?\b/i, allowed: false, words: "\"Confections marketed as ready-to-eat candy (e.g., Peeps) are restricted.\"", source: "page" },
    { match: /\bpedialyte\b/i, allowed: true, words: "Medical-grade products such as Pedialyte are left out of the high-sugar drink definition.", source: "page" },
  ],
};

const oklahoma: Place = {
  id: "OK", name: "Oklahoma", from: "2026-02-15", read: READ, contact: "ebtsnap@okdhs.org",
  sources: {
    page: { title: "Oklahoma Human Services, Healthy Food Waiver (March 17, 2026)", url: "https://oklahoma.gov/okdhs/ebt/healthyfoodwaiver.html" },
    list: { title: "OK Healthy Food Waiver, Retailer Prohibited Item UPC List (May 13, 2026)", url: "https://oklahoma.gov/okdhs/ebt/retailers.html" },
  },
  open: [
    { rule: is("fruitSnack"), say: "Oklahoma's page does not mention fruit snacks, and its list has only some of them. Ask the state, then answer here." },
    { rule: is("trailMix"), say: "Oklahoma's page does not mention trail mix, and its list has some of them. Ask the state, then answer here." },
    { rule: is("poppedCorn"), say: "Oklahoma's page does not mention caramel corn. Ask the state, then answer here." },
    { rule: all(is("beverage"), is("ready"), is("coffee"), not(no("sweetened"))), settledByList: true, say: "Oklahoma's page says coffee is not a soft drink, but its barcode list bars many sweetened coffee drinks. Look for this barcode in the state's list." },
    { rule: all(is("beverage"), is("carbonated"), no("sweetened")), settledByList: true, say: "Oklahoma's page bars only sweetened drinks, but its barcode list has many unsweetened sparkling waters, such as LaCroix, Bubly and Topo Chico. Look for this barcode in the state's list." },
    { rule: all(is("beverage"), is("ready"), is("coffeeTea"), no("coffee"), no("sweetened")), settledByList: true, say: "Oklahoma's page bars only sweetened tea, but its barcode list has some unsweetened teas. Look for this barcode in the state's list." },
    { rule: all(is("beverage"), no("ready"), is("sweetened")), settledByList: true, say: "Oklahoma's page says drinks prepared at home are allowed, but its barcode list has some sports drink powders. Look for this barcode in the state's list." },
    { rule: is("proteinBar"), say: "Oklahoma's page does not mention protein bars, and its list has some of them. Ask the state, then answer here." },
  ],
  notes: ["Oklahoma publishes a list of barcodes that are not allowed. If an item is on it, we follow the list, even where the state's own page seems to allow it. We mark those so you can ask."],
  limits: [
    { id: "drinks", name: "Soft drink", source: "page",
      rule: all(is("beverage"), is("ready"), is("sweetened"), no("milk"), no("coffee"), not(over("juice", 99))),
      words: "Sweetened beverages, including: carbonated soda, energy drinks, sweetened bottled or canned tea, sweetened bottled or canned lemonade, flavored, sweetened water. Milk, milk substitutes, plain bottled water, 100% juice, coffee, and drinks prepared at home are not considered soft drinks." },
    { id: "candy", name: "Candy", source: "page",
      rule: all(solid, is("confection"), no("baking"), notBar, no("trailMix")),
      words: "Items marketed or sold as candy, including: chocolate bars, hard candies, gummies, caramels, taffy, licorice, mints, chewing gum. Baked goods (such as cookies, cakes, or muffins) and baking ingredients (such as chocolate chips or cocoa powder) are not considered candy." },
  ],
  named: [],
};

const virginia: Place = {
  id: "VA", name: "Virginia", from: "2026-11-01", read: READ, contact: "SNAPHealthy@dss.virginia.gov",
  sources: {
    page: { title: "Virginia Department of Social Services, SNAP Healthy", url: "https://dss.virginia.gov/relief/food-assistance/snap/snap-healthy/" },
    faq: { title: "Virginia SNAP Healthy, Frequently Asked Questions", url: "https://dss.virginia.gov/relief/food-assistance/snap/snap-healthy/frequently-asked-questions/" },
  },
  notes: ["Only fizzy, sweetened drinks are barred here. Candy, still energy drinks and sports drinks are allowed."],
  limits: [
    { id: "fizzy", name: "Fizzy sweetened drink", source: "page",
      rule: all(is("beverage"), is("carbonated"), no("milk"), no("kombucha"), any(is("soda"), all(is("energy"), is("sweetened")), is("artificial"), atLeast("addedSugar", 5))),
      words: "SNAP customers can no longer purchase carbonated sweetened drinks using their SNAP benefits in Virginia. Those beverages include soda, diet soda, \"zero\" soda, carbonated energy drinks or any beverages made with carbonated water and flavored or sweetened with added sugar or artificial sweeteners." },
  ],
  named: [
    { match: /\b(poppi|olipop|culture ?pop)\b/i, allowed: false, words: "Probiotic or \"better-for-you\" sodas: \"those drinks are classified as sodas, so they cannot be purchased using SNAP benefits\".", source: "faq" },
  ],
};

/** States with their own limits that we have read in full. */
export const covered: Place[] = [florida, idaho, indiana, montana, oklahoma, virginia];

export const waivers = {
  title: "NACS, SNAP Purchase Restrictions by State (updated December 30, 2026)",
  url: "https://www.convenience.org/advocate-for-the-industry/issues/snap/snap-restriction-waivers",
};
/** States we say no to, and why. */
export const notCovered: Record<string, { name: string; why: string }> = {
  AR: { name: "Arkansas", why: "limits since July 1, 2026. We could not open the state's own definitions." },
  LA: { name: "Louisiana", why: "limits since February 18, 2026. We could not open the state's own definitions." },
  ND: { name: "North Dakota", why: "limits since November 1, 2026. We have not read the state's own definitions." },
  SC: { name: "South Carolina", why: "limits since November 1, 2026. We could not open the state's own definitions." },
  TX: { name: "Texas", why: "limits since April 1, 2026. We could not open the state's full definitions." },
  UT: { name: "Utah", why: "limits since January 1, 2026. We could not open the state's own definitions." },
  CO: { name: "Colorado", why: "a court put its limits on hold and the case is open." },
  IA: { name: "Iowa", why: "a court put its limits on hold and the case is open." },
  NE: { name: "Nebraska", why: "its limits are on hold, by the NACS list that we read on January 1, 2027." },
  TN: { name: "Tennessee", why: "a court put its limits on hold and the case is open." },
  WV: { name: "West Virginia", why: "a court put its limits on hold and the case is open." },
};
/** Limits that are approved but start later. The federal rule applies until then. */
export const startsLater: Record<string, { name: string; from: string }> = {
  WY: { name: "Wyoming", from: "2027-02-01" }, KS: { name: "Kansas", from: "2027-02-15" }, MO: { name: "Missouri", from: "2027-02-15" },
  HI: { name: "Hawaii", from: "2027-04-01" }, OH: { name: "Ohio", from: "2027-04-01" }, NV: { name: "Nevada", from: "2028-02-01" },
};
/** No approved limits of their own on the day we read. The federal rule is the whole rule. */
export const federalOnly: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", CA: "California", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", GA: "Georgia", IL: "Illinois",
  KY: "Kentucky", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SD: "South Dakota", VT: "Vermont", WA: "Washington", WI: "Wisconsin",
};

export type StateAnswer = { ok: true; place: Place; until?: string } | { ok: false; name: string; why: string };
/** A state without limits of its own. The judge puts every item to the federal limits first, so none are listed here: listing them again would read as the state's own. */
const plain = (id: string, name: string): Place => ({ ...federal, id, name, limits: [] });
const longDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
/** Our public pages have no workspace, so they use the day in New York. */
const publicDay = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
/** The rules for a state on a day, or a polite no. For a store, give the day in its own time zone. */
export function placeFor(code: string, today = publicDay()): StateAnswer {
  const own = covered.find((p) => p.id === code);
  if (own) return { ok: true, place: own };
  if (notCovered[code]) return { ok: false, ...notCovered[code] };
  const later = startsLater[code];
  if (later) return today < later.from ? { ok: true, place: plain(code, later.name), until: later.from } : { ok: false, name: later.name, why: `its own limits started on ${longDay(later.from)}, and we have not read them yet.` };
  if (federalOnly[code]) return { ok: true, place: plain(code, federalOnly[code]) };
  return { ok: false, name: code, why: "we don't know that state." };
}

type Listed = { id: string; name: string };
/** Every state on a day, sorted into the three kinds. Count from here and never from the tables above: a state changes kind the day its limits start. */
export function statesOn(today = publicDay()) {
  const all: Listed[] = [...covered, ...[federalOnly, startsLater, notCovered].flatMap((t) => Object.entries(t).map(([id, s]: [string, string | { name: string }]) => ({ id, name: typeof s === "string" ? s : s.name })))]
    .map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  const own: Listed[] = [], plain: (Listed & { until?: string })[] = [], refused: (Listed & { why: string })[] = [];
  for (const s of all) {
    const a = placeFor(s.id, today);
    if (!a.ok) refused.push({ ...s, why: a.why });
    else if (a.place.limits.length) own.push(s);
    else plain.push({ ...s, until: a.until });
  }
  return { own, plain, refused };
}

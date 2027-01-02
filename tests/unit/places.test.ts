import type { Label } from "../../src/engine/label.ts";
import { describe, expect, it, test } from "vitest";
import { judge, sourceOf } from "../../src/engine/judge.ts";
import { covered, federal, federalOnly, placeFor, startsLater } from "../../src/engine/places.ts";
import { bucketOf, newFlag, totals } from "../../src/engine/report.ts";

const place = (id: string) => { const p = placeFor(id, "2026-12-31"); if (!p.ok) throw new Error(p.why); return p.place; };
/** Examples printed by each state. The product may ask, but must never give the opposite answer. */
const official: Record<string, { allowed: string[]; barred: string[] }> = {
  IN: {
    allowed: ["Protein bar", "Granola bar", "Cereal bar", "Chocolate milk", "Unsweetened bakers chocolate", "No bake cookies", "Honey sticks flavored", "Potato chips", "Ice cream", "Microwave kettle popcorn", "Trail mix", "Fitness protein drink", "Bottled coffee with milk", "Unsweetened coffee", "Unsweetened tea powder", "Sprinkles", "Pedialyte"],
    barred: ["Fruit snacks", "Chocolate covered peanuts", "Chocolate covered raisins", "Chocolate covered pretzels", "Yogurt pretzels", "Marshmallows", "Chewing gum", "Mints", "Candy bar", "Chocolate chips", "Caramel corn", "Kettle corn", "Gatorade", "Sweet tea", "Fountain drink", "Celsius energy"],
  },
  FL: {
    allowed: ["Perrier", "Poppi", "LaCroix", "Polar Seltzer", "Waterloo", "Bubly", "Zevia cola", "Gatorade", "Powerade", "Body Armor", "Pop-Tarts", "Breakfast biscuits", "Toaster strudel"],
    barred: ["Sparkling Ice", "Red Bull", "Monster Energy", "Rockstar Energy", "Bang Energy", "C4 Energy", "Celsius", "5-Hour Energy", "NOS Energy", "Reign Energy", "Alani Nu", "Venom Energy", "Ghost Energy", "AriZona Energy", "Gushers", "Candy Pop Popcorn", "Diet Coke"],
  },
  MT: { allowed: ["Sugar free gum", "Trail mix", "Marshmallows", "Protein bar", "Granola bar", "Pedialyte", "Diet Coke"], barred: ["Peeps", "Bubble gum", "Snickers bar"] },
  OK: { allowed: ["Chocolate chips", "Cocoa powder", "Cookies", "Muffins", "Bottled water", "100% apple juice", "Milk"], barred: ["Coca Cola", "Red Bull", "Sweet tea", "Lemonade", "Hard candy", "Gummy bears", "Caramels", "Taffy", "Licorice", "Mints", "Chewing gum"] },
  VA: { allowed: ["Red wine vinegar", "Gatorade", "Kombucha", "Snickers bar"], barred: ["Poppi", "Olipop", "Coca Cola", "Diet Coke", "Coke Zero"] },
  ID: { allowed: ["Milk", "Kool-Aid powder", "Orange juice 100%"], barred: ["Coca Cola", "Diet Coke", "Skittles", "Gummy bears"] },
};

describe("examples the states print", () => {
  for (const [id, list] of Object.entries(official)) for (const side of ["allowed", "barred"] as const)
    it.each(list[side])(`${id} ${side}: %s`, (name) => {
      const v = judge({ name }, place(id));
      expect(v.answer, v.why).not.toBe(side === "allowed" ? "barred" : "allowed");
    });
});

describe("unknown facts", () => {
  it("asks about flour in Idaho instead of guessing", () => {
    const v = judge({ name: "CHOCOLATE BAR" }, place("ID"));
    expect(v.answer).toBe("look"); expect(v.ask).toContain("flour");
    expect(judge({ name: "CHOCOLATE BAR" }, place("ID"), { answer: { facts: { flour: true } } }).answer).toBe("allowed");
    expect(judge({ name: "CHOCOLATE BAR" }, place("ID"), { answer: { facts: { flour: false } } }).answer).toBe("barred");
  });
  it("asks what a nameless item is", () => expect(judge({ name: "MISC 4417" }, place("OK")).ask).toEqual(["kind"]));
  it("never lets a store's decision beat the federal rule", () => {
    for (const p of [federal, ...covered]) expect(judge({ name: "MARLBORO RED KS" }, p, { answer: { allowed: true } }).answer).toBe("barred");
  });
  it("follows Oklahoma's list over its page", () => {
    const v = judge({ name: "LACROIX LIME" }, place("OK"), { listed: { as: "La Croix Lime" } });
    expect(v.answer).toBe("barred"); expect(sourceOf(v.ref).url).toContain("oklahoma.gov");
  });
});

describe("sources", () => {
  it("gives every rule its words, link and date", () => {
    for (const p of covered) for (const ref of [...p.limits.map((l) => `${p.id}:${l.id}`), ...p.named.map((_, i) => `${p.id}:named:${i}`)]) {
      const s = sourceOf(ref);
      expect(s.words.length, ref).toBeGreaterThan(10); expect(s.url, ref).toMatch(/^https:/); expect(s.read, ref).toMatch(/^\d{4}-\d\d-\d\d$/);
    }
  });
  it("refuses states it has not read", () => { for (const s of ["TX", "LA", "UT", "IA"]) expect(placeFor(s).ok).toBe(false); });
  it("stops using the federal rule the day a state's limits start", () => {
    expect(placeFor("KS", "2027-02-14").ok).toBe(true); expect(placeFor("KS", "2027-02-15").ok).toBe(false);
  });
});

describe("report", () => {
  it("sorts both kinds of mistake", () => {
    expect([bucketOf(false, "allowed"), bucketOf(true, "barred"), bucketOf(true, "allowed"), bucketOf(undefined, "barred"), bucketOf(true, "look")]).toEqual(["refused", "passing", "fine", "unset", "look"]);
  });
  it("leaves unsure, right and skipped cells alone", () => {
    expect([newFlag(true, "look"), newFlag(true, "allowed"), newFlag(true, "barred", true), newFlag(true, "barred"), newFlag(undefined, "allowed")]).toEqual([undefined, undefined, undefined, false, true]);
  });
  it("adds up sales only from the store's own numbers", () => {
    expect(totals([{ flag: false, answer: "allowed" }]).refusedSales).toBeUndefined();
    expect(totals([{ flag: false, answer: "allowed", sold: 12.5 }, { flag: true, answer: "barred", sold: 90 }]).refusedSales).toBe(12.5);
  });
  it("judges 10,000 items in under 10 seconds", () => {
    const start = performance.now();
    for (let i = 0; i < 10_000; i++) judge({ name: `HRSH KIT KAT KS ${i}`, department: "CANDY" }, covered[i % covered.length]);
    expect(performance.now() - start).toBeLessThan(10_000);
  });
});

describe("states that only have the federal rule", () => {
  const plainPlaces = [...Object.keys(federalOnly), ...Object.keys(startsLater)];
  const ask = (code: string, name: string, department?: string) => {
    const p = placeFor(code, "2026-12-31");
    if (!p.ok) throw new Error(code);
    return judge({ name, department }, p.place);
  };
  test.each(plainPlaces)("%s allows soda, candy and chips, and bars beer and batteries", (code) => {
    for (const name of ["COCA COLA 20Z", "HRSH KIT KAT KS", "LAYS POT CHIPS 2.6Z", "MNSTR ENRGY 16Z", "WHT BREAD 20Z"]) expect([name, ask(code, name).answer]).toEqual([name, "allowed"]);
    for (const name of ["BUD LIGHT 6PK", "MARLBORO RED KS", "AA BATTERIES 4PK"]) expect([name, ask(code, name).answer]).toEqual([name, "barred"]);
  });
  test("hot food and names that say nothing still get a question", () => {
    expect(ask("OH", "BRKFST BURRITO").ask).toEqual(["hot"]);
    expect(ask("OH", "MISC 4417").ask).toEqual(["kind"]);
  });
  test("the reason shows the federal words", () => {
    const v = ask("OH", "COCA COLA 20Z");
    expect(v.why).toContain("no limits of its own");
    expect(sourceOf(v.ref).url).toContain("ecfr.gov");
  });
});

describe("ordinary items get a clear answer in the six states with limits of their own", () => {
  const ask = (id: string, name: string, department?: string) => [name, judge({ name, department }, place(id)).answer];
  test.each(covered.map((p) => p.id))("%s", (id) => {
    for (const name of ["WHT BREAD 20Z", "LAYS POT CHIPS 2.6Z", "WHL MILK GAL", "BOTTLED WATER", "ORNG JUICE 100% 14OZ", "BANANAS", "EGGS LG DZ"]) expect(ask(id, name)).toEqual([name, "allowed"]);
    expect(ask(id, "APPLE FRSH EA", "PRODUCE")).toEqual(["APPLE FRSH EA", "allowed"]);
    for (const name of ["COCA COLA 20Z", "BUD LIGHT 6PK", "AA BATTERIES 4PK"]) expect(ask(id, name)).toEqual([name, "barred"]);
    expect(ask(id, "TROLLI SOUR GUMMY WRMS")[1]).toBe(id === "VA" ? "allowed" : "barred");
    expect(ask(id, "DIET COKE 20Z")[1]).toBe(id === "MT" ? "allowed" : "barred");
  });
  test("a stimulant on the label still counts, and an energy drink still gets a question", () => {
    const label = { code: "1", name: "Zero cola", brand: "Made up", size: "20 oz", categories: "en:beverages", labels: "", ingredients: "carbonated water, sucralose, caffeine, panax ginseng extract, natural flavors", serving: 591, sugars: 0, added: 0, caffeine: 0.03, updated: "2026-01-01" } as Label;
    expect(judge({ name: "COKE ZERO 20Z" }, place("MT"), { label }).answer).toBe("barred");
    expect(judge({ name: "COKE ZERO 20Z" }, place("MT"), { label: { ...label, ingredients: "carbonated water, sucralose, caffeine, natural flavors" } }).answer).toBe("allowed");
    expect(judge({ name: "MNSTR ENRGY 16Z" }, place("MT")).answer).not.toBe("allowed");
  });
});

import { describe, expect, it, test } from "vitest";
import { judge, sourceOf } from "../../src/engine/judge.ts";
import { covered, federal, federalOnly, placeFor } from "../../src/engine/places.ts";

const plain = placeFor("GA", "2027-01-01");
const places = [...covered, ...(plain.ok ? [plain.place] : [])];
const ga = places.at(-1)!;
const ask = (name: string, department?: string, place = ga) => judge({ name, department }, place);

describe("rotisserie chicken", () => {
  test.each(["ROTISSERIE CHICKEN", "ROTISS CHKN", "RTSSRE CHICKEN", "CHKN ROTISSERIE WHL", "ROTIS. CHKN 2LB", "ROTISERIE CKN", "ROTISSERY CHIX", "CHICKEN ROTISSARIE LEMON PEPPER", "Rotisserie Chicken w/ sides", "POLLO ROSTIZADO", "ROTISSERIE CHKN HOT & SPICY"])("%s asks whether it is sold hot, and names the law", (name) => {
    for (const p of places) {
      const v = ask(name, undefined, p);
      expect([p.id, v.answer, v.ask]).toEqual([p.id, "look", ["hot"]]);
      expect(v.why).toContain("December 23, 2026");
      expect(sourceOf(v.ref).title).toContain("H.R. 11270");
    }
  });
  test.each([["HOT ROTISSERIE CHICKEN", undefined], ["ROTISS CHKN HOT", undefined], ["ROTISSERIE CHICKEN HOT", "HOT FOOD"]])("%s is hot already, so it asks what the state says", (name, department) => {
    const v = ask(name, department);
    expect([v.answer, v.ask]).toEqual(["look", ["decide"]]); expect(v.why).toContain("no start date");
  });
  test.each(["ROTISSERIE CHICKEN COLD", "COLD ROTISS CHKN", "ROTISSERIE CHKN CHILLED", "FRZN ROTISSERIE CHICKEN"])("%s is ordinary food", (name) => { for (const p of places) expect([p.id, ask(name, undefined, p).answer]).toEqual([p.id, "allowed"]); });
  it("still asks about a cold one that stands with the hot food", () => expect(ask("ROTISSERIE CHICKEN COLD", "HOT FOOD").ask).toEqual(["hot"]));
  it("takes each answer", () => {
    const say = (facts: { hot: boolean }, allowed?: boolean) => judge({ name: "ROTISS CHKN" }, ga, { answer: { facts, allowed } });
    expect(say({ hot: false }).answer).toBe("allowed");
    expect([say({ hot: true }).answer, say({ hot: true }).ask]).toEqual(["look", ["decide"]]);
    expect([say({ hot: true }, true).answer, say({ hot: true }, false).answer]).toEqual(["allowed", "barred"]);
    expect(sourceOf(say({ hot: true }, true).ref).title).toContain("H.R. 11270");
  });
  it("asks again about an answer from before the law was read, and keeps a later one", () => {
    const v = (on: string, answer: object) => judge({ name: "ROTISSERIE CHICKEN" }, ga, { answer: { ...answer, on } }).answer;
    expect([v("2026-12-20", { allowed: false }), v("2026-12-20", { kind: "hotFood" }), v("2027-01-02", { allowed: false }), v("2027-01-02", { kind: "hotFood", allowed: true })]).toEqual(["look", "look", "barred", "allowed"]);
    expect(v("2026-12-20", { facts: { hot: false } })).toBe("allowed");
  });
  it("can be picked by hand for a name we can't read", () => expect(judge({ name: "MISC 4417" }, ga, { answer: { kind: "rotisserie" } }).ask).toEqual(["hot"]));
});

describe("other food", () => {
  test.each([["ROTISSERIE CHICKEN SEASONING", "allowed"], ["LAYS ROTISSERIE CHICKEN CHIPS", "allowed"], ["ROTISSERIE CHICKEN NOODLE SOUP", "allowed"], ["ROTISSERIE TURKEY", "look"], ["ROTISSERIE CHICKEN BAGS", "look"], ["WHL CHKN HOT", "look"], ["FRIED CHKN", "barred"], ["ROTI BREAD", "allowed"]])("%s: %s", (name, answer) => {
    const v = ask(name); expect([name, v.answer]).toEqual([name, answer]); expect(v.why).not.toContain("December 23");
  });
  it("hot food stays barred, with the one exception and both sources", () => {
    for (const [name, answer] of [["ROLLER GRILL TAQUITO", undefined], ["ROTISSERIE TURKEY", { facts: { hot: true } }], ["ROTISSERIE TURKEY", { facts: { hot: true }, allowed: true }]] as const) {
      const v = judge({ name }, ga, { answer });
      expect([v.answer, v.why]).toEqual(["barred", "Hot food can't be bought with SNAP, except hot rotisserie chicken."]);
      const s = sourceOf(v.ref); expect([s.url, s.also?.url]).toEqual([expect.stringContaining("ecfr.gov"), expect.stringContaining("govinfo.gov")]);
    }
  });
  it("lists approved before the law show only what was known then", () => expect(sourceOf("US:hot").also).toBeUndefined());
  it("no place is left out", () => { expect(Object.keys(federalOnly)).toContain("GA"); expect(federal.limits.find((l) => l.id === "hot")?.also?.say).toContain("rotisserie"); });
});

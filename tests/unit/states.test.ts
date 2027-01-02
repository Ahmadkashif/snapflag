import { expect, test } from "vitest";
import { statesOn } from "../../src/engine/places.ts";

const ids = (day: string) => { const s = statesOn(day); return { own: s.own.length, plain: s.plain.length, refused: s.refused.length, later: s.plain.filter((x) => x.until).map((x) => x.id).sort().join(" ") }; };
// Wyoming starts on February 1, 2027. Kansas and Missouri start on February 15.
test.each([
  ["2027-01-31", { own: 6, plain: 34, refused: 11, later: "HI KS MO NV OH WY" }],
  ["2027-02-01", { own: 6, plain: 33, refused: 12, later: "HI KS MO NV OH" }],
  ["2027-02-14", { own: 6, plain: 33, refused: 12, later: "HI KS MO NV OH" }],
  ["2027-02-15", { own: 6, plain: 31, refused: 14, later: "HI NV OH" }],
  ["2027-03-01", { own: 6, plain: 31, refused: 14, later: "HI NV OH" }],
  ["2027-04-01", { own: 6, plain: 29, refused: 16, later: "NV" }],
])("on %s the states are counted by the rules of that day", (day, want) => { expect(ids(day)).toEqual(want); });

test("a state whose limits have started says so in words, and no state is in two lists", () => {
  expect(statesOn("2027-03-01").refused.find((s) => s.id === "WY")?.why).toBe("its own limits started on February 1, 2027, and we have not read them yet.");
  const s = statesOn("2027-03-01"), all = [...s.own, ...s.plain, ...s.refused].map((x) => x.id);
  expect(all.length).toBe(51); expect(new Set(all).size).toBe(51);
});
test("Nebraska says only what we could read, with the source and the day", () => { expect(statesOn("2027-01-05").refused.find((s) => s.id === "NE")?.why).toBe("its limits are on hold, by the NACS list that we read on January 1, 2027."); });

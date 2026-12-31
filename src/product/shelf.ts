import { judge, type Source, sourceOf, type Verdict } from "../engine/judge.ts";
import { covered, placeFor } from "../engine/places.ts";

/** What the rule says about one name, in each state with its own limits and under the federal rule ("US"). Nothing is stored. */
export type Seen = { answer: Verdict["answer"]; why: string; ref: string };
export type Hung = { name: string; seen: Record<string, Seen> };

const plain = placeFor("CA");
const places = [...covered.map((p) => [p.id, p] as const), ...(plain.ok ? [["US", plain.place] as const] : [])];
export const hang = (name: string): Hung => ({ name, seen: Object.fromEntries(places.map(([id, p]) => { const { answer, why, ref } = judge({ name }, p); return [id, { answer, why, ref }]; })) });
/** The official words behind these answers, each once. */
export const wordsFor = (tags: Hung[]): Record<string, Source> => Object.fromEntries(tags.flatMap((t) => Object.values(t.seen).map((s) => [s.ref, sourceOf(s.ref)])));

export const shelf = ["COCA COLA 20Z", "GATORADE FRT PNCH 28Z", "HRSH KIT KAT KS", "OREO CKY KS", "TROLLI SOUR GUMMY WRMS", "ORNG JUICE 100% 14OZ", "BRKFST BURRITO"];

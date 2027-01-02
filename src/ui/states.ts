import { statesOn } from "@/engine/places";

const { own, plain, refused } = statesOn();
const names = new Map([...own, ...plain, ...refused].map((s) => [s.id, s.name]));
export const stateName = (id: string) => names.get(id) ?? id;
const small = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
export const inWords = (n: number) => small[n] ?? String(n);

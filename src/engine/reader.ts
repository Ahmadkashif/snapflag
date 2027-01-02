import { type Facts, type KindId, kinds } from "./facts.ts";
import { clues, departments, doubt, plainFood, seasonal, short } from "./words.ts";

export type Reading = {
  kind?: KindId;
  facts: Facts;
  /** The words that gave it away. */
  because: string;
  /** The words are there, but so are others that make "allowed" doubtful. */
  weak?: boolean;
  how: "name" | "department" | "label" | "person" | "none";
};

/** Writes a register's short name out in full words. */
export function spell(name: string): string {
  return ` ${name.toUpperCase().normalize("NFKD").replace(/[\u0300-\u036f®™©]/g, "").replace(/['’`]/g, "").replace(/\bMI?LK\s*,\s*CHOC\w*/g, "CHOCOLATE MILK").replace(/[_,;:()\[\]"*]/g, " ").replace(/^\s*[A-Z] ?- ?(?=[A-Z])/, " ").replace(/(\d)(?=(?:PK|CT|OZ|LTR|ML)\b)/g, "$1 ")} `
    .split(/\s+/).map((t) => (Object.hasOwn(short, t.replace(/\.$/, "")) ? short[t.replace(/\.$/, "")] : t)).join(" ").trim();
}

/** Facts a name states outright, whatever the product is. */
function stated(text: string): Facts {
  const f: Facts = {};
  if (/\b(ZERO SUGAR|SUGAR ?FREE|SUGARFREE|0 SUGAR|NO SUGAR)\b/.test(text)) { f.sugarFree = true; f.addedSugar = 0; }
  if (/\bUNSWEET\b/.test(text)) { f.sweetened = false; f.artificial = false; f.addedSugar = 0; }
  if (/\b100% ?JUICE\b/.test(text)) f.juice = 100;
  return f;
}

/** Whether a rotisserie chicken is sold hot, if its name says so. "Hot and spicy" is a taste. */
function servedHot(text: string): Facts {
  const t = text.replace(/\b(?:HOT ?(?:&|N|AND) ?SPICY|NASHVILLE HOT|HOT HONEY)\b/g, " ");
  const cold = /\b(?:COLD|CHILLED|REFRIG\w*|FROZEN)\b/.test(t), hot = /\b(?:HOT|WARM|HEATED)\b/.test(t);
  return cold === hot ? {} : { hot };
}

/** Chocolate in a cereal is a flavor. Chocolate with nuts, fruit or chips may be a coating. */
const chocolateMatters = new Set<KindId>(["nuts", "driedFruit", "chips", "popcorn"]);

export function readName(name: string): Reading {
  const text = spell(name);
  for (const c of clues) {
    const m = c.words.exec(text);
    if (!m || c.unless?.test(text)) continue;
    const group = kinds[c.kind].group;
    const weak = group !== "Candy" && group !== "Drinks" && group !== "Never allowed" && (seasonal.test(name) || doubt.test(text.replace(m[0], " ")) || (chocolateMatters.has(c.kind) && /\bCHOCOLATE\b/.test(text)));
    return { kind: c.kind, facts: { ...kinds[c.kind].typical, ...c.facts, ...stated(text), ...(c.kind === "rotisserie" ? servedHot(text) : {}) }, because: m[0].replace(/\s+/g, " ").slice(0, 60), how: "name", weak };
  }
  const plain = seasonal.test(name) ? undefined : plainFood(text);
  if (plain) return { kind: "grocery", facts: { ...kinds.grocery.typical }, because: plain, how: "name" };
  return { facts: {}, because: "", how: "none" };
}

export const readDepartment = (department = "") => departments.find((d) => d.words.test(department));

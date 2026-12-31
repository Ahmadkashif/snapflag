import { type FactKey, type Facts, isKind, type KindId, kinds, questions } from "./facts.ts";
import { type Label, labelFacts, labelKind } from "./label.ts";
import { read } from "./logic.ts";
import { covered, federal, type Limit, type Place } from "./places.ts";
import { readDepartment, readName, spell } from "./reader.ts";

export type Item = { barcode?: string; name: string; department?: string };
/** What a person at the shop told us. It wins over everything we read ourselves. */
export type Answer = { kind?: string; facts?: Facts; /** The shop's own decision, for instance after asking the state. */ allowed?: boolean };
export type Known = {
  label?: Label;
  /** The state's own list has this barcode. `repaired` when the state's column was damaged and we matched the mended code. */
  listed?: { as: string; repaired?: string };
  /** We looked this barcode up in the state's list and it is not there. */
  notListed?: boolean;
  answer?: Answer;
};
export type Source = { words: string; title: string; url: string; read: string };
/** Points at the official words: the place, then the limit's id, "named" and a number, or "list". */
export type Ref = string;
export function sourceOf(ref: Ref): Source {
  const [where, id, n] = ref.split(":");
  const p = covered.find((c) => c.id === where) ?? federal;
  if (id === "list") return { words: "On the state's list of barcodes that are not allowed.", title: p.sources.list?.title ?? "", url: p.sources.list?.url ?? "", read: p.read };
  const l = id === "named" ? p.named[Number(n)] : p.limits.find((x) => x.id === id) ?? p.limits[0];
  return { words: l.words, title: p.sources[l.source].title, url: p.sources[l.source].url, read: p.read };
}
export type Verdict = {
  answer: "allowed" | "barred" | "look";
  /** Why, in one plain sentence. */
  why: string;
  limit?: string;
  ref: Ref;
  kind?: KindId;
  how: "name" | "department" | "label" | "person" | "state list" | "state example" | "none";
  because: string;
  facts: Facts;
  /** What to ask when the answer is "look". "kind" means we don't know what it is; "decide" means the state leaves it open. */
  ask: (FactKey | "kind" | "decide")[];
  /** Items with the same text here can be answered together. */
  group?: string;
  note?: string;
  /** What the name looked like, when the department says otherwise. Only a suggestion for the person to confirm. */
  guess?: KindId;
};

const US = (id: string): Ref => `US:${id}`;
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Facts asked for first. The rest can wait: one answer often settles the item. */
const order: FactKey[] = ["hot", "confection", "dessert", "poppedCorn", "candyPieces", "ready", "carbonated", "sweetened", "artificial", "flour", "chilled", "milk", "coffeeTea", "energy", "addedSugar", "sugar8", "juice", "caffeine8", "caffeineTotal", "stimulant"];

export function judge(item: Item, place: Place, known: Known = {}): Verdict {
  const { label, listed, answer } = known;
  const text = spell(item.name);
  const said = answer?.kind && isKind(answer.kind) ? answer.kind : undefined;
  const name = readName(item.name);
  const dept = readDepartment(item.department);

  // 1. What is it?
  let kind = said, how: Verdict["how"] = "person", because = "you told us", base: Facts = said ? { ...kinds[said].typical } : {}, conflict = "";
  if (!said && name.kind && !name.weak) { kind = name.kind; how = "name"; because = `the name says "${name.because}"`; base = name.facts; }
  if (!kind && label) {
    const l = labelKind(label);
    if (l.kind) { kind = l.kind; how = "label"; because = l.because; base = { ...kinds[l.kind].typical, ...l.facts }; }
  }
  if (!kind && name.kind && name.weak && !place.limits.length) { kind = name.kind; how = "name"; because = `the name says "${name.because}"`; base = name.facts; }
  if (!kind && dept?.suggests) { kind = dept.suggests; how = "department"; because = `it is in your department ${item.department}`; base = { ...kinds[dept.suggests].typical }; if (dept.kind === "candy") delete base.gum; }

  // 2. Does the department say something else?
  if (kind && !said && dept && how !== "department") {
    const group = kinds[kind].group;
    const never = group === "Never allowed" || group === "Medicine";
    if (dept.kind === "barred" && !never) conflict = `The name looks like ${lower(kinds[kind].name)}, but it is in your department ${item.department}.`;
    else if (dept.kind === "hot" && !never && kind !== "fountain") base = { ...base, hot: undefined };
    else if ((dept.kind === "candy" || dept.kind === "energy") && group !== "Candy" && group !== "Drinks" && !never && kind !== "bakingChips") conflict = `The name looks like ${lower(kinds[kind].name)}, but it is in your department ${item.department}.`;
    else if (dept.kind === "energy" && group === "Drinks" && !base.energy) conflict = `The name looks like ${lower(kinds[kind].name)}, but it is in your department ${item.department}.`;
    else if (dept.kind === "drinks" && group !== "Drinks" && !never && group !== "Candy") conflict = `The name looks like ${lower(kinds[kind].name)}, but it is in your department ${item.department}.`;
  }

  const facts: Facts = { ...base };
  const isDrink = facts.beverage === true;
  if (label && kind) {
    const l = labelFacts(label, isDrink);
    // The label can't turn a drink mix into a fizzy drink or a plain product into candy; it fills in and corrects amounts.
    // Silence on the label can't overturn what we know: a cola without the word "carbonated" is still a cola.
    if (facts.ready === false || (facts.carbonated && !l.carbonated)) delete l.carbonated;
    if (facts.sweetened && l.sweetened === false) { delete l.sweetened; delete facts.sweetened; }
    Object.assign(facts, l);
  }
  Object.assign(facts, answer?.facts);
  if (facts.sweetened === false && facts.artificial === undefined) facts.artificial = false;

  const first: Ref = place.limits[0] ? `${place.id}:${place.limits[0].id}` : US("nonfood");
  const verdict = (v: Pick<Verdict, "answer" | "why" | "ref"> & Partial<Verdict>): Verdict => ({ kind, how, because, facts, ask: [], ...v });

  // 3. The shop's own decision, never over a federal limit.
  for (const l of federal.limits) if (kind && read(l.rule, facts).value) return verdict({ answer: "barred", limit: l.name, why: l.id === "nonfood" ? `${kinds[kind].name} can't be bought with SNAP anywhere.` : `${l.name} can't be bought with SNAP anywhere.`, ref: US(l.id) });
  if (answer?.allowed !== undefined) return verdict({ answer: answer.allowed ? "allowed" : "barred", how: "person", because: "you decided this", why: `You decided this is ${answer.allowed ? "allowed" : "not allowed"}.`, ref: first });

  // 4. The state's own list of barcodes.
  if (listed) return verdict({
    answer: "barred", how: "state list", because: `${place.name} lists this barcode as ${listed.as}`, limit: "State list",
    why: `This barcode is on ${place.name}'s list of items that are not allowed.`,
    ref: `${place.id}:list`,
    note: listed.repaired,
  });

  // 5. Products the state names.
  if (!said) {
    const full = `${text} ${label ? `${label.brand} ${label.name}` : ""}`;
    const at = place.named.findIndex((n) => n.match.test(full)), hit = place.named[at];
    if (hit && !conflict && !(hit.allowed && (facts.hot === undefined || name.weak))) return verdict({ answer: hit.allowed ? "allowed" : "barred", how: "state example", because: `${place.name} names it`, why: `${place.name} names this product as ${hit.allowed ? "allowed" : "not allowed"}.`, limit: hit.allowed ? undefined : "Named by the state", ref: `${place.id}:named:${at}` });
  }

  const group = (extra: string) => `${kind ?? text}|${extra}`;
  if (!kind || conflict) {
    if (!kind && !place.limits.length && dept?.kind === "food") return verdict({ answer: "allowed", how: "department", because: `it is in your department ${item.department}`, why: "Food to take home is allowed. This state has no limits of its own.", ref: US("nonfood") });
    return verdict({ kind: undefined, answer: "look", how: "none", because: "", why: conflict || "We can't tell from the name what this is.", ref: first, ask: ["kind"], guess: conflict ? kind : undefined, group: conflict ? `conflict|${kind}|${item.department}` : `kind|${item.department ?? ""}` });
  }

  // 6. The rule, word by word.
  const missing = new Set<FactKey>();
  for (const l of federal.limits) read(l.rule, facts).missing.forEach((k) => missing.add(k));
  if (missing.has("hot")) return verdict({ answer: "look", why: "Food sold hot is not allowed. The same food sold cold is.", ref: US("hot"), ask: ["hot"], group: group("hot") });
  let unsure: Limit | undefined;
  missing.clear();
  for (const l of place.limits) {
    const r = read(l.rule, facts);
    if (r.value) return verdict({ answer: "barred", limit: l.name, why: `${kinds[kind].name}: ${place.name} counts this as "${lower(l.name)}".`, ref: `${place.id}:${l.id}` });
    if (r.value === undefined) { unsure ??= l; r.missing.forEach((k) => missing.add(k)); }
  }
  const open = place.open?.find((o) => !(o.settledByList && known.notListed) && read(o.rule, facts).value !== false);
  if (open) return verdict({ answer: "look", why: open.say, ref: first, ask: ["decide"], group: group("decide") });
  if (unsure) {
    const ask = order.filter((k) => missing.has(k) && questions[k]);
    return verdict({ answer: "look", limit: unsure.name, why: `${kinds[kind].name}: it depends on what the label says.`, ref: `${place.id}:${unsure.id}`, ask: ask.length ? ask.slice(0, 3) : ["kind"], group: group([...missing].sort().join()) });
  }
  return verdict({ answer: "allowed", why: place.limits.length ? `${kinds[kind].name}: none of ${place.name}'s limits covers it.` : "Food to take home is allowed. This state has no limits of its own.", ref: place.limits.length ? `${place.id}:${closest(place, facts).id}` : US("nonfood") });
}

/** The limit a shopper or inspector would think of first. */
const closest = (p: Place, f: Facts) => p.limits.find((l) => (f.beverage ? /drink|soda/i : /candy/i).test(l.name)) ?? p.limits[0];

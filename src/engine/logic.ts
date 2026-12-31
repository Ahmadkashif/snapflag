import type { FactKey, Facts } from "./facts.ts";

/** A rule is a small tree. Reading it with a fact missing gives "unknown", and says which facts would settle it. */
export type Rule =
  | { fact: FactKey; is: boolean }
  | { fact: FactKey; over: number }
  | { fact: FactKey; atLeast: number }
  | { all: Rule[] }
  | { any: Rule[] }
  | { not: Rule };

export const is = (fact: FactKey): Rule => ({ fact, is: true });
export const no = (fact: FactKey): Rule => ({ fact, is: false });
export const over = (fact: FactKey, n: number): Rule => ({ fact, over: n });
export const atLeast = (fact: FactKey, n: number): Rule => ({ fact, atLeast: n });
export const all = (...r: Rule[]): Rule => ({ all: r });
export const any = (...r: Rule[]): Rule => ({ any: r });
export const not = (r: Rule): Rule => ({ not: r });

export type Outcome = { value: boolean | undefined; missing: FactKey[] };

export function read(rule: Rule, facts: Facts): Outcome {
  if ("not" in rule) {
    const o = read(rule.not, facts);
    return { value: o.value === undefined ? undefined : !o.value, missing: o.missing };
  }
  if ("all" in rule || "any" in rule) {
    const stop = "any" in rule; // one true settles "any", one false settles "all"
    const parts = ("any" in rule ? rule.any : rule.all).map((r) => read(r, facts));
    if (parts.some((p) => p.value === stop)) return { value: stop, missing: [] };
    const open = parts.filter((p) => p.value === undefined);
    return open.length ? { value: undefined, missing: [...new Set(open.flatMap((p) => p.missing))] } : { value: !stop, missing: [] };
  }
  const v = facts[rule.fact];
  if (v === undefined) return { value: undefined, missing: [rule.fact] };
  if ("is" in rule) return { value: v === rule.is, missing: [] };
  return { value: "over" in rule ? Number(v) > rule.over : Number(v) >= rule.atLeast, missing: [] };
}

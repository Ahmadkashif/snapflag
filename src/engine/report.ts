import type { Verdict } from "./judge.ts";

/** What the register says now against what the rule says. */
export type Bucket = "refused" | "passing" | "look" | "unset" | "fine";
export const buckets: Record<Bucket, { name: string; say: string }> = {
  refused: { name: "Refused but allowed", say: "Your register turns these down for SNAP. The rule allows them." },
  passing: { name: "Allowed but barred", say: "Your register lets SNAP pay for these. The rule does not." },
  look: { name: "Needs a look", say: "The name alone can't settle these. Answer from the package." },
  unset: { name: "No flag yet", say: "Your file has no yes or no for these. We can fill it in." },
  fine: { name: "Already right", say: "Your flag and the rule agree." },
};

/** `flag` is the register's own yes or no; undefined when the cell is empty or unreadable. */
export function bucketOf(flag: boolean | undefined, answer: Verdict["answer"]): Bucket {
  if (answer === "look") return "look";
  if (flag === undefined) return "unset";
  if (flag === (answer === "allowed")) return "fine";
  return flag ? "passing" : "refused";
}

/** The flag to write, or undefined to leave the store's cell exactly as it was. */
export function newFlag(flag: boolean | undefined, answer: Verdict["answer"], skipped = false): boolean | undefined {
  const b = bucketOf(flag, answer);
  return skipped || b === "look" || b === "fine" ? undefined : answer === "allowed";
}

export type Row = { flag?: boolean; answer: Verdict["answer"]; sold?: number };
export type Totals = Record<Bucket, number> & { all: number; /** Sales of items the register refuses for SNAP. Only when the store's file has sales. */ refusedSales?: number };
export function totals(rows: Iterable<Row>): Totals {
  const t: Totals = { refused: 0, passing: 0, look: 0, unset: 0, fine: 0, all: 0 };
  for (const r of rows) {
    const b = bucketOf(r.flag, r.answer);
    t[b]++; t.all++;
    if (b === "refused" && r.sold !== undefined && Number.isFinite(r.sold)) t.refusedSales = (t.refusedSales ?? 0) + r.sold;
  }
  return t;
}

import type { Metadata } from "next";
import { Do } from "@/client/account-forms";
import { type FactKey, isKind, kinds, questions } from "@/engine/facts";
import type { Remembered } from "@/product/lists";
import { pageWorkspace } from "@/server/page";
import { stateName } from "@/ui/states";
import { day } from "@/ui/verdict";
import { dayOf } from "@/server/zone";
export const metadata: Metadata = { title: "Answers" };
const value = (v: unknown, unit = "") => (v === true ? "yes" : v === false ? "no" : `${v} ${unit}`.trim());
export default async function Page() {
  const ws = await pageWorkspace(), all = ws.data.list<Remembered>("remembered", { order: "updated_at", desc: true, limit: 500 });
  return (
    <>
      <h1>Answers you gave</h1>
      <p>We use these again when the same item is in your next list. If a recipe changed or an answer was wrong, forget it and we ask again. Lists you already approved stay as they are.</p>
      {!all.length && <p>No answers yet. They show here after you answer a question in a list or at the counter.</p>}
      <ul className="lists">{all.map((r) => (
        <li key={r.id}>
          <b className="tag-name">{r.name}</b>
          <span>{[r.kind && isKind(r.kind) && kinds[r.kind].name, r.allowed !== null && (r.allowed ? "Allowed, your decision" : "Not allowed, your decision"), ...Object.entries(JSON.parse(r.facts)).map(([k, v]) => { const x = questions[k as FactKey]; return x && `${x.ask} ${value(v, x.number)}`; })].filter(Boolean).join(". ")}</span>
          <span>{r.user_name}, {day(dayOf(ws, r.updated_at))}, {stateName(r.place)}</span>
          <Do path={`/api/answers/${r.id}`} method="DELETE" confirm={`Forget the answer for ${r.name}?`}>Forget</Do>
        </li>
      ))}</ul>
    </>
  );
}

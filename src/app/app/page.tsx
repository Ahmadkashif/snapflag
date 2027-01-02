import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { ListForm, StoreForm } from "@/client/shop";
import { covered } from "@/engine/places";
import { type ItemList, listTotals, type Store } from "@/product/lists";
import { pageWorkspace } from "@/server/page";
import { stateName } from "@/ui/states";
import { StateSelect } from "@/ui/state-select";
import { day } from "@/ui/verdict";
import { dayOf, today } from "@/server/zone";

export const metadata: Metadata = { title: "Your lists" };
const Place = ({ id, value, today }: { id: string; value?: string; today: string }) => (
  <p data-part="field"><label htmlFor={id}>State</label><StateSelect id={id} value={value} today={today} /><small>Not on the list? <Link href="/states">See why</Link>.</small></p>
);

export default async function Page() {
  const ws = await pageWorkspace(), now = today(ws);
  const stores = ws.data.list<Store>("store"), lists = ws.data.list<ItemList>("item_list", { desc: true });
  if (!stores.length) return (
    <div className="narrow">
      <h1>Add your store</h1>
      <p>The state decides which rule we check against. Next, you upload the item list from your register.</p>
      <StoreForm><Place id="place" today={now} /></StoreForm>
    </div>
  );
  return (
    <>
      <h1>Your lists</h1>
      {stores.map((s) => {
        const mine = lists.filter((l) => l.store_id === s.id);
        return (
          <section key={s.id} className="shop" aria-labelledby={`s-${s.id}`}>
            <h2 id={`s-${s.id}`}>{s.name}</h2>
            <p>{stateName(s.place)}. <Link href={`/states/${covered.some((c) => c.id === s.place) ? s.place : "US"}`}>Read the rule we use</Link></p>
            {mine.length > 0
              ? <ul className="lists">{mine.map((l) => {
                const t = l.status === "mapping" ? undefined : listTotals(ws.id, l.id);
                return (
                  <li key={l.id}>
                    <Link href={`/app/lists/${l.id}`}><b>{l.name}</b></Link>
                    <span>{l.item_count.toLocaleString("en-US")} items, added {day(dayOf(ws, l.created_at))}{l.created_by && ` by ${l.created_by}`}</span>
                    <span>{l.status === "mapping" ? "Next: confirm the columns" : l.status === "approved" ? `Approved by ${l.approved_by}, ${day(l.approved_on!)}${l.loaded_at ? `. In the register since ${day(l.loaded_on!)}` : ""}` : t && `${t.refused + t.passing + t.unset - t.skipped} to change, ${t.look} need a look`}</span>
                  </li>
                );
              })}</ul>
              : <p>No list yet. Export the item list from your register, then upload it here. <Link href="/how-it-works">Where to find it</Link></p>}
            <details open={!mine.length}><summary>Add a list</summary><ListForm store={s.id} first={!mine.length} /></details>
            <details><summary>Change or delete this store</summary>
              <StoreForm store={s}><Place id={`p-${s.id}`} value={s.place} today={now} /></StoreForm>
              {ws.role === "owner" && <Do path={`/api/stores/${s.id}`} method="DELETE" confirm={`Delete ${s.name} with all its lists? This can't be undone.`}>Delete store</Do>}
            </details>
          </section>
        );
      })}
      <details className="shop"><summary>Add another store</summary><StoreForm><Place id="place" today={now} /></StoreForm></details>
    </>
  );
}

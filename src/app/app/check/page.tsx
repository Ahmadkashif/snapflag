import type { Metadata } from "next";
import Link from "next/link";
import { AnswerForm, Correct } from "@/client/shop";
import type { Store } from "@/product/lists";
import { Ask, look } from "@/product/lookup";
import { Oops } from "@/server/errors";
import { pageWorkspace } from "@/server/page";
import { stateName } from "@/ui/states";
import { Badge, Why } from "@/ui/verdict";
export const metadata: Metadata = { title: "Look up an item" };
export default async function Page({ searchParams }: PageProps<"/app/check">) {
  const { q = "", store = "" } = await searchParams, ws = await pageWorkspace(), stores = ws.data.list<Store>("store");
  if (!stores.length) return <><h1>Look up an item</h1><p><Link href="/app">Add your store first</Link>, so we know which state&apos;s rule to use.</p></>;
  const at = stores.find((s) => s.id === store) ?? stores[0], ask = Ask.safeParse({ store: at.id, q });
  let found: ReturnType<typeof look> | undefined, problem = q && !ask.success ? "Type a barcode or at least two letters of a name." : "";
  if (ask.success) try { found = look(ws, ask.data); } catch (e) { if (!(e instanceof Oops)) throw e; problem = e.message; }
  return (
    <div className="narrow">
      <h1>Look up an item</h1>
      <form action="/app/check" method="get" role="search">
        {stores.length > 1 && <p data-part="field"><label htmlFor="store">Store</label><select id="store" name="store" defaultValue={at.id}>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}, {stateName(s.place)}</option>)}</select></p>}
        <p data-part="field"><label htmlFor="q">Barcode or name</label><input id="q" name="q" required maxLength={200} defaultValue={typeof q === "string" ? q : ""} autoComplete="off" autoFocus={!q} /><small>A barcode scanner that types works here too.</small></p>
        <button type="submit">Look up</button>
      </form>
      {problem && <p role="alert" data-part="error">{problem}</p>}
      {found && <section className="act" aria-labelledby="found">
        <h2 id="found" className="tag-name">{found.name}</h2>
        <p><Badge answer={found.verdict.answer} /> in {found.place.name}</p>
        <Why v={found.verdict} />
        <p className="hint">Name taken from {found.from}.{found.toldBy && ` ${found.toldBy} answered this before.`}</p>
        {found.verdict.answer === "look"
          ? <AnswerForm path="/api/check" body={{ store: at.id, q }} ask={found.verdict.ask} />
          : <Correct path="/api/check" body={{ store: at.id, q }} name={found.name} />}
      </section>}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do, ShareLink } from "@/client/account-forms";
import { AnswerForm, ColumnsForm, Correct, Keep } from "@/client/shop";
import { sourceOf, type Verdict } from "@/engine/judge";
import { type Bucket, buckets } from "@/engine/report";
import { approvalsOf, changesOf, findItems, keptFrom, type ItemList, type ItemRow, listTotals, openGroups, openList, type Store } from "@/product/lists";
import { pageWorkspace } from "@/server/page";
import { getShare } from "@/server/share";
import { stateName } from "@/ui/states";
import { Badge, day, Why, Words } from "@/ui/verdict";
import { dayOf } from "@/server/zone";

export const metadata: Metadata = { title: "Item list" };
const count = (n: number) => n.toLocaleString("en-US");
const items = (n: number) => `${count(n)} ${n === 1 ? "item" : "items"}`;
const dollars = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

export default async function Page({ params, searchParams }: PageProps<"/app/lists/[id]">) {
  const { id } = await params, given = await searchParams;
  const text = (k: string) => (typeof given[k] === "string" ? given[k] : "");
  const ws = await pageWorkspace(), list = ws.data.find<ItemList>("item_list", id);
  if (!list) notFound();
  const store = ws.data.get<Store>("store", list.store_id), columns = JSON.parse(list.columns) as Record<string, number | undefined>;
  const kept = keptFrom(ws, list);
  const remove = kept ? <span>{kept}</span> : <Do path={`/api/lists/${id}`} method="DELETE" confirm={list.kept_at ? `Delete ${list.name}, its record and the file of every approval?` : `Delete ${list.name}?`} then="/app">Delete list</Do>;

  if (list.status === "mapping" || (text("columns") && list.status === "checked")) {
    const file = openList(ws, list);
    const seen = file.header.map((_, i) => { const s = new Set<string>(); for (const r of file.rows) { s.add((r[i] ?? "").trim()); if (s.size > 6) return []; } return [...s]; });
    return (
      <>
        <h1>Is this right?</h1>
        <p>We found {items(file.rows.length)} in {list.name}. Check that each column is matched to the right title.</p>
        <ColumnsForm id={id} header={file.header} columns={columns} yes={list.yes_word} no={list.no_word} seen={seen} />
        <h2>The first rows of your file</h2>
        <div className="scroll" tabIndex={0} role="region" aria-label="The first rows of your file"><table>
          <thead><tr>{file.header.map((h, i) => <th key={i} scope="col">{h || `Column ${i + 1}`}</th>)}</tr></thead>
          <tbody>{file.rows.slice(0, 6).map((r, i) => <tr key={i}>{file.header.map((_, c) => <td key={c}>{r[c] ?? ""}</td>)}</tr>)}</tbody>
        </table></div>
        <div className="row end quiet-row">{remove}</div>
      </>
    );
  }

  const t = listTotals(ws.id, id), toChange = t.refused + t.passing + t.unset - t.skipped, approved = list.status === "approved";
  const show = text("show") || (t.refused ? "refused" : t.passing ? "passing" : t.look ? "look" : "all"), q = text("q"), page = Math.max(1, Number(text("page")) || 1);
  const { items: rows, found } = findItems(ws.id, id, { show, q, page });
  const grouped = show === "look" && !q && !approved ? openGroups(ws, id) : undefined;
  const link = (next: Record<string, string>) => `/app/lists/${id}?${new URLSearchParams(Object.entries({ show, q, ...next }).filter(([, v]) => v))}`;
  const tabs = [...(["refused", "passing", "look", "unset", "fine"] as Bucket[]).filter((b) => b !== "unset" || t.unset).map((b) => ({ id: b as string, name: buckets[b].name, n: t[b] })), ...(t.fresh ? [{ id: "fresh", name: "New since last list", n: t.fresh }] : []), { id: "all", name: "All items", n: t.all }];
  const changes = approved ? changesOf(ws.id, list) : [], earlier = approvalsOf(ws, id).filter((a) => !approved || a.round !== list.round);
  return (
    <>
      <p className="crumb"><Link href="/app">Your lists</Link></p>
      <h1>{list.name}</h1>
      <p>{store.name}, {stateName(store.place)}. {items(t.all)}, added {day(dayOf(ws, list.created_at))}.</p>

      {approved ? (
        <section className="act" aria-labelledby="done">
          <h2 id="done">{count(changes.length)} {changes.length === 1 ? "change" : "changes"} approved</h2>
          <p>{list.approved_by} approved on {day(list.approved_on!)}. {list.loaded_at ? `${list.loaded_by} loaded it into the register on ${day(list.loaded_on!)}.` : "Load the file into your register, then scan a few changed items with SNAP to check."}</p>
          {t.look > 0 && <p>{items(t.look)} still {t.look === 1 ? "needs" : "need"} a look and {t.look === 1 ? "keeps its" : "keep their"} old flag in this file. Reopen the list to answer.</p>}
          {t.locked > 0 && <p>{items(t.locked)} can&apos;t be changed in the file{list.locked_why && `: ${list.locked_why}`} Key those in from the printed list.</p>}
          <p className="row"><a className="button" href={`/api/lists/${id}/file`} download>Download the fixed file</a> <Link className="button quiet" href={`/app/lists/${id}/print`}>Printed list</Link> <a className="button quiet" href={`/api/lists/${id}/record`} download>Download the record</a></p>
          <h3>Send it to your register dealer</h3>
          <p>Anyone with this link can see these changes and download the file. Nothing else.</p>
          <div className="quiet-row"><ShareLink kind="item_list" id={id} link={getShare(ws, "item_list", id)} /></div>
          {ws.role === "owner" && <><h3>Change something</h3><div className="quiet-row"><Do path={`/api/lists/${id}/approve`} method="DELETE" confirm="Reopen this list? The record and the file of this approval stay.">Reopen list</Do></div></>}
        </section>
      ) : (
        <section className="act" aria-labelledby="todo">
          <h2 id="todo">{toChange ? `${count(toChange)} ${toChange === 1 ? "flag" : "flags"} to change` : t.look ? "Answer the open questions" : "Every flag agrees with the rule"}</h2>
          {t.look > 0 && <p>{items(t.look)} still {t.look === 1 ? "needs" : "need"} a look. {t.look === 1 ? "It keeps its" : "They keep their"} flag until you answer.</p>}
          {t.refusedSales !== undefined && t.refused > 0 && <p>The {items(t.refused)} your register wrongly refuses sold <b>{dollars(t.refusedSales)}</b> in the period of your file. That is the total of your own sales column, however shoppers paid. It is not a loss.</p>}
          {toChange > 0 && (ws.role === "owner"
            ? <><p>Look through the lists below first. Untick anything you don&apos;t want to change. Your name goes on the record.</p><Do path={`/api/lists/${id}/approve`} confirm={`Approve ${count(toChange)} ${toChange === 1 ? "change" : "changes"} as ${ws.userName}?`}>Approve changes</Do></>
            : <p>An owner has to approve the changes before the fixed file can be downloaded.</p>)}
        </section>
      )}

      {earlier.length > 0 && <section aria-labelledby="earlier">
        <h2 id="earlier">Earlier approvals</h2>
        <ul className="log">{earlier.map((a) => (
          <li key={a.round}>Approval {a.round}: {count(a.changes)} {a.changes === 1 ? "change" : "changes"}, approved by {a.by} on {day(a.on)}. {a.file ? <a href={`/api/lists/${id}/file?approval=${a.round}`} download>Download the file of approval {a.round}</a> : "No copy of this file was kept. Its changes are in the record."}</li>
        ))}</ul>
        {!approved && <p><a href={`/api/lists/${id}/record`} download>Download the record</a></p>}
      </section>}

      <nav className="tabs" aria-label="Groups of items">{tabs.map((b) => <Link key={b.id} href={link({ show: b.id, q: "", page: "" })} aria-current={show === b.id ? "page" : undefined}>{b.name} <b>{count(b.n)}</b></Link>)}</nav>
      <form className="search" action={`/app/lists/${id}`} method="get" role="search">
        <input type="hidden" name="show" value={show} />
        <label htmlFor="q">Find by name, barcode or department</label>
        <input id="q" name="q" defaultValue={q} maxLength={100} /><button type="submit">Find</button>{q && <Link href={link({ q: "", page: "" })}>Clear</Link>}
      </form>
      {show in buckets && <p>{buckets[show as Bucket].say}</p>}

      {grouped ? <>
        {grouped.groups.length === 0 && <p>No open questions.</p>}
        <ul className="questions">{grouped.groups.map((g) => {
          const unknown = g.verdict.ask.includes("kind");
          return (
            <li key={g.grp}>
              <h3>{g.n === 1 ? g.names[0] : unknown && !g.verdict.guess ? `${count(g.n)} names we can't read` : `${items(g.n)} like ${g.names[0]}`}</h3>
              <p>{g.verdict.why}</p>
              <AnswerForm path={`/api/lists/${id}/answers`} ask={g.verdict.ask} items={g.ids.map((x, i) => ({ id: x, name: g.names[i] }))} all={{ group: g.grp, count: g.n }} tick={!unknown || !!g.verdict.guess} guess={g.verdict.guess} />
              <details><summary>The rule</summary><Words s={sourceOf(g.verdict.ref)} /></details>
            </li>
          );
        })}</ul>
        {grouped.more > 0 && <p>{count(grouped.more)} more questions show when these are answered.</p>}
      </> : <>
        {found === 0 && <p>{q ? "Nothing matches. Try fewer letters, or look under All items." : "Nothing here."}</p>}
        <ul className="items">{rows.map((i) => <Item key={i.id} i={i} list={list} open={!approved} />)}</ul>
        {found > 50 && <nav className="pages" aria-label="Pages">{page > 1 && <Link href={link({ page: String(page - 1) })}>Earlier</Link>} <span>{count((page - 1) * 50 + 1)} to {count(Math.min(found, page * 50))} of {count(found)}</span> {page * 50 < found && <Link href={link({ page: String(page + 1) })}>Next</Link>}</nav>}
      </>}
      <p className="row end quiet-row">{!approved && <Link href={`/app/lists/${id}?columns=1`}>Change the columns</Link>}{remove}</p>
    </>
  );
}

function Item({ i, list, open }: { i: ItemRow; list: ItemList; open: boolean }) {
  const v = JSON.parse(i.verdict) as Verdict, change = ["refused", "passing", "unset"].includes(i.bucket);
  const flag = i.flag === null ? "not set" : i.flag ? "Yes" : "No";
  return (
    <li data-bucket={i.bucket} data-skip={i.skip || undefined}>
      <div className="item-head">
        <p className="tag-name">{i.name || "(no name)"}</p>
        <p className="item-meta">{[i.barcode, i.department, i.sold !== null && `${dollars(i.sold)} sold`].filter(Boolean).join(", ")}{!!i.fresh && <b className="new">New</b>}{!!i.locked && change && <b className="new">Key in by hand</b>}</p>
      </div>
      <p className="item-flag">Register says {flag}{change && <><span aria-hidden="true"> ▸ </span><span className="sr">, change to </span><b>{i.answer === "allowed" ? "Yes" : "No"}</b></>}</p>
      <Badge answer={v.answer} />
      <details><summary>Why<span className="sr"> for {i.name}</span></summary>
        <Why v={v} />
        {open && <Correct path={`/api/lists/${list.id}/answers`} id={i.id} name={i.name} ask={v.answer === "look" ? v.ask : ["kind"]} />}
      </details>
      {open && change && <Keep list={list.id} id={i.id} name={i.name} skip={!!i.skip} />}
    </li>
  );
}

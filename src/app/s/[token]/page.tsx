import type { Metadata } from "next";
import { LoadedForm } from "@/client/shop";
import { changesOf, type ItemList, listTotals } from "@/product/lists";
import { db } from "@/server/db";
import { pageShare } from "@/server/page";
import { Changes } from "@/ui/changes";
import { Logo } from "@/ui/logo";
import { day } from "@/ui/verdict";
export const metadata: Metadata = { title: "SNAP flag changes", robots: "noindex" };
export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params, { row: list, workspaceId } = await pageShare<ItemList>("item_list", token);
  const ready = list.status === "approved", rows = ready ? changesOf(workspaceId, list) : [], locked = ready ? listTotals(workspaceId, list.id).locked : 0;
  const store = db().prepare("select name from store where id = ? and workspace_id = ?").get(list.store_id, workspaceId) as { name: string };
  return (
    <>
      <header className="top"><Logo /></header>
      <main id="main" className="work">
        <h1>SNAP flag changes for {store.name}</h1>
        {!ready ? <p>The store is changing this list. Ask them to tell you when it is approved, then open this link again.</p> : <>
          <p>{list.name}. {rows.length.toLocaleString("en-US")} {rows.length === 1 ? "change" : "changes"}, approved by {list.approved_by} on {day(list.approved_on!)}.</p>
          <p>Load this file into the store&apos;s register the way you load an item import. Only the SNAP column differs from the file the store exported.</p>
          <p><a className="button" href={`/api/shared/${token}`} download>Download the file</a></p>
          {locked > 0 && <p>{locked} of these can't be changed in the file: {list.locked_why} Key them in from the table.</p>}
          {list.loaded_at ? <p role="status">{list.loaded_by} marked this as loaded on {day(list.loaded_on!)}.</p> : <LoadedForm token={token} />}
          <h2>What changes</h2>
          <Changes rows={rows} />
        </>}
      </main>
    </>
  );
}

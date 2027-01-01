import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/client/shop";
import { changesOf, type ItemList, type Store } from "@/product/lists";
import { pageWorkspace } from "@/server/page";
import { Changes } from "@/ui/changes";
import { stateName } from "@/ui/states";
import { day } from "@/ui/verdict";
export const metadata: Metadata = { title: "Printed list" };
export default async function Page({ params }: PageProps<"/app/lists/[id]/print">) {
  const { id } = await params, ws = await pageWorkspace(), list = ws.data.find<ItemList>("item_list", id);
  if (!list) notFound();
  if (list.status !== "approved") return <><h1>Nothing to print yet</h1><p>An owner has to approve the changes first. <Link href={`/app/lists/${id}`}>Back to the list</Link></p></>;
  const store = ws.data.get<Store>("store", list.store_id), rows = changesOf(ws.id, list);
  return (
    <>
      <p className="crumb screen-only"><Link href={`/app/lists/${id}`}>Back to the list</Link></p>
      <h1>SNAP flags to change at {store.name}</h1>
      <p>{stateName(store.place)}. {rows.length.toLocaleString("en-US")} {rows.length === 1 ? "item" : "items"} from {list.name}, approved by {list.approved_by} on {day(list.approved_on!)}. Tick each one after you key it in.</p>
      <PrintButton />
      <Changes rows={rows} ticks />
    </>
  );
}

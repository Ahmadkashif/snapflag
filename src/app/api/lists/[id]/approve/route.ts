import { approve, reopen, type ItemList } from "@/product/lists";
import { api } from "@/server/api";

export const POST = api(async ({ ws, params }) => {
  const list = ws.data.get<ItemList>("item_list", params.id, "That list");
  const out = await approve(ws, list);
  ws.record("list.approved", `${out.changes} changes in ${list.name}`);
  return out;
}, { owner: true });

/** Reopens an approved list. The record and the file of what was approved stay. */
export const DELETE = api(async ({ ws, params }) => {
  const list = ws.data.get<ItemList>("item_list", params.id, "That list");
  await reopen(ws, list);
  ws.record("list.reopened", list.name);
}, { owner: true });

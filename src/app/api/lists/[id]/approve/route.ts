import { approve, type ItemList } from "@/product/lists";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";

export const POST = api(({ ws, params }) => {
  const list = ws.data.get<ItemList>("item_list", params.id, "That list");
  const out = approve(ws, list);
  ws.record("list.approved", `${out.changes} changes in ${list.name}`);
  return out;
}, { owner: true });

/** Reopens an approved list. The record of what was approved stays. */
export const DELETE = api(({ ws, params }) => {
  const list = ws.data.get<ItemList>("item_list", params.id, "That list");
  if (list.status !== "approved") throw new Oops(409, "This list is not approved.");
  ws.data.update("item_list", list.id, { status: "checked", approved_by: null, approved_at: null, approved_on: null });
  ws.record("list.reopened", list.name);
}, { owner: true });

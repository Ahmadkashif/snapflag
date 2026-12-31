import { checkList, findItems, type ItemList, Mapping, removeList } from "@/product/lists";
import { api } from "@/server/api";

export const GET = api(({ ws, params, req }) => {
  const list = ws.data.get<ItemList>("item_list", params.id, "That list"), q = new URL(req.url).searchParams;
  return { list, ...findItems(ws.id, list.id, { show: q.get("show") ?? "", q: q.get("q") ?? "", page: Number(q.get("page")) || 1 }) };
});

/** Says which column is which, and checks every item. */
export const PATCH = api(async ({ ws, params, body }) => {
  const list = ws.data.get<ItemList>("item_list", params.id, "That list");
  const done = checkList(ws, list, await body(Mapping));
  ws.record("list.checked", done.name, list.status === "checked" ? list.columns : undefined, done.columns);
  return { list: done };
});

export const DELETE = api(({ ws, params }) => { ws.record("list.deleted", removeList(ws, params.id).name); });

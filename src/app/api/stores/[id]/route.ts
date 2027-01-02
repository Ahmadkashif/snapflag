import { type ItemList, recheck, removeList, rulesFor, type Store, StoreChange } from "@/product/lists";
import { api } from "@/server/api";

export const PATCH = api(async ({ ws, params, body }) => {
  const old = ws.data.get<Store>("store", params.id, "That store");
  const change = await body(StoreChange);
  const place = rulesFor(ws, change.place ?? old.place);
  const store = ws.data.update<Store>("store", old.id, change);
  if (store.place !== old.place) recheck(ws, place);
  ws.record("shop.changed", store.name, { name: old.name, place: old.place }, { name: store.name, place: store.place });
  return { store };
});

export const DELETE = api(({ ws, params }) => {
  const store = ws.data.get<Store>("store", params.id, "That store");
  for (const l of ws.data.list<ItemList>("item_list", { where: { store_id: store.id } })) removeList(ws, l.id);
  ws.data.remove("store", store.id);
  ws.record("shop.deleted", store.name);
}, { owner: true });

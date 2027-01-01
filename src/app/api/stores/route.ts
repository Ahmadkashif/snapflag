import { NewStore, rulesFor, type Store } from "@/product/lists";
import { api } from "@/server/api";
import { assertRoom } from "@/server/plans";

export const GET = api(({ ws }) => ({ stores: ws.data.list<Store>("store") }));

export const POST = api(async ({ ws, body }) => {
  const given = await body(NewStore);
  rulesFor(ws, given.place);
  assertRoom(ws.id, "stores");
  const store = ws.data.insert<Store>("store", given);
  ws.record("shop.added", store.name);
  return { store };
});

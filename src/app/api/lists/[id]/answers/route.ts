import { type ItemList, tell, Told } from "@/product/lists";
import { api } from "@/server/api";

/** What a person read on the package, for some items or for every item with the same question. */
export const POST = api(async ({ ws, params, body }) => {
  const list = ws.data.get<ItemList>("item_list", params.id, "That list");
  const { items, group, ...said } = await body(Told);
  const out = tell(ws, list, { items, group, ...said });
  ws.record("items.answered", `${out.answered} in ${list.name}`, undefined, said);
  return out;
});

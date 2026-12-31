import { Choice, type ItemList } from "@/product/lists";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { notFound, Oops } from "@/server/errors";

/** Leaves items out of the change, or puts them back in. */
export const POST = api(async ({ ws, params, body }) => {
  const list = ws.data.get<ItemList>("item_list", params.id, "That list");
  const { items, skip } = await body(Choice);
  if (list.status !== "checked") throw new Oops(409, "This list is approved. Reopen it to make changes.");
  const n = db().prepare("update item set skip = ? where workspace_id = ? and list_id = ? and id in (select value from json_each(?))").run(Number(skip), ws.id, list.id, JSON.stringify(items)).changes;
  if (!n) throw notFound("That item");
  ws.record(skip ? "items.left_out" : "items.put_back", `${n} in ${list.name}`);
  return { changed: n };
});

import { addList, type ItemList, type Store } from "@/product/lists";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";

export const GET = api(({ ws }) => ({ lists: ws.data.list<ItemList>("item_list", { desc: true }) }));

/** A file, or text pasted from a spreadsheet. */
export const POST = api(async ({ ws, req }) => {
  const f = await form(req), file = f.get("file"), text = f.get("text"), id = f.get("store");
  const store = ws.data.get<Store>("store", typeof id === "string" ? id : "", "That store");
  const given = file instanceof File && file.size > 0 ? { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }
    : typeof text === "string" && text.trim() ? { name: "pasted-items.csv", bytes: new TextEncoder().encode(text) } : undefined;
  if (!given) throw new Oops(400, "Choose a file or paste your items.");
  const list = await addList(ws, store, given);
  ws.record("list.added", list.name);
  return { list };
});

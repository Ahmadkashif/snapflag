import { finishedFile, type ItemList } from "@/product/lists";
import { api, download } from "@/server/api";

export const GET = api(({ ws, params }) => {
  const f = finishedFile(ws.id, ws.data.get<ItemList>("item_list", params.id, "That list"));
  return download(f.bytes, f.name, f.type);
});

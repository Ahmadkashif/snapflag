import { finishedFile, type ItemList } from "@/product/lists";
import { api, download } from "@/server/api";

/** The file to load now. With `?approval=1`, the copy kept at that approval. */
export const GET = api(({ ws, params, req }) => {
  const round = new URL(req.url).searchParams.get("approval");
  const f = finishedFile(ws.id, ws.data.get<ItemList>("item_list", params.id, "That list"), round === null ? undefined : Number(round));
  return download(f.bytes, f.name, f.type);
});

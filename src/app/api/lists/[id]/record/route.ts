import { type ItemList, recordCsv } from "@/product/lists";
import { api, download } from "@/server/api";

export const GET = api(({ ws, params }) => {
  const list = ws.data.get<ItemList>("item_list", params.id, "That list");
  return download(recordCsv(ws.id, list), `${list.name.replace(/\.[^.]{1,5}$/, "")}-record.csv`, "text/csv; charset=utf-8");
});

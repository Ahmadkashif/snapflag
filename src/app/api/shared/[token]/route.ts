import { z } from "zod";
import { finishedFile, type ItemList } from "@/product/lists";
import { download, visitor } from "@/server/api";
import { Oops } from "@/server/errors";
import { today } from "@/server/zone";

/** The register dealer gets the approved file without an account. */
export const GET = visitor<ItemList>("item_list", ({ visit }) => {
  const f = finishedFile(visit.workspaceId, visit.row);
  return download(f.bytes, f.name, f.type);
});

/** The dealer says the file is in the register. */
export const POST = visitor<ItemList>("item_list", async ({ visit, body }) => {
  const { by } = await body(z.object({ by: z.string().trim().min(1, "Type your name").max(100) }));
  if (visit.row.status !== "approved") throw new Oops(409, "The store is changing this list. Ask them for the new one.");
  visit.update({ loaded_by: by, loaded_at: new Date().toISOString(), loaded_on: today({ id: visit.workspaceId }) });
  visit.record(by, "list.loaded", visit.row.name);
});

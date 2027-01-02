import { z } from "zod";
import { sourceOf } from "../engine/judge.ts";
import { db } from "../server/db.ts";
import { findLabel } from "../server/reference.ts";
import { answerOf, check, keyOf, rememberedFor, rulesFor, type Shop, type Store } from "./lists.ts";

export const Ask = z.object({ store: z.string().max(64), q: z.string().trim().min(2, "Type a barcode or a name").max(200) });

/** One item at the counter: a barcode or a name. Uses the store's own list and earlier answers. */
export function look(ws: Pick<Shop, "id" | "data">, { store: id, q }: z.infer<typeof Ask>) {
  const store = ws.data.get<Store>("store", id, "That store"), place = rulesFor(ws, store.place);
  const digits = /^[\d\s-]{4,}$/.test(q) ? q.replace(/\D/g, "") : "";
  const { code } = digits ? keyOf(digits, "", "full") : {};
  const own = digits ? db().prepare(`select i.name, i.department, i.barcode, i.key, i.code from item i join item_list l on l.id = i.list_id
    where i.workspace_id = ? and l.store_id = ? and (i.key = ? or i.barcode = ?) order by l.created_at desc limit 1`).get(ws.id, store.id, code ?? "", digits) as { name: string; department: string; barcode: string; key: string; code: string | null } | undefined : undefined;
  const label = code ? findLabel(code) : undefined;
  const name = own?.name ?? (label ? `${label.brand.split(",")[0]} ${label.name}`.trim() : digits ? "" : q);
  const key = own?.key ?? keyOf(digits, name, "full").key;
  const told = rememberedFor(ws.id, store.place).get(key);
  const verdict = check({ name, barcode: digits, department: own?.department }, own?.code ?? code, place, answerOf(told));
  return { place, key, name: name || `Barcode ${digits}`, from: own ? "your list" : label ? "Open Food Facts" : "what you typed", verdict, source: sourceOf(verdict.ref), toldBy: told?.user_name ?? null };
}
export const show = ({ place, key: _, ...x }: ReturnType<typeof look>) => ({ ...x, place: place.name });

import { record } from "../server/audit.ts";
import { db } from "../server/db.ts";
import { scoped, type Scoped } from "../server/scoped.ts";
import { dayOf } from "../server/zone.ts";
import { addList, approve, checkList, type ItemList, type ItemRow, type Store, tell } from "./lists.ts";
import { earlierAnswers, earlierCsv, sampleCsv } from "./sample.ts";

/** A weekday on which no federal holiday is kept. */
export function workday(day: string) {
  const d = new Date(`${day}T00:00:00Z`), w = d.getUTCDay(), at = (shift: number) => new Date(d.getTime() + shift * 864e5).toISOString().slice(5, 10);
  const fixed = (md: string) => ["01-01", "06-19", "07-04", "11-11", "12-25"].includes(md), n = Math.ceil(d.getUTCDate() / 7), m = d.getUTCMonth() + 1;
  if (w === 0 || w === 6 || fixed(at(0)) || (w === 1 && fixed(at(-1))) || (w === 5 && fixed(at(1)))) return false;
  const monday = w === 1 && ((m === 1 && n === 3) || (m === 2 && n === 3) || (m === 5 && d.getUTCDate() > 24) || (m === 9 && n === 1) || (m === 10 && n === 2));
  return !monday && !(w === 4 && m === 11 && n === 4);
}

/** Fills a sample workspace: last month's list, answered, approved and loaded, and this month's list waiting. Used by "try it with sample data" and by `npm run seed`. The store, codes, people and sales are made up. */
export async function seedSample({ id }: { id: string; data: Scoped }) {
  const ws = { id, userId: null, userName: "Sample owner", data: scoped(id) };
  const lines: [string, string, string, string][] = [];
  const ago = (days: number, minutes = 0) => new Date(Date.now() - days * 864e5 + minutes * 6e4).toISOString();
  const say = (at: string, action: string, subject: string, by = ws.userName) => lines.push([at, action, subject, by]);
  const upload = async (store: Store, name: string, text: string, at: string) => {
    const list = await addList(ws, store, { name, bytes: new TextEncoder().encode(text) });
    ws.data.update("item_list", list.id, { created_at: at });
    return checkList(ws, ws.data.get<ItemList>("item_list", list.id), { columns: JSON.parse(list.columns), yes: list.yes_word, no: list.no_word });
  };

  // The dealer comes on the first working day after the approval.
  let back = 30;
  while (back > 1 && !workday(dayOf(ws, ago(back)))) back--;
  const store = ws.data.insert<Store>("store", { name: "Sample Corner Store", place: "IN", created_at: ago(31) });
  say(ago(31), "shop.added", store.name);
  const earlier = await upload(store, "last-month-items.csv", earlierCsv(), ago(31, 2));
  say(ago(31, 2), "list.added", earlier.name); say(ago(31, 3), "list.checked", earlier.name);
  const items = db().prepare("select id, name from item where workspace_id = ? and list_id = ?").all(id, earlier.id) as Pick<ItemRow, "id" | "name">[];
  earlierAnswers.forEach(({ name, facts }, i) => {
    tell(ws, earlier, { items: items.filter((x) => x.name === name).map((x) => x.id), facts });
    say(ago(31, 9 + 2 * i), "items.answered", `1 in ${earlier.name}`);
  });
  db().prepare("update remembered set created_at = ?, updated_at = ? where workspace_id = ?").run(ago(31, 9), ago(31, 13), id);
  const { changes } = await approve(ws, ws.data.get<ItemList>("item_list", earlier.id));
  ws.data.update("item_list", earlier.id, { approved_at: ago(31, 20), approved_on: dayOf(ws, ago(31, 20)), loaded_by: "Sample register dealer", loaded_at: ago(back), loaded_on: dayOf(ws, ago(back)) });
  db().prepare("update approved_file set approved_on = ? where workspace_id = ? and list_id = ?").run(dayOf(ws, ago(31, 20)), id, earlier.id);
  db().prepare("update change set approved_at = ? where workspace_id = ? and list_id = ?").run(ago(31, 20), id, earlier.id);
  say(ago(31, 20), "list.approved", `${changes} changes in ${earlier.name}`); say(ago(back), "list.loaded", earlier.name, "Sample register dealer");

  const now = await upload(store, "sample-items.csv", sampleCsv(), ago(0, -5));
  say(ago(0, -5), "list.added", now.name); say(ago(0, -4), "list.checked", now.name);
  db().prepare("update audit set at = ? where workspace_id = ?").run(ago(31, -1), id);
  for (const [at, action, subject, userName] of lines) {
    record({ workspaceId: id, userId: null, userName }, action, subject);
    db().prepare("update audit set at = ? where id = (select max(id) from audit where workspace_id = ?)").run(at, id);
  }
}

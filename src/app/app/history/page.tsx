import type { Metadata } from "next";
import { timeOf } from "@/product/clock";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";
import { day } from "@/ui/verdict";

export const metadata: Metadata = { title: "History" };
const words: Record<string, string> = {
  "shop.added": "added a store", "shop.changed": "changed a store", "shop.deleted": "deleted a store",
  "list.added": "uploaded a list", "list.checked": "checked a list", "list.approved": "approved", "list.reopened": "reopened a list", "list.deleted": "deleted a list", "list.loaded": "loaded a list into the register",
  "items.answered": "answered for", "items.left_out": "left out of the change", "items.put_back": "put back into the change", "item.answered": "answered at the counter", "answer.removed": "forgot the answer for",
  "workspace.zone": "changed the time zone", "link.made": "made a share link", "link.renewed": "made a new share link", "link.stopped": "switched off a share link",
};

export default async function Page() {
  const ws = await pageWorkspace(), all = history(ws.id, { count: 200 });
  return (
    <>
      <h1>History</h1>
      <p>The last 200 things done in this workspace. The full record, with before and after, is in the export under Workspace.</p>
      {!all.length && <p>Nothing yet.</p>}
      <ul className="log">{all.map((h) => (
        <li key={h.id}><b>{h.user_name}</b> {words[h.action] ?? h.action.replace(".", " ")}{h.subject && h.subject !== "item_list" && `: ${h.subject}`} <time dateTime={h.at}>{day(dayOf(ws, h.at))}, {timeOf(ws, h.at)}</time></li>
      ))}</ul>
    </>
  );
}

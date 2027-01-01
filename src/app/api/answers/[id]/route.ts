import { recheck, type Remembered, rulesFor } from "@/product/lists";
import { api } from "@/server/api";

/** Takes an answer back. Lists that are still open go back to the question. */
export const DELETE = api(({ ws, params }) => {
  const gone = ws.data.remove<Remembered>("remembered", params.id, "That answer");
  recheck(ws, rulesFor(ws, gone.place), [gone.key]);
  ws.record("answer.removed", gone.name, { kind: gone.kind, facts: gone.facts, allowed: gone.allowed });
});

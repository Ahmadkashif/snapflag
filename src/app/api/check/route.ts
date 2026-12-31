import { z } from "zod";
import { recheck, remember, Telling } from "@/product/lists";
import { Ask, look, show } from "@/product/lookup";
import { api } from "@/server/api";

export const GET = api(({ ws, req }) => show(look(ws, Ask.parse(Object.fromEntries(new URL(req.url).searchParams)))));

/** Keeps an answer given at the counter, then looks again. */
export const POST = api(async ({ ws, body }) => {
  const { store, q, ...told } = await body(z.intersection(Ask, Telling));
  const at = look(ws, { store, q });
  remember(ws, at.place, [{ key: at.key, name: at.name }], told);
  recheck(ws, at.place, [at.key]);
  ws.record("item.answered", at.name, undefined, told);
  return show(look(ws, { store, q }));
});

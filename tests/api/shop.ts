import type { Person } from "./helpers";

export const CSV = ["UPC,Description,Department,Foodstampable,Sales", "041000000010,WHT BREAD 20Z,GROCERY,TRUE,10", "041000000027,COCA COLA 20Z,GROCERY,TRUE,20.50", "041000000034,LAYS POT CHIPS,SNACKS,FALSE,30.25", "041000000041,MISC 4417,GROCERY,TRUE,1", "041000000058,MARLBORO RED KS,TOBACCO,FALSE,99", ""].join("\r\n");

export async function storeOf(p: Person, place = "IN"): Promise<{ id: string; place: string }> {
  const { stores } = await p.ok("GET", "/api/stores");
  return stores.find((s: { place: string }) => s.place === place) ?? (await p.ok("POST", "/api/stores", { name: `SECRET-A ${place}`, place })).store;
}
export async function send(p: Person, name: string, data: BlobPart, place = "IN") {
  const f = new FormData();
  f.set("store", (await storeOf(p, place)).id);
  f.set("file", new File([data], name));
  return p.post("/api/lists", f);
}
/** Uploads a list, confirms our guess of the columns and, if asked, approves it. */
export async function listOf(p: Person, name = "SECRET-A.csv", { data = CSV as BlobPart, place = "IN", checked = true, approved = false } = {}) {
  const res = await send(p, name, data, place);
  if (!res.ok) throw new Error(await res.text());
  const { list } = await res.json();
  if (checked || approved) await p.ok("PATCH", `/api/lists/${list.id}`, { columns: JSON.parse(list.columns), yes: list.yes_word, no: list.no_word });
  if (approved) await p.ok("POST", `/api/lists/${list.id}/approve`);
  return list as { id: string; name: string; columns: string; yes_word: string; no_word: string };
}

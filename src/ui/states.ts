import { covered, federalOnly, notCovered, startsLater } from "@/engine/places";

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
export const own = covered.map((p) => ({ id: p.id, name: p.name })).sort(byName);
export const plain = [...Object.entries(federalOnly).map(([id, name]) => ({ id, name })), ...Object.entries(startsLater).map(([id, s]) => ({ id, name: s.name }))].sort(byName);
export const refused = Object.entries(notCovered).map(([id, s]) => ({ id, ...s })).sort(byName);
export const stateName = (id: string) => [...own, ...plain, ...refused].find((s) => s.id === id)?.name ?? id;

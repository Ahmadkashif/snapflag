import Link from "next/link";
import { statesOn } from "@/engine/places";
import { stateName } from "./states";

/** Each state as a square, close to where it sits on the map. */
const rows = ["AK.........ME", ".........VTNH", "WAIDMTNDMNILWIMINYRIMA", "ORNVWYSDIAINOHPANJCT", "CAUTCONEMOKYWVVAMDDE", ".AZNMKSARTNNCSCDC", "...OKLAMSALGA", "HI..TX....FL"];
const place: [string, number, number][] = [];
rows.forEach((r, y) => { for (let i = 0, x = 0; i < r.length; x++) { if (r[i] === ".") i++; else { place.push([r.slice(i, i + 2), x, y]); i += 2; } } });

/** The six states with their own limits are links. The rest is a picture; the page with all states says the same in words. */
export function StateMap() {
  const { own, plain, refused } = statesOn();
  const kind = (id: string) => (own.some((s) => s.id === id) ? "own" : refused.some((s) => s.id === id) ? "none" : "plain");
  return (
    <figure className="map">
      <div className="map-grid">{place.map(([id, x, y]) => {
        const k = kind(id), at = { gridColumn: x + 1, gridRow: y + 1 };
        return k === "own" ? <Link key={id} prefetch={false} href={`/states/${id}`} data-kind={k} style={at}>{id}<span className="sr">, {stateName(id)} rule</span></Link> : <span key={id} data-kind={k} style={at} aria-hidden="true">{id}</span>;
      })}</div>
      <figcaption><span data-kind="own">{own.length} with their own limits, read in full</span><span data-kind="plain">{plain.length} with the federal rule only</span><span data-kind="none">{refused.length} not covered yet</span></figcaption>
    </figure>
  );
}
export const mapped = place.map(([id]) => id);

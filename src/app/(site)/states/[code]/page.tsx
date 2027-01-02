import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { covered, federal, type Place } from "@/engine/places";
import { day, Words } from "@/ui/verdict";

const find = (code: string) => (code === "US" ? federal : covered.find((p) => p.id === code));
const nameOf = (p: Place) => (p.id === "US" ? "Federal" : p.name);
export async function generateMetadata({ params }: PageProps<"/states/[code]">): Promise<Metadata> {
  const p = find((await params).code);
  return p ? { title: `${nameOf(p)} SNAP rule for stores`, description: `What SNAP can't buy: ${p.limits.map((l) => l.name.toLowerCase()).join(", ")}. In the official words, with links.` } : {};
}
export default async function Page({ params }: PageProps<"/states/[code]">) {
  const p = find((await params).code);
  if (!p) notFound();
  return (
    <div className="text">
      <h1>{nameOf(p)} SNAP rule for stores</h1>
      <p>{p.from && `In force since ${day(p.from)}. `}We read these pages on {day(p.read)}.</p>
      {p.limits.map((l) => <section key={l.id} aria-label={l.name}><h2>{l.name}: not allowed</h2><Words s={{ words: l.words, ...p.sources[l.source], read: p.read, also: l.also }} /></section>)}
      {p.id !== "US" && <p>The <Link href="/states/US">federal rule</Link> applies too: no alcohol, no tobacco, no hot food except hot rotisserie chicken, nothing that isn&apos;t food.</p>}
      {(p.notes.length > 0 || p.open?.length) && <><h2>What the state leaves open</h2><ul>{p.notes.map((n) => <li key={n}>{n}</li>)}{p.open?.map((o) => <li key={o.say}>{o.say}</li>)}</ul></>}
      {p.contact && <p><a href={p.contact}>Ask {p.name} about a product</a></p>}
      <p><Link href="/states">All states</Link></p>
    </div>
  );
}

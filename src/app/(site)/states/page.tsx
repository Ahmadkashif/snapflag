import type { Metadata } from "next";
import Link from "next/link";
import { startsLater, waivers } from "@/engine/places";
import { StateMap } from "@/ui/map";
import { own, plain, refused } from "@/ui/states";
import { day } from "@/ui/verdict";
export const metadata: Metadata = { title: "SNAP food limits by state", description: "Which states limit what SNAP can buy, which rules SnapFlag has read in full, and which states it does not cover yet." };
export default function Page() {
  return (
    <div className="text">
      <h1>SNAP food limits by state</h1>
      <StateMap />
      <h2>States with their own limits, read in full</h2>
      <ul className="columns">{own.map((s) => <li key={s.id}><Link href={`/states/${s.id}`}>{s.name}</Link></li>)}</ul>
      <h2>Federal rule only</h2>
      <p>No limits of their own were in force on the day we read. <Link href="/states/US">See the federal rule</Link>.</p>
      <ul className="columns">{plain.map((s) => <li key={s.id}>{s.name}{startsLater[s.id] && `, own limits from ${day(startsLater[s.id].from)}`}</li>)}</ul>
      <h2>Not covered yet</h2>
      <p>We won&apos;t check a list for these states until we have read their rules in full, or the court case is settled.</p>
      <ul>{refused.map((s) => <li key={s.id}><strong>{s.name}:</strong> {s.why}</li>)}</ul>
      <p>Start dates and court cases come from <a href={waivers.url}>the list kept by the National Association of Convenience Stores</a>. Your state&apos;s own notice to retailers comes first. If yours differs from this page, <Link href="/contact">tell us</Link>.</p>
    </div>
  );
}

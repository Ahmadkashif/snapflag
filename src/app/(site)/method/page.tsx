import type { Metadata } from "next";
import Link from "next/link";
import { judge } from "@/engine/judge";
import { covered, placeFor, statesOn } from "@/engine/places";
import { spell } from "@/engine/reader";
import { kinds } from "@/engine/facts";
import { sources } from "@/server/reference";
import { inWords } from "@/ui/states";
import { day } from "@/ui/verdict";
export const metadata: Metadata = { title: "Method and accuracy", description: "How SnapFlag reads an item name and a state rule, how often it was right on Oklahoma's official list, and what it can't do." };
const name = "HRSH KIT KAT KS";
const byState: [string, string, string, string, string][] = [["Florida", "74.7%", "22.2%", "1.4%", "93.9%"], ["Idaho", "47.0%", "37.3%", "10.6%", "85.9%"], ["Indiana", "43.3%", "51.0%", "0.0%", "100.0%"], ["Montana", "46.6%", "23.5%", "3.0%", "92.8%"], ["Oklahoma", "30.7%", "36.9%", "0.0%", "100.0%"], ["Virginia", "72.7%", "23.4%", "100.0%", "0.0%"]];
/** The kept-aside half of Oklahoma's list, scored once. From eval/RESULTS.md. */
const scored: [string, string, number, number, number, number][] = [["Short, register style", "5,593", 59.9, 38.9, 1.1, 64], ["Full names", "8,601", 62.2, 35.7, 2.1, 178]];

export default function Page() {
  const refused = inWords(statesOn().refused.length), loaded = sources(), answers = ["IN", "ID"].map((c) => { const p = placeFor(c); return p.ok ? { place: p.place, v: judge({ name }, p.place) } : undefined; }).filter((x) => x !== undefined);
  const first = answers[0].v;
  return (
    <>
      <div className="how-top"><h1>Method and accuracy</h1><p className="lead">Fixed rules and word lists, not a chatbot. The same item gets the same answer each time.</p></div>

      <section className="taken" aria-labelledby="taken">
        <h2 id="taken">One name, taken apart</h2>
        <ol>
          <li><p className="taken-big">{name}</p><p>The name as the register prints it.</p></li>
          <li><p className="taken-big">{spell(name)}</p><p>Short forms written out.</p></li>
          <li><p className="taken-big">{first.kind && kinds[first.kind].name}</p><p>What it is: {first.because}. Your own answer comes first, then the name, then the label on record, then your department.</p></li>
          <li><p className="taken-big">Has flour: {first.facts.flour ? "yes" : "no"}</p><p>Each state&apos;s definition is written down as plain tests like this one. If a test needs something we don&apos;t know, we ask. We don&apos;t guess that it is allowed.</p></li>
        </ol>
        <div className="taken-end">{answers.map(({ place, v }) => <div key={place.id}><p className="flag" data-answer={v.answer}>{place.name} <b>{v.answer === "allowed" ? "Yes" : "No"}</b></p><p>{v.why}</p></div>)}</div>
        <p>If the state publishes barcodes, its list wins. Oklahoma does. An item on its list is barred whatever the name says.</p>
      </section>

      <section className="score" aria-labelledby="score">
        <div><h2 id="score">We aimed for under 1% wrongly allowed. We missed it.</h2><p>About 1 in 90 barred items with a register-style name is still called allowed. So look over drinks and candy before you approve.</p></div>
        <div>
          {scored.map(([what, n, barred, look, wrong, items]) => (
            <figure key={what}><figcaption><b>{what}</b>, {n} barred items</figcaption>
              <p className="bar"><span data-answer="allowed" style={{ flexGrow: barred }}>{barred}%<span className="sr"> called barred, </span></span><span data-answer="look" style={{ flexGrow: look }}>{look}%<span className="sr"> needs a look, </span></span><span data-answer="barred" data-thin style={{ flexGrow: wrong }}><span className="sr">{wrong}% wrongly allowed</span></span></p>
              <p className="miss"><b>{wrong}%</b> wrongly allowed, {items} items</p>
            </figure>
          ))}
          <p className="key"><span data-answer="allowed">Called barred, right</span> <span data-answer="look">Needs a look</span> <span data-answer="barred">Wrongly allowed</span></p>
        </div>
        <div className="score-notes">
          <p>Oklahoma publishes a list of products SNAP can&apos;t buy there. We hid the list from the engine and gave it only the names. Half of the list was kept aside and run once, at the end.</p>
          <p>Some of the misses are items the state&apos;s own page allows but its list bars. We count those as misses too. About 200 rows were seen before the list was split, so a few test items may not be fully unseen.</p>
          <p>On 4,997 ordinary groceries, 73.2% were called allowed, 26.3% needed a look and 0.5% were wrongly barred. We used that set while building, so expect real lists to do a little worse. Under the federal rule alone, 77.6% of the same groceries were allowed and 22.4% needed a look.</p>
        </div>
      </section>

      <section className="simple" aria-labelledby="simple">
        <h2 id="simple">Against the simple ways</h2>
        <div>
          <h3>One flag for the whole department</h3>
          <table>
            <caption>Products whose label we could read</caption>
            <thead><tr><th scope="col">State</th><th scope="col">Drinks allowed</th><th scope="col">Drinks barred</th><th scope="col">Candy aisle allowed</th><th scope="col">Candy aisle barred</th></tr></thead>
            <tbody>{byState.map(([s, ...n]) => <tr key={s}><th scope="row">{s}</th>{n.map((x, i) => <td key={i}>{x}</td>)}</tr>)}</tbody>
          </table>
          <p>12,202 drinks and 25,984 candies. The rest needed a look. For candy, a department flag works well in most of these states. For drinks it does not work in any of them. This table shows what our engine says, so it carries the engine&apos;s own mistakes.</p>
        </div>
        <div className="codes">
          <h3>Matching barcodes</h3>
          <p>Many codes in Oklahoma&apos;s file are damaged, so most of the list finds nothing.</p>
          <dl><div><dt>Codes in the file</dt><dd>30,088</dd></div><div><dt>Fail the barcode&apos;s own check</dt><dd>17,985</dd></div><div><dt>US products matched, as published</dt><dd>3,942</dd></div><div><dt>US products matched, after we repair the codes</dt><dd>10,661</dd></div></dl>
          <p className="hint">Out of 830,601 US products on record. When we use a repaired code, the item says so.</p>
        </div>
      </section>

      <section className="cant" aria-labelledby="cant">
        <h2 id="cant">What it can&apos;t do</h2>
        <ul>
          <li><b>See the package.</b> Recipes change, and names on registers are short.</li>
          <li><b>Settle what a state has not written down.</b> We show those points on each <Link href="/states">state&apos;s page</Link>.</li>
          <li><b>Prove itself outside Oklahoma.</b> No other state list was available to test against. There we checked the examples each state prints: none got the opposite answer.</li>
          <li><b>Cover every state.</b> It covers six states with their own limits, and the federal rule elsewhere. {refused.replace(/^./, (c) => c.toUpperCase())} states are refused for now.</li>
        </ul>
      </section>

      <section className="sources" aria-labelledby="sources">
        <h2 id="sources">Sources</h2>
        <div>
          <dl>{covered.map((p) => <div key={p.id}><dt>{p.name}</dt><dd>{Object.values(p.sources).map((s, i) => <span key={s.title}>{i > 0 && ", "}<a href={s.url}>{s.title}</a></span>)}. Read {day(p.read)}.</dd></div>)}</dl>
          <p>{loaded.length ? "Loaded on this server:" : "This server has no barcode data loaded, so more items will need a look. The rules above work the same."}</p>
          {loaded.length > 0 && <ul>{loaded.map((s) => <li key={s.id}><a href={s.url}>{s.title}</a>, {s.rows.toLocaleString("en-US")} rows, fetched {day(s.fetched_at)}</li>)}</ul>}
          <p>Product labels come from <Link href="/open-data">Open Food Facts</Link>.</p>
        </div>
      </section>
    </>
  );
}

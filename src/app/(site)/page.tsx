import Link from "next/link";
import { Do } from "@/client/account-forms";
import { Shelf } from "@/client/shelf";
import { judge } from "@/engine/judge";
import { placeFor, statesOn } from "@/engine/places";
import { sampleCsv } from "@/product/sample";
import { hang, shelf, wordsFor } from "@/product/shelf";
import { StateMap } from "@/ui/map";

/** Share of drinks each state's rule allows, bars, or can't settle from the label. From eval/RESULTS.md. */
const drinks: [string, number, number, number][] = [["Florida", 74.7, 22.2, 3.1], ["Virginia", 72.7, 23.4, 3.8], ["Idaho", 47, 37.3, 15.7], ["Montana", 46.6, 23.5, 29.8], ["Indiana", 43.3, 51, 5.7], ["Oklahoma", 30.7, 36.9, 32.4]];
const shown = ["LAYS POT CHIPS 2.6Z", "COCA COLA 20Z", "TRAIL MIX NUT RAISIN 6Z", "WHT BREAD 20Z", "HRSH KIT KAT KS", "BRKFST BURRITO"];
const word = (v: boolean) => (v ? "TRUE" : "FALSE");

export default async function Home({ searchParams }: PageProps<"/">) {
  const { item, state, other } = await searchParams, { own, plain, refused } = statesOn();
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const chosen = placeFor(text(other) || text(state) || "IN"), start = chosen.ok ? { id: chosen.place.id, name: chosen.place.name } : { id: "IN", name: "Indiana" };
  const tags = shelf.map(hang), typed = text(item) ? hang(text(item).slice(0, 100)) : undefined;
  const indiana = placeFor("IN"), rows = sampleCsv().split("\r\n").map((r) => r.split(","));
  return (
    <>
      <section className="hero">
        <h1>Your register is saying no to food that SNAP covers</h1>
        <div>
          <p className="lead">And in some states it says yes to soda it should refuse. Send us your item list. We check every SNAP flag against your state&apos;s own rule and give you the same file back, fixed.</p>
          <div className="row"><Do path="/api/sample" then="/app">Try the sample store</Do><Link href="/sign-up" className="button quiet">Use my own list</Link></div>
        </div>
      </section>
      <Shelf tags={tags} words={wordsFor(typed ? [...tags, typed] : tags)} own={own} start={start} typed={typed}
        refused={chosen.ok ? undefined : `We don't cover ${chosen.name} yet: ${chosen.why}`}
        others={<><optgroup label="Federal rule only">{plain.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup><optgroup label="Not covered yet">{refused.map((s) => <option key={s.id} value={s.id} disabled>{s.name}</option>)}</optgroup></>} />

      <section className="drinks" aria-labelledby="two">
        <ul className="bars">
          {drinks.map(([s, yes, no, look]) => (
            <li key={s}><b>{s}</b>
              <span className="bar"><span data-answer="allowed" style={{ flexGrow: yes }}>{yes.toFixed(1)}%<span className="sr"> allowed, </span></span><span data-answer="barred" style={{ flexGrow: no }}>{no.toFixed(1)}%<span className="sr"> barred, </span></span><span data-answer="look" data-thin={look < 10 || undefined} style={{ flexGrow: look }}><span className={look < 10 ? "sr" : undefined}>{look.toFixed(1)}%</span><span className="sr"> label not enough</span></span></span>
            </li>
          ))}
        </ul>
        <div>
          <h2 id="two">One key for all drinks is wrong in every state</h2>
          <p>Many registers take the SNAP flag from the department. Switch the drinks department off and you turn away milk drinks and juice your state allows. Leave it on and soda goes through.</p>
          <p className="key"><span data-answer="allowed">Allowed</span> <span data-answer="barred">Barred</span> <span data-answer="look">Label not enough</span></p>
          <p className="hint">12,202 drinks with a readable label, put to each rule by our engine. <Link href="/method">How we measured this, and where we fall short</Link></p>
        </div>
      </section>

      <section className="sheet" aria-labelledby="back">
        <h2 id="back">Your own file comes back. One column is different.</h2>
        <div className="sheet-scroll">
          <table>
            <thead><tr>{["UPC", "Description", "Department", "Price"].map((h) => <th key={h} scope="col">{h}</th>)}<th scope="col">SNAP</th><th scope="col">Why, in Indiana</th></tr></thead>
            <tbody>{indiana.ok && shown.map((name) => {
              const [upc, , dept, price, flag] = rows.find((r) => r[1] === name)!, v = judge({ name, department: dept }, indiana.place), was = flag === "TRUE", now = v.answer === "look" ? was : v.answer === "allowed";
              return <tr key={name}><td>{upc}</td><th scope="row">{name}</th><td>{dept}</td><td>{price}</td><td data-answer={was !== now ? v.answer : undefined}>{was !== now && <><s><span className="sr">was </span>{word(was)}</s> </>}{word(now)}</td><td>{was === now && v.answer !== "look" ? "Already right." : v.why}{v.answer === "look" && " We ask you."}</td></tr>;
            })}</tbody>
          </table>
        </div>
        <ul>
          <li><strong>Same rows, same order.</strong> CSV, Excel or register XML, the way your register wrote it.</li>
          <li><strong>We ask before we guess.</strong> When a name can&apos;t settle it, you get one question to answer from the package. We remember it for the next list.</li>
          <li><strong>Nothing changes until an owner approves.</strong> The record keeps who, when, before and after, with the official words.</li>
        </ul>
      </section>

      <section className="where" aria-labelledby="where">
        <div>
          <h2 id="where">Six state rules read in full</h2>
          <p>Pick a yellow square to read that state&apos;s rule for stores, in its own words.</p>
          <p>In {plain.length} more places the federal rule is the whole rule today. {refused.length} states are not covered yet, and we say so instead of guessing.</p>
          <p><Link href="/states">All states, with the reasons</Link></p>
        </div>
        <StateMap />
      </section>
    </>
  );
}

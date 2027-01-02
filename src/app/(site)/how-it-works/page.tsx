import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { type FactKey, questions } from "@/engine/facts";
import { judge } from "@/engine/judge";
import { placeFor } from "@/engine/places";
import { Tag } from "@/ui/tag";
export const metadata: Metadata = { title: "How it works", description: "Export your item list, check the SNAP flags, answer a few questions, approve, and load the same file back into your register." };

const file = [["ITEM_NO", "DESC", "DEPT", "FS", "SOLD_30"], ["400000001012", "TRAIL MIX NUT RAISIN 6Z", "SNACKS", "N", "212.00"], ["400000001159", "COCA COLA 20Z", "GROCERY", "Y", "611.00"], ["400000001333", "LIME SPRKLNG 12Z", "DRINKS", "Y", "84.00"]];
const means = ["Barcode", "Item name", "Department", "SNAP flag", "Sales in dollars"];
export default function Page() {
  const indiana = placeFor("IN"), ask = indiana.ok ? judge({ name: "LIME SPRKLNG 12Z", department: "DRINKS" }, indiana.place) : undefined;
  return (
    <>
      <div className="how-top"><h1>From your register, to the shelf, and back</h1><p className="lead">You need your register&apos;s item list and about half an hour the first time. After that, only new items need you.</p></div>

      <section className="office" aria-labelledby="office">
        <h2 id="office">In the back office</h2>
        <div className="sheet-scroll"><table>
          <caption className="sr">A register&apos;s item list, with what each column means</caption>
          <thead><tr>{means.map((m) => <td key={m}><span className="pin">{m}</span></td>)}</tr><tr>{file[0].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{file.slice(1).map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
        </table></div>
        <ol>
          <li><h3>Export the item list from your register</h3><p>Look for &quot;export items&quot;, &quot;price book&quot; or &quot;products&quot;. CSV, Excel (.xlsx) and XML work, or paste rows from a spreadsheet. If you can&apos;t find it, ask the dealer who set up the register.</p></li>
          <li><h3>Tell us which column is which</h3><p>We pin a guess on each column, as above. You check it. If your file has sales, we can show how much the refused items sell.</p></li>
        </ol>
      </section>

      <section className="aisle" aria-labelledby="aisle">
        <div>
          <h2 id="aisle">At the shelf, with your phone</h2>
          <ol start={3}>
            <li><h3>See what is wrong</h3><p>Food your register refuses though the rule allows it, and items it lets through though the rule bars them. Each one shows the state&apos;s own words.</p></li>
            <li><h3>Answer the open questions</h3><p>Some names can&apos;t settle it. Pick up the package, read the label and answer. We keep the answer for next time.</p></li>
          </ol>
        </div>
        <div className="handset" role="img" aria-label="On the phone: LIME SPRKLNG 12Z needs a look. The question is: is it sweetened? Yes or no.">
          <p className="tag-name">LIME SPRKLNG 12Z</p>
          <p><span className="badge" data-answer="look">Needs a look</span></p>
          <p>{ask?.why}</p>
          <p><b>{questions[(ask?.ask[0] ?? "sweetened") as FactKey]?.ask}</b></p>
          <p className="row"><span className="button">Yes</span><span className="button quiet">No</span></p>
        </div>
      </section>

      <section className="till" aria-labelledby="till">
        <h2 id="till">Back at the register</h2>
        <div className="till-tags"><Tag name="TRAIL MIX NUT RAISIN 6Z" was={false} now /><Tag name="COCA COLA 20Z" was now={false} /></div>
        <ol start={5}>
          <li><h3>An owner approves</h3><p>Leave out any change you don&apos;t agree with. An owner approves the rest by name. Until then, no changed file can be downloaded.</p></li>
          <li><h3>Load the file</h3><p>Import your own file the way you import prices, or send your register dealer a link. If your register can&apos;t import, print the list and key in the changes. Then scan two or three items to check.</p></li>
          <li><h3>Add the next list when stock changes</h3><p>New items are marked and earlier answers are used again. At the counter you can look up one barcode or name.</p></li>
        </ol>
      </section>

      <section className="not" aria-labelledby="not">
        <h2 id="not">What we don&apos;t do</h2>
        <ul><li>We don&apos;t connect to your register or change it.</li><li>We don&apos;t check WIC.</li><li>We don&apos;t give legal advice.</li></ul>
        <div><Do path="/api/sample" then="/app">Try the sample store</Do><p><Link href="/help">Help with exports and files</Link></p></div>
      </section>
    </>
  );
}

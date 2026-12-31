import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Open data", description: "The open data SnapFlag uses, its licence, and how to make the same extract yourself." };
export default function Page() {
  return (
    <div className="text">
      <h1>Open data</h1>
      <p>SnapFlag looks up product labels in an extract of <a href="https://world.openfoodfacts.org/">Open Food Facts</a>, a public database that volunteers fill in. It is made available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License 1.0</a>. Its contents are under the <a href="https://opendatacommons.org/licenses/dbcl/1-0/">Database Contents License 1.0</a>.</p>
      <h2>How to make the same extract</h2>
      <ol>
        <li>Download the full CSV export from <a href="https://world.openfoodfacts.org/data">the Open Food Facts data page</a>.</li>
        <li>Keep rows sold in the United States that have a name, a barcode of 7 to 14 digits, and ingredients, a category or a sugar figure. Write the code with 14 digits.</li>
        <li>Keep these fields: code, product name, brands, quantity, categories, labels, ingredients text, serving size, sugars, added sugars, caffeine, last changed.</li>
      </ol>
      <p>We cut very long texts short. That is all we change. If you want our copy of the extract or the script that makes it, <Link href="/contact">ask us</Link> and we will send it. You may use it under the same licence.</p>
      <h2>If a label is wrong</h2>
      <p>Correct it at Open Food Facts, so everybody gets the fix. In your own list, answer the question from the package. Your answer wins over the label on record.</p>
      <h2>Your data stays out of it</h2>
      <p>Your item list, your answers and your sales are not added to this extract and not sent to Open Food Facts.</p>
    </div>
  );
}

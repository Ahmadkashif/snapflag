import type { Metadata } from "next";
import Link from "next/link";
import { rotisserieLaw } from "@/engine/places";
export const metadata: Metadata = { title: "Help", description: "How to export your item list, which files work, what the answers mean and how to load the fixed file into your register." };
const all: [string, React.ReactNode][] = [
  ["Which files can I send?", <>CSV or text with commas, semicolons, tabs or pipes, Excel .xlsx, and XML from a register. Up to 20 MB and 60,000 rows. Old Excel files that end in .xls must first be saved as .xlsx.</>],
  ["My register can't export", <>Ask the dealer for a &quot;price book export&quot; or &quot;item export&quot;. A list with only the names and barcodes works too. You then get a new three-column list instead of your own file.</>],
  ["What does \"refused but allowed\" mean?", <>Your register says no to SNAP, but the rule allows the item. A shopper who has SNAP has to pay another way or leave it.</>],
  ["What does \"allowed but barred\" mean?", <>Your register lets SNAP pay, but the federal or state rule does not allow the item.</>],
  ["What does \"needs a look\" mean?", <>The name alone can&apos;t settle it, so we ask a question you can answer from the package. Items you don&apos;t answer keep the flag they have now.</>],
  ["I don't agree with an answer", <>Open the item and choose &quot;Correct this&quot;. Say what it is, or what the label says. If your state told you something else, choose allowed or not allowed yourself. Your answer is kept with your name. Alcohol, tobacco, things that aren&apos;t food, and hot food except hot rotisserie chicken can&apos;t be set to allowed.</>],
  ["Can SNAP buy a hot rotisserie chicken?", <>{rotisserieLaw.say} So we ask you about each one. A cold one is ordinary food. <Link href="/states/US">Read the federal rule</Link>.</>],
  ["What is the sales number?", <>If your file has a sales column, we add up that column for the items your register refuses though the rule allows them. It is what those items sold in the period of your file, however people paid. It is not money you lost.</>],
  ["How do I load the file into the register?", <>Use the same import you use for prices. Keep a copy of the old file first. Import, then scan two or three changed items with SNAP as the payment to check. If your dealer does it, make a link on the approved list and send it to them.</>],
  ["A row can't be changed in the file", <>Some Excel cells hold a formula, and some XML has no place for the flag. We leave those alone and put them on the printed list so you can key them in.</>],
  ["I approved too soon", <>An owner can reopen the list, change it and approve it again. The record keeps both approvals, and the file of each one can be downloaded from the list.</>],
  ["Can my staff use it?", <>Yes. Invite them under Workspace. Members can upload, answer and look things up. Only owners approve.</>],
  ["How do I get my data out or delete it?", <>Owners can download everything as a zip file, and delete the whole workspace, under Workspace. Anyone can delete a list that was never approved. After an approval only an owner can, also when the list was reopened. Only owners delete a store.</>],
];
/** The questions above, by the moment you have them. */
const topics: [string, string, number[]][] = [["file", "Getting your list out", [0, 1, 9]], ["answers", "Reading the answers", [2, 3, 4, 5, 6, 7]], ["till", "Back into the register", [8, 10]], ["account", "Your team and your data", [11, 12]]];
export default function Page() {
  return (
    <div className="help">
      <div className="help-side">
        <h1>Help</h1>
        <nav aria-label="Help topics">{topics.map(([id, name]) => <a key={id} href={`#${id}`}>{name}</a>)}</nav>
        <p>Still stuck? <Link href="/contact">Write to us</Link>.</p>
      </div>
      <div>{topics.map(([id, name, which]) => (
        <section key={id} id={id} aria-labelledby={`${id}-h`}>
          <h2 id={`${id}-h`}>{name}</h2>
          <div className="qa">{which.map((n) => <div key={n}><h3>{all[n][0]}</h3><p>{all[n][1]}</p></div>)}</div>
        </section>
      ))}</div>
    </div>
  );
}

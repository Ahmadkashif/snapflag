import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export const metadata: Metadata = { title: "Terms", description: "The terms for using SnapFlag." };
export default function Page() {
  return (
    <div className="text">
      <h1>Terms</h1>
      <p>Last changed December 31, 2026.</p>
      <h2>What {product.name} does</h2>
      <p>It compares your item list with public SNAP rules and suggests changes. You decide which changes to make. It is not legal advice and it is not run or approved by any government office.</p>
      <h2>Your part</h2>
      <ul>
        <li>Your store stays responsible for what it sells for SNAP and for the flags in its register.</li>
        <li>An owner reviews the changes before approving them. Check a few items at the register after loading a file.</li>
        <li>Upload only lists you have the right to use. Keep your password to yourself.</li>
        <li>Don&apos;t try to break the service or get at other stores&apos; data.</li>
      </ul>
      <h2>Mistakes</h2>
      <p>The answers can be wrong. Our <Link href="/method">accuracy page</Link> says how often in our own tests. States also change their rules. We show the day we read each one.</p>
      <h2>Your data</h2>
      <p>Your lists stay yours. We use them only to run the service for you, as the <Link href="/privacy">privacy page</Link> says.</p>
      <h2>Paying</h2>
      <p>The trial lasts {product.trialDays} days. Paid plans renew each month until you cancel. After you cancel you can still open and export your data.</p>
      <h2>Ending</h2>
      <p>You can delete your account at any time. We may close an account that breaks these terms, and will let the owner export its data unless the law stops us.</p>
      <h2>Limits of our responsibility</h2>
      <p>The service is provided as it is. As far as the law allows, we are not responsible for fines, lost SNAP authorization or lost sales that follow from a flag you approved.</p>
    </div>
  );
}

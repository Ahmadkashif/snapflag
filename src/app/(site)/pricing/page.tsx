import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Do } from "@/client/account-forms";
export const metadata: Metadata = { title: "Pricing", description: `$${product.plans[0].monthly} a month for one store, $${product.plans[1].monthly} a month for up to 10. ${product.trialDays}-day free trial with your own list.` };
export default function Page() {
  const t = product.trial;
  return (
    <div className="text">
      <h1>Pricing</h1>
      <p className="lead">Try it on your own list for {product.trialDays} days. No card needed.</p>
      <table className="prices">
        <caption>What each plan includes</caption>
        <thead><tr><td /><th scope="col">{t.name}</th>{product.plans.map((p) => <th key={p.id} scope="col">{p.name}</th>)}</tr></thead>
        <tbody>
          <tr><th scope="row">Price</th><td>$0</td>{product.plans.map((p) => <td key={p.id}><b>${p.monthly}</b> a month</td>)}</tr>
          <tr><th scope="row">Stores</th><td>{t.limits.stores}</td>{product.plans.map((p) => <td key={p.id}>{p.limits.stores}</td>)}</tr>
          <tr><th scope="row">People</th><td>{t.limits.members}</td>{product.plans.map((p) => <td key={p.id}>{p.limits.members}</td>)}</tr>
          <tr><th scope="row">Stored lists</th><td>{t.limits.storageMb} MB</td>{product.plans.map((p) => <td key={p.id}>{p.limits.storageMb / 1000} GB</td>)}</tr>
          <tr><th scope="row">Items in one list</th><td colSpan={3}>Up to 60,000</td></tr>
          <tr><th scope="row">Checks, answers, downloads</th><td colSpan={3}>No limit</td></tr>
        </tbody>
      </table>
      <p className="row"><Link href="/sign-up" className="button">Create account</Link><Do path="/api/sample" then="/app">Try the sample store</Do></p>
      <h2>Why monthly?</h2><p>New items arrive every week and states keep changing their limits. If you only want to fix the list once, pay for one month, download everything and cancel.</p>
      <h2>What happens when the trial ends?</h2><p>You can still open and export everything. You choose a plan to make changes.</p>
      <h2>More than 10 stores?</h2><p><Link href="/contact">Write to us</Link> and say how many stores and which states.</p>
    </div>
  );
}

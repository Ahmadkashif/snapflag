import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export const metadata: Metadata = { title: "Privacy", description: "What SnapFlag stores, why, and how to delete it." };
export default function Page() {
  return (
    <div className="text">
      <h1>Privacy</h1>
      <p>Last changed December 31, 2026.</p>
      <h2>What we store</h2>
      <ul>
        <li><strong>Your account:</strong> name, email address and a scrambled password.</li>
        <li><strong>Your store&apos;s data:</strong> store names, states, the item lists you upload, sales columns in them, your answers, and a record of who changed what.</li>
        <li><strong>Safety records:</strong> your sign-in sessions with internet address and browser type, and short-lived counts that stop abuse.</li>
        <li><strong>Messages</strong> you send us through the contact form.</li>
      </ul>
      <p>We don&apos;t need anything about your shoppers. Please don&apos;t upload lists of customers or card numbers.</p>
      <h2>What we use it for</h2>
      <p>To check your lists, keep your account safe, send the emails you ask for and answer you. We don&apos;t sell it, we don&apos;t show ads, and we don&apos;t use your lists to build products for others.</p>
      <h2>Who else handles it</h2>
      <p>The company that hosts our server, the one that sends our email, and, when you pay, Stripe, which handles your card. Card numbers never reach our server.</p>
      <h2>Cookies</h2>
      <p>One cookie keeps you signed in. There are no tracking cookies and no outside analytics.</p>
      <h2>Links you share</h2>
      <p>Anyone with a share link can see that one approved list and download its file until the link ends or you switch it off.</p>
      <h2>How long we keep it</h2>
      <p>Until you delete it. A sample store is deleted after 24 hours. Backups are replaced over time.</p>
      <h2>Your choices</h2>
      <p>You can download or delete a list, a workspace or your account yourself. For anything else about your data, <Link href="/contact">write to us</Link>.</p>
      <p>{product.name}</p>
    </div>
  );
}

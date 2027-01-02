import type { Metadata } from "next";
import { ContactForm } from "@/client/contact";
export const metadata: Metadata = { title: "Contact", description: "Ask about your register's file, a state rule or a wrong answer." };
export default function Page() {
  return (
    <div className="text">
      <h1>Contact</h1>
      <p>Tell us which state you are in and which register you use. If an answer is wrong, send the item&apos;s name, its barcode and what the package says. Please don&apos;t send shoppers&apos; details.</p>
      <ContactForm />
    </div>
  );
}

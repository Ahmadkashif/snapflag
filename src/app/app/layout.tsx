import Link from "next/link";
import type { ReactNode } from "react";
import { Do } from "@/client/account-forms";
import { Menu } from "@/client/menu";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
import { Logo } from "@/ui/logo";
import { day } from "@/ui/verdict";
import { dayOf } from "@/server/zone";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ws = await pageWorkspace();
  const { state, trialEndsAt, billing } = standing(ws.id);
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="top app-top">
        <Link href="/app" aria-label="SnapFlag, your lists"><Logo /></Link>
        <Menu>
        <nav aria-label="Main">
          <Link href="/app">Lists</Link>
          <Link href="/app/check">Look up an item</Link>
          <Link href="/app/answers">Answers</Link>
          <Link href="/app/history">History</Link>
          <Link href="/app/settings">Workspace</Link>
          {!ws.sample && <Link href="/app/account">Account</Link>}
        </nav>
        <div className="top-end"><span className="who">{ws.name}</span>{!ws.sample && <Do path="/api/auth/sign-out" then="/">Sign out</Do>}</div>
        </Menu>
      </header>
      {state === "sample" && <p role="note" className="strip">This is a made-up store to try things on. It is deleted after 24 hours. <Link href="/sign-up">Create an account to use your own list</Link></p>}
      {state === "trial" && billing && <p role="note" className="strip">Free trial until {day(dayOf(ws, trialEndsAt))}. <Link href="/app/settings#plan">See plans</Link></p>}
      {state === "ended" && <p role="note" className="strip">Your free trial has ended. You can read and export everything. <Link href="/app/settings#plan">Choose a plan to make changes</Link></p>}
      <main id="main" className="work">{children}</main>
    </>
  );
}

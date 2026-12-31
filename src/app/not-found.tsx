import Link from "next/link";
export default function NotFound() {
  return <main className="narrow" id="main"><h1>This page does not exist</h1><p>The address may be mistyped, or a shared link may have ended.</p><p><Link href="/">Go to the home page</Link></p></main>;
}

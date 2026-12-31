import type { Verdict } from "@/engine/judge";
import { type Source, sourceOf } from "@/engine/judge";

export const answerWord = { allowed: "SNAP allowed", barred: "SNAP not allowed", look: "Needs a look" } as const;
export const Badge = ({ answer }: { answer: Verdict["answer"] }) => <span className="badge" data-answer={answer}>{answerWord[answer]}</span>;
export const day = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function Words({ s }: { s: Source }) {
  return (
    <figure className="words">
      <blockquote>{s.words}</blockquote>
      <figcaption><a href={s.url} rel="noreferrer" target="_blank">{s.title}</a>. We read it on {day(s.read)}.</figcaption>
    </figure>
  );
}
/** Why the answer is what it is: our reading, then the official words. */
export function Why({ v }: { v: Verdict }) {
  return (
    <div className="why">
      <p>{v.why}{v.because && ` We know because ${v.because}.`}</p>
      {v.note && <p>{v.note}</p>}
      <Words s={sourceOf(v.ref)} />
    </div>
  );
}

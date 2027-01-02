"use client";
import { type FormEvent, type ReactNode, useState } from "react";
import type { Source } from "@/engine/judge";
import type { Hung, Seen } from "@/product/shelf";
import { send } from "./send";

type State = { id: string; name: string };
const word = { allowed: "Yes", barred: "No", look: "Look" } as const;
const long = { allowed: "SNAP allowed", barred: "SNAP not allowed", look: "Needs a look" } as const;

function Flag({ seen }: { seen: Seen }) {
  return <span className="flag" key={seen.answer} data-answer={seen.answer}>SNAP <b>{word[seen.answer]}</b></span>;
}

/** Seven tags and a blank one. Pick a state and the rule turns them. Without scripts the same form asks the server. */
export function Shelf({ tags, words: given, own, others, start, typed, refused, children }: {
  tags: Hung[]; words: Record<string, Source>; own: State[]; others: ReactNode; start: State; typed?: Hung; refused?: string; children?: ReactNode;
}) {
  const [state, setState] = useState(start), [words, setWords] = useState(given), [mine, setMine] = useState(typed);
  const [picked, setPicked] = useState(typed ? -1 : 2), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const isOwn = own.some((s) => s.id === state.id), id = isOwn ? state.id : "US";
  const tag = picked === -1 && mine ? mine : tags[Math.max(0, picked)], seen = tag.seen[id], source = words[seen.ref];
  const count = (a: Seen["answer"]) => tags.filter((t) => t.seen[id].answer === a).length;

  async function check(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const name = String(new FormData(e.currentTarget).get("item")).trim();
    setBusy(true); setError("");
    try {
      const got = await send<{ tag: Hung; words: Record<string, Source> }>(`/api/try?name=${encodeURIComponent(name)}`, undefined, "GET");
      setWords((w) => ({ ...w, ...got.words })); setMine(got.tag); setPicked(-1);
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  }

  return (
    <form className="shelf" action="/" method="get" onSubmit={check} aria-label="Try the shelf">
      <fieldset className="states">
        <legend>Pick a state. The tags turn to its rule.</legend>
        <div>
          {own.map((s) => <label key={s.id}><input type="radio" name="state" value={s.id} checked={state.id === s.id} onChange={() => setState(s)} /><span>{s.name}</span></label>)}
          <span className="states-more" data-on={!isOwn || undefined}>
            <label className="sr" htmlFor="other">Another state</label>
            <select id="other" name="other" value={isOwn ? "" : state.id} onChange={(e) => setState({ id: e.target.value, name: e.target.selectedOptions[0].text })}><option value="">Another state</option>{others}</select>
          </span>
        </div>
      </fieldset>
      <ul className="rail-tags">
        {tags.map((t, i) => (
          <li key={t.name}><button type="button" className="tag" aria-pressed={picked === i} onClick={() => setPicked(i)}><span className="tag-name">{t.name}</span><Flag seen={t.seen[id]} /></button></li>
        ))}
        <li className="tag blank">
          <label htmlFor="item">Your item, the way your register prints it</label>
          <input id="item" name="item" required maxLength={100} defaultValue={typed?.name} placeholder="SNICKERS BAR" autoComplete="off" />
          <button type="submit" disabled={busy}>Check</button>
          {mine && <button type="button" className="mine" aria-pressed={picked === -1} onClick={() => setPicked(-1)}><span className="sr">{mine.name} </span><Flag seen={mine.seen[id]} /></button>}
        </li>
      </ul>
      <div className="shelf-why">
        <p className="sr" role="status">{refused ?? `${state.name}: ${count("allowed")} yes, ${count("barred")} no, ${count("look")} to look at.`}</p>
        {(error || refused) && <p role="alert" data-part="error">{error || refused}</p>}
        <div aria-live="polite">
          <h2>{tag.name}, {state.name}</h2>
          <p><span className="badge" data-answer={seen.answer}>{long[seen.answer]}</span></p>
          <p>{seen.why}</p>
        </div>
        <figure className="words"><blockquote>{source.words}</blockquote><figcaption><a href={source.url} rel="noreferrer" target="_blank">{source.title}</a></figcaption></figure>
        {children}
      </div>
    </form>
  );
}

"use client";
import { type FormEvent, type ReactNode, useId, useState } from "react";
import { kinds, questions, type FactKey } from "@/engine/facts";
import { Field, Form } from "./form";
import { send } from "./send";

const reload = () => window.location.reload();

export function StoreForm({ store, children }: { store?: { id: string; name: string }; children: ReactNode }) {
  return (
    <Form button={store ? "Save store" : "Add store"} done={reload} action={async (v) => { await send(store ? `/api/stores/${store.id}` : "/api/stores", { name: v.name, place: v.place }, store ? "PATCH" : "POST"); }}>
      <Field label="Store name" name="name" defaultValue={store?.name} maxLength={100} autoComplete="off" />
      {children}
    </Form>
  );
}

/** A file or pasted rows. Opens the new list when it is stored. */
export function ListForm({ store, first }: { store: string; first: boolean }) {
  const [paste, setPaste] = useState(false), id = useId();
  return (
    <Form button={first ? "Upload item list" : "Upload new list"} action={async (_, f) => {
      const body = new FormData(f);
      body.set("store", store);
      const { list } = await send<{ list: { id: string } }>("/api/lists", body);
      window.location.assign(`/app/lists/${list.id}`);
    }}>
      {paste
        ? <p data-part="field"><label htmlFor={id}>Paste rows, with the column titles on top</label><textarea id={id} name="text" required rows={7} spellCheck={false} /><small>Copy the cells from your spreadsheet and paste them here.</small></p>
        : <Field label="Item list from your register" name="file" type="file" accept=".csv,.txt,.tsv,.xlsx,.xml" hint="CSV, Excel (.xlsx) or XML, up to 20 MB." />}
      <button type="button" className="link" onClick={() => setPaste(!paste)}>{paste ? "Choose a file instead" : "Paste rows instead"}</button>
    </Form>
  );
}

const roleNames = { name: "Item name", barcode: "Barcode", department: "Department", flag: "SNAP flag", sales: "Sales in dollars" } as const;
export function ColumnsForm({ id, header, columns, yes, no, seen }: { id: string; header: string[]; columns: Partial<Record<keyof typeof roleNames, number>>; yes: string; no: string; /** The different values in each column, when there are few. */ seen: string[][] }) {
  const [flag, setFlag] = useState(columns.flag);
  return (
    <Form button="Check my items" done={() => window.location.assign(`/app/lists/${id}`)} action={async (v) => {
      const picked = Object.fromEntries(Object.keys(roleNames).filter((r) => v[r] !== "").map((r) => [r, Number(v[r])]));
      await send(`/api/lists/${id}`, { columns: picked, yes: v.yes ?? "Y", no: v.no ?? "N" }, "PATCH");
    }}>
      <div className="fields">
        {(Object.keys(roleNames) as (keyof typeof roleNames)[]).map((r) => (
          <p data-part="field" key={r}>
            <label htmlFor={`col-${r}`}>{roleNames[r]}{r !== "name" && <small> (if you have it)</small>}</label>
            <select id={`col-${r}`} name={r} defaultValue={columns[r] ?? ""} required={r === "name"} onChange={(e) => { if (r === "flag") setFlag(e.target.value === "" ? undefined : Number(e.target.value)); }}>
              <option value="">Not in my file</option>
              {header.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
            </select>
          </p>
        ))}
        {flag !== undefined && <>
          <Field key={`y${flag}`} label="Your file writes yes as" name="yes" defaultValue={yes} maxLength={30} autoComplete="off" hint={seen[flag]?.length ? `Values in this column: ${seen[flag].map((s) => s || "(empty)").join(", ")}` : undefined} />
          <Field key={`n${flag}`} label="Your file writes no as" name="no" defaultValue={no} maxLength={30} autoComplete="off" required={false} hint="Leave empty if no is an empty cell." />
        </>}
      </div>
      {flag === undefined && <p className="hint">Without a SNAP column we make you a new list with barcode, name and SNAP.</p>}
    </Form>
  );
}

const groups = Object.entries(kinds).reduce<Record<string, [string, string][]>>((g, [id, k]) => { (g[k.group] ??= []).push([id, k.name]); return g; }, {});
function KindSelect({ value, required }: { value?: string; required?: boolean }) {
  const id = useId();
  return (
    <p data-part="field"><label htmlFor={id}>What is it?</label>
      <select id={id} name="kind" defaultValue={value ?? ""} required={required}>
        <option value="">Choose the closest</option>
        {Object.entries(groups).map(([g, ks]) => <optgroup key={g} label={g}>{ks.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</optgroup>)}
      </select>
    </p>
  );
}

type Said = { kind?: string; facts?: Record<string, boolean | number>; allowed?: boolean };
/** Reads the questions of a form into an answer. Empty questions are left out. */
function said(f: FormData): Said {
  const facts: NonNullable<Said["facts"]> = {};
  for (const [k, v] of f) if (k.startsWith("fact.") && v !== "") facts[k.slice(5)] = v === "yes" ? true : v === "no" ? false : Number(v);
  const kind = f.get("kind"), own = f.get("allowed");
  return { ...(kind ? { kind: String(kind) } : {}), ...(Object.keys(facts).length ? { facts } : {}), ...(own ? { allowed: own === "yes" } : {}) };
}

function YesNo({ name, ask, hint, yes = "Yes", no = "No", required }: { name: string; ask: string; hint?: string; yes?: string; no?: string; required?: boolean }) {
  const id = useId();
  return (
    <fieldset aria-describedby={hint ? id : undefined}>
      <legend>{ask}</legend>
      <label><input type="radio" name={name} value="yes" required={required} /> {yes}</label>
      <label><input type="radio" name={name} value="no" required={required} /> {no}</label>
      {hint && <small id={id}>{hint}</small>}
    </fieldset>
  );
}
function Question({ fact }: { fact: FactKey }) {
  const q = questions[fact];
  if (!q) return null;
  return q.number
    ? <Field label={`${q.ask} (${q.number})`} hint={q.hint} name={`fact.${fact}`} type="number" min={0} max={5000} step="any" inputMode="decimal" required={false} />
    : <YesNo name={`fact.${fact}`} ask={q.ask} hint={q.hint} />;
}

type Asked = (FactKey | "kind" | "decide")[];
/** The questions for one item or a group of items, and two ways out: say what it is, or decide yourself. */
export function AnswerForm({ path, body, ask, items, all, button = "Save answer", tick, guess }: {
  path: string; body?: Record<string, unknown>; ask: Asked; button?: string;
  /** Items this answer can cover, for a group. */
  items?: { id: string; name: string }[];
  /** The group's own name, sent when every item is ticked. */
  all?: { group: string; count: number };
  /** Start with every item ticked. */
  tick?: boolean;
  /** Chosen in the list to begin with. The person confirms or changes it. */
  guess?: string;
}) {
  const [on, setOn] = useState<Set<string>>(new Set(tick || items?.length === 1 ? items?.map((i) => i.id) : []));
  const [other, setOther] = useState<"" | "kind" | "decide">("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const showKind = ask.includes("kind") || other === "kind", showDecide = ask.includes("decide") || other === "decide";
  const facts = other ? [] : ask.filter((a): a is FactKey => a !== "kind" && a !== "decide");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const answer = said(new FormData(e.currentTarget));
    if (!Object.keys(answer).length) return setError("Answer at least one question.");
    if (items && !on.size) return setError("Tick the items this answer is for.");
    setBusy(true); setError("");
    try {
      const every = all && items && on.size === items.length;
      await send(path, { ...body, ...(items ? (every ? { group: all.group } : { items: [...on] }) : {}), ...answer });
      reload();
    } catch (x) { setError((x as Error).message); setBusy(false); }
  }
  const flip = (id: string) => setOn((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  return (
    <form onSubmit={submit} className="answer" method="post">
      {items && items.length > 1 && (
        <fieldset className="ticks">
          <legend>Items this answer is for</legend>
          <label><input type="checkbox" checked={on.size === items.length} onChange={(e) => setOn(new Set(e.target.checked ? items.map((i) => i.id) : []))} /> <b>All {all?.count ?? items.length}</b></label>
          <div>{items.map((i) => <label key={i.id}><input type="checkbox" checked={on.has(i.id)} onChange={() => flip(i.id)} /> {i.name}</label>)}</div>
        </fieldset>
      )}
      {facts.map((f) => <Question key={f} fact={f} />)}
      {showKind && <KindSelect value={guess} required={!showDecide} />}
      {showDecide && <YesNo name="allowed" ask="Is it allowed for SNAP?" hint="Only after you asked the state or read its list. Your name is kept with this answer." yes="Allowed" no="Not allowed" required={!showKind} />}
      <p role="alert" data-part="error">{error}</p>
      <p className="row"><button type="submit" disabled={busy}>{button}</button>
        {!ask.includes("kind") && other !== "kind" && <button type="button" className="link" onClick={() => setOther("kind")}>It is something else</button>}
        {!ask.includes("decide") && other !== "decide" && <button type="button" className="link" onClick={() => setOther("decide")}>I know the answer</button>}
        {other && <button type="button" className="link" onClick={() => setOther("")}>Back to the question</button>}
      </p>
    </form>
  );
}

/** Opens the answer form for one item only when it is asked for, so long lists stay quick. */
export function Correct({ path, body, id, name, ask = ["kind"] }: { path: string; body?: Record<string, unknown>; id?: string; name: string; ask?: Asked }) {
  const [open, setOpen] = useState(false);
  return open
    ? <AnswerForm path={path} body={body} ask={ask} items={id ? [{ id, name }] : undefined} />
    : <button type="button" className="link" onClick={() => setOpen(true)}>Correct this<span className="sr">: {name}</span></button>;
}

/** Leaves an item out of the change, or puts it back. */
export function Keep({ list, id, name, skip }: { list: string; id: string; name: string; skip: boolean }) {
  const [off, setOff] = useState(skip), [error, setError] = useState("");
  const flip = async () => {
    setOff(!off); setError("");
    try { await send(`/api/lists/${list}/choice`, { items: [id], skip: !off }); reload(); } catch (e) { setOff(off); setError((e as Error).message); }
  };
  return <><label className="keep"><input type="checkbox" checked={!off} onChange={flip} /> Change it<span className="sr">: {name}</span></label><span role="alert" data-part="error">{error}</span></>;
}

export function LoadedForm({ token }: { token: string }) {
  return (
    <Form button="It is in the register" done={reload} action={async (v) => { await send(`/api/shared/${token}`, { by: v.by }); }}>
      <Field label="Your name" name="by" maxLength={100} autoComplete="name" hint="Press this after you load the file, so the store knows." />
    </Form>
  );
}
export const PrintButton = () => <button type="button" className="screen-only" onClick={() => window.print()}>Print this page</button>;

import { own, plain, refused } from "./states";

export function StateSelect({ id, name = "place", value = "" }: { id: string; name?: string; value?: string }) {
  return (
    <select id={id} name={name} defaultValue={value} required>
      <option value="" disabled>Choose a state</option>
      <optgroup label="States with their own food limits">{own.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
      <optgroup label="Federal rule only">{plain.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
      <optgroup label="Not covered yet">{refused.map((s) => <option key={s.id} value={s.id} disabled>{s.name}</option>)}</optgroup>
    </select>
  );
}

import type { Change } from "@/product/lists";

/** The approved changes as a plain table, for the printed list and the dealer's page. */
export function Changes({ rows, ticks }: { rows: Change[]; ticks?: boolean }) {
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label="Approved changes"><table>
      <thead><tr>{ticks && <th scope="col">Done</th>}<th scope="col">Item</th><th scope="col">Barcode</th><th scope="col">Was</th><th scope="col">Now</th></tr></thead>
      <tbody>{rows.map((c) => <tr key={c.id}>{ticks && <td><span className="box" /></td>}<th scope="row">{c.name}</th><td>{c.barcode}</td><td>{c.before || "(empty)"}</td><td><b>{c.after || "(empty)"}</b></td></tr>)}</tbody>
    </table></div>
  );
}

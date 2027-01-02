import { checkDigit, hasCheckDigit } from "./barcode.ts";
import { parseCsv } from "./table.ts";

export type ListRow = { code: string; name: string; /** What was wrong with the published code, in plain words. */ mended?: string };

/**
 * Reads Oklahoma's published barcode list. The column a store would match against is damaged for most rows:
 * rows without a category have lost the check digit, and some long codes have lost their first digit.
 * The "gtin" column is right where it is filled in.
 */
export function readOklahomaList(csv: string): ListRow[] {
  const rows = parseCsv(csv).rows;
  const head = rows[0]?.map((c) => c.text.trim().toLowerCase()) ?? [];
  const at = (name: string) => head.indexOf(name);
  const [g, u, b, p] = [at("gtin"), at("upc"), at("brand_name"), at("product_name")];
  if (g < 0 || u < 0 || p < 0) throw new Error("This does not look like Oklahoma's list: the columns gtin, upc and product_name are missing.");
  const out = new Map<string, ListRow>();
  for (const r of rows.slice(1)) {
    const gtin = r[g]?.text.trim() ?? "", upc = r[u]?.text.trim() ?? "";
    const brand = b < 0 ? "" : r[b]?.text.trim() ?? "", product = r[p]?.text.trim() ?? "";
    const name = brand && !product.toUpperCase().startsWith(brand.toUpperCase()) ? `${brand} ${product}` : product;
    let code: string, mended: string | undefined;
    if (/^\d{8,14}$/.test(gtin) && hasCheckDigit(gtin)) {
      code = gtin.padStart(14, "0");
      if (upc.padStart(14, "0") !== code) mended = `The state's list prints this code as ${upc}, with a digit missing. We matched the full code from its other column.`;
    } else {
      const bare = upc.replace(/^0+/, "");
      if (!/^\d{5,13}$/.test(bare)) continue;
      code = (bare + checkDigit(bare)).padStart(14, "0");
      mended = `The state's list prints this code as ${upc}, without its last digit. We worked the digit out.`;
    }
    if (!out.has(code)) out.set(code, { code, name, mended });
  }
  return [...out.values()];
}

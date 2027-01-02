/** Barcodes as registers really print them: missing zeros, missing check digits, short UPC-E codes. */

/** The last digit of a UPC or EAN, worked out from the digits before it. */
export function checkDigit(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum += Number(body[body.length - 1 - i]) * (i % 2 ? 1 : 3);
  return (10 - (sum % 10)) % 10;
}
export const hasCheckDigit = (code: string) => /^\d{2,}$/.test(code) && checkDigit(code.slice(0, -1)) === Number(code.at(-1));

/** Turns an 8-digit UPC-E code (number system, six digits, check digit) into its 12-digit UPC. */
export function expandUpcE(code: string): string | undefined {
  if (!/^[01]\d{7}$/.test(code)) return undefined;
  const [n, a, b, c, d, e, f, check] = code;
  const body = f <= "2" ? `${n}${a}${b}${f}0000${c}${d}${e}` : f === "3" ? `${n}${a}${b}${c}00000${d}${e}` : f === "4" ? `${n}${a}${b}${c}${d}00000${e}` : `${n}${a}${b}${c}${d}${e}0000${f}`;
  return checkDigit(body) === Number(check) ? body + check : undefined;
}

export type Barcode = {
  /** The digits as the store has them. */
  given: string;
  /** Every 14-digit form this code could stand for, best guess first. Empty for a store's own codes and PLUs. */
  forms: string[];
  /** What had to be repaired to read it. */
  repaired?: "check digit" | "short code";
};

/**
 * Reads a barcode from a register. A code that passes its check digit is taken as it is.
 * One that doesn't is read as a code whose check digit the register left off.
 */
export function readBarcode(raw: unknown): Barcode {
  let given = String(raw ?? "").trim().replace(/^'|[\s-]/g, "");
  if (/^\d+\.0+$/.test(given)) given = given.slice(0, given.indexOf("."));
  if (/^\d(\.\d+)?e\+\d+$/i.test(given)) given = BigInt(Math.round(Number(given))).toString(); // a spreadsheet's 1.23E+11
  if (!/^\d+$/.test(given)) return { given, forms: [] };
  const bare = given.replace(/^0+/, "");
  if (given.length > 14 || bare.length < 6) return { given, forms: [] }; // PLUs and the store's own numbers
  const forms: string[] = [];
  let repaired: Barcode["repaired"];
  const short = given.length === 8 ? expandUpcE(given) : undefined;
  if (short) { forms.push(short.padStart(14, "0")); repaired = "short code"; }
  if (hasCheckDigit(bare) && bare.length >= 8) forms.push(given.padStart(14, "0"));
  // Up to 11 digits is a UPC with its check digit missing. 12 is an EAN with it missing, and only if it fails as it stands.
  if (bare.length <= 11 || (bare.length === 12 && !hasCheckDigit(bare))) {
    const whole = (bare + checkDigit(bare)).padStart(14, "0");
    if (!forms.length) repaired = "check digit";
    if (!forms.includes(whole)) forms.push(whole);
  }
  return { given, forms, repaired };
}

/**
 * Some registers leave the check digit off every code. Looks at the whole list to tell which kind it is,
 * so a code that passes by chance isn't read the wrong way.
 */
export function listStyle(codes: unknown[]): "full" | "no check digit" {
  let pass = 0, seen = 0;
  for (const c of codes) {
    const bare = String(c ?? "").replace(/\D/g, "").replace(/^0+/, "");
    if (bare.length < 9 || bare.length > 13) continue;
    seen++;
    if (hasCheckDigit(bare)) pass++;
  }
  return seen >= 5 && pass / seen < 0.5 ? "no check digit" : "full";
}

/** The one 14-digit form to look up, given how the rest of the list is written. */
export function lookupForm(raw: unknown, style: "full" | "no check digit"): string | undefined {
  const { given, forms } = readBarcode(raw);
  if (!forms.length) return undefined;
  const bare = given.replace(/^0+/, "");
  if (style === "no check digit" && bare.length <= 12) return (bare + checkDigit(bare)).padStart(14, "0");
  return forms[0];
}

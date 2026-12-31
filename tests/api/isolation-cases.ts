import { pdf, type Person, upload } from "./helpers";
import { listOf, storeOf } from "./shop";

const list = (rest = "", approved = false) => ({ make: async (p: Person) => `/api/lists/${(await listOf(p, "SECRET-A.csv", { approved })).id}${rest}` });
/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/stores/[id]": { make: async (p) => `/api/stores/${(await storeOf(p)).id}`, change: { name: "stolen" } },
  "/api/lists/[id]": { ...list(), change: { columns: { name: 1 }, yes: "Y", no: "N" } },
  "/api/lists/[id]/answers": { ...list("/answers"), change: { items: ["x"], allowed: true } },
  "/api/lists/[id]/choice": { ...list("/choice"), change: { items: ["x"], skip: true } },
  "/api/lists/[id]/approve": list("/approve"),
  "/api/lists/[id]/file": list("/file", true),
  "/api/lists/[id]/record": list("/record", true),
  "/api/answers/[id]": { make: async (p) => {
    const l = await listOf(p), { items } = await p.ok("GET", `/api/lists/${l.id}?show=look`);
    if (items.length) await p.ok("POST", `/api/lists/${l.id}/answers`, { items: [items[0].id], kind: "grocery" });
    return `/api/answers/${(await p.ok("GET", "/api/answers")).answers[0].id}`;
  } },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/shared/[token]", "/api/contact", "/api/try"];

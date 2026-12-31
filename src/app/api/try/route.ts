import { addressOf, answer } from "@/server/api";
import { Oops } from "@/server/errors";
import { limit } from "@/server/limit";
import { hang, wordsFor } from "@/product/shelf";

/** The blank tag on the home page. Reads the name, keeps nothing. */
export const GET = (req: Request) => answer(req, () => {
  limit(`try:${addressOf(req.headers)}`, 60, 600);
  const name = new URL(req.url).searchParams.get("name")?.trim() ?? "";
  if (!name) throw new Oops(400, "Type an item name first.");
  if (name.length > 100) throw new Oops(400, "That name is too long. The most is 100 characters.");
  const tag = hang(name);
  return { tag, words: wordsFor([tag]) };
});

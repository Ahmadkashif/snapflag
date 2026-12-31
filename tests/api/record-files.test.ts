import { expect, test } from "vitest";
import { db } from "@/server/db";
import { join, signUp } from "./helpers";
import { listOf } from "./shop";

test("a member can't delete the file behind an approved list", async () => {
  const o = await signUp(), m = await join(o), { id } = await listOf(o, "register.csv", { approved: true });
  const row = db().prepare("select file_id, status from item_list where id = ?").get(id) as { file_id: string; status: string };
  expect(row.status).toBe("approved");
  expect((await m.call("DELETE", `/api/files/${row.file_id}`)).status).toBe(409);
  expect((await o.get(`/api/lists/${id}/file`)).status).toBe(200);
});

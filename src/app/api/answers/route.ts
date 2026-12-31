import type { Remembered } from "@/product/lists";
import { api } from "@/server/api";

export const GET = api(({ ws }) => ({ answers: ws.data.list<Remembered>("remembered", { order: "updated_at", desc: true }) }));

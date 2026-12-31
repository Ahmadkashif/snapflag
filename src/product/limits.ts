import { scoped } from "../server/scoped.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are already counted. */
export const counters: Record<string, (workspaceId: string) => number> = {
  stores: (id) => scoped(id).count("store"),
};

/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "SnapFlag",
  /** Short, lower case. Used for cookies and file names. */
  slug: "snapflag",
  port: 5230,
  trialDays: 14,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 5, storageMb: 200, stores: 2 } } as Plan,
  plans: [
    { id: "solo", name: "One store", monthly: 29, currency: "USD", stripePriceEnv: "STRIPE_PRICE_SOLO", limits: { members: 3, storageMb: 1000, stores: 1 } },
    { id: "team", name: "Up to 10 stores", monthly: 99, currency: "USD", stripePriceEnv: "STRIPE_PRICE_TEAM", limits: { members: 25, storageMb: 10000, stores: 10 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/png", "image/jpeg", "image/webp", "text/csv", "text/plain",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  },
};

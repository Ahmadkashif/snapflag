# SnapFlag

![SnapFlag](brand/logo.svg)

SnapFlag checks the SNAP (food stamp) flags in a small store's register. The owner uploads the register's item list. SnapFlag shows which allowed food is refused, which barred food goes through, and what someone must check on the package. The owner approves, and gets the same file back with only the SNAP column changed.

![A checked list](docs/screenshots/main.png)

It covers **Florida, Idaho, Indiana, Montana, Oklahoma and Virginia**, which have their own limits, and states that have none. It says no for states whose rules we have not read in full.

## Run it

With Docker:

```sh
docker compose up --build
```

Or with Node 24 or newer:

```sh
npm ci
npm run dev
```

Then open http://127.0.0.1:5230. "Try the sample store" needs no account and no settings. `npm run seed` makes an account with the sample store in it and prints the password. Settings are in `.env.example`; all are optional on your own computer.

### Barcode labels and Oklahoma's list

The product works from item names alone. With this step it also looks up barcodes:

```sh
npm run reference
```

It downloads the Open Food Facts export (about 1.6 GB) and Oklahoma's published list, and writes `data/reference.db`. Run it again when either changes. Neither is in this repository: see `DATA_LICENSES.md`.

## How it decides

1. **What is it?** An answer the store gave before comes first. Then the item's name. If the name says nothing, the barcode's label data, then the department. If the name and the department disagree, a person is asked. A barcode on the state's own list is barred whatever the name says.
2. **What does the rule need to know?** Each state's definition is written out as conditions, such as "contains flour" or "over 50% juice" (`src/engine/places.ts`), with the official words, the link and the date.
3. **Do we know it?** If a fact the rule needs is missing, the answer is "needs a look", with the question to answer. It doesn't say "allowed" when it knows that a fact is missing. It can still misread a name: see the numbers below.

No outside service and no AI model is called. The same input always gives the same answer.

## How well it works

Measured on December 31, 2026. All numbers, and how to repeat them, are in `eval/RESULTS.md`.

| Against the simple way | Result |
|---|---|
| Switching SNAP off for the whole drinks department | In Florida 74.7% of 12,202 drinks are still allowed, so this refuses three in four by mistake. In Oklahoma, 30.7% |
| Matching Oklahoma's list as published | 17,985 of its 30,088 codes are damaged. As published it matches 3,942 of 830,601 US product barcodes. After our mending, 10,661 |

| Reading the name alone, barred items from Oklahoma's list, test half | Short register names (5,593) | Full names (8,601) |
|---|---|---|
| Barred | 59.9% | 62.2% |
| Needs a look | 38.9% | 35.7% |
| **Wrongly called allowed** | **1.1%** | **2.1%** |

**Our target was under 1%. We missed it.** Some of the misses are items that the state's own page allows but its list bars. We count them as misses.

Of 4,997 ordinary groceries, 73.2% were allowed from the name alone, 26.3% needed a look and 0.5% were wrongly barred. This set was used while building, so expect a little worse.

Under the federal rule alone, 77.6% of those groceries were allowed, 22.4% needed a look and 1 was wrongly barred.

Uploading, checking and saving 10,000 items took 2.4 seconds on the build machine.

## Limits

- We have not tested files exported by real stores. We tested CSV, Excel and XML files we made, one of them in the layout a register maker publishes.
- State rules change, and some are in court. Someone must reread them every month. Each answer shows the date we read the rule.
- It is not legal advice. The store stays responsible for its flags.

## Tests

```sh
npm test                                  # engine, API, one store can't see another's data
npm run typecheck
npx playwright install chromium           # once
npm run test:e2e                          # the full journey, laptop and 360 px phone, with axe
npm run eval -- data/reference.db LIST.csv test   # the measurements, after npm run reference
```

To use an installed Chrome instead: `PW_CHANNEL=chrome npm run test:e2e`.

## Backup and restore

Everything lives in one folder, `DATA_DIR` (`./data`, or the `data` volume in Docker): the database, uploaded files and the sign-in secret.

- **Back up:** `npm run backup` writes a dated copy to `backups/` while the product runs. Keep copies on another machine.
- **Restore:** stop the product, move everything out of `DATA_DIR`, put the copied files in, and start it. Newer database changes are applied at start.
- `reference.db` can be made again, so it needs no backup.

## Payments and email

Both are off until you add keys. Without Stripe keys the product offers a free trial and takes no money. Without SMTP, messages wait in an outbox: `npm run outbox`.

## Where things are

| | |
|---|---|
| `src/engine/` | Rules, name reading, file reading and writing. No web code |
| `src/product/` | Lists, answers, approvals, the sample store |
| `src/app/` | Website, signed-in screens, API |
| `src/server/` | Accounts, workspaces, files, billing, email |
| `brand/`, `docs/` | Logo and brand page, market page, screenshots |

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.

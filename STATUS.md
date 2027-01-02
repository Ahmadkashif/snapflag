# Status

SnapFlag, first version. Checked January 2, 2027. Port 5230.

## Acceptance criteria

| # | Criterion (full text in `docs/PRODUCT.md`) | State | Proof |
|---|---|---|---|
| 1 | The store's own file comes back with only the SNAP column changed | Met | `tests/api/lists.test.ts` for CSV, Excel, XML and old Windows text, compared byte by byte for text files. Browser test compares the download. No file from a real store yet |
| 2 | Official words, link and read date on every verdict | Met | Unit test "gives every rule its words, link and date", browser test |
| 3 | An unknown fact means "needs a look", never "allowed" | Met | `tests/unit`. A misread name can still give a wrong "allowed": see 5 |
| 4 | Example items printed by the six states get the state's answer, or a look | Met | `tests/unit` |
| 5 | Under 1 in 100 barred items called allowed, on the unseen half of Oklahoma's list | **Missed** | **1.1%** on short register names (64 of 5,593), **2.1%** on full names (178 of 8,601). `eval/RESULTS.md`. It is stated on the method page |
| 6 | Measured against the two simple ways | Met | `eval/RESULTS.md`, `README.md` |
| 7 | 10,000 items in under 10 seconds | Met | 2.4 seconds from upload to saved. `tests/api/lists.test.ts` |
| 8 | An answer is remembered for the next list | Met | API test, browser test |
| 9 | Export only after an owner approves, with a record | Met | API test, browser test |
| 10 | Sales shown only from the store's own numbers, with how it is worked out | Met | Unit test, list screen |
| 11 | No store sees another's data. Sample needs no account and is marked | Met | `tests/api/isolation.test.ts` calls every route as another store. Browser test |
| 12 | The journey at 360 px and on a laptop, no serious axe findings | Met | 22 browser runs. axe on every page. Not tried with a screen reader |
| 13 | Only an owner deletes an approved list, and the file of every approval is kept | Met | `tests/api/kept.test.ts`, browser test |

## Measured

On January 2, 2027:

- Unit and API tests: 320 passed. Type check clean.
- Browser tests, laptop and 360 px phone: 22 passed.

From a clean copy on January 1, 2027, before the changes listed below:

- `npm audit`: 0 known problems.
- `docker compose up --build`: built, health check answered, home page served.
- Lighthouse on January 1, one run of each page while other work ran. Performance on a phone: home 96, method 87 and then 99, 98, 100 and 97 in four more runs, the other pages 97 to 100; on a laptop 100 on all. Accessibility 100 on all.
- Lighthouse on December 31, on the same busy machine. Performance over seven runs in a row: home page 86 to 96, middle value 90; pricing 82 to 98, middle value 96. Method page 91 in one run. On the final version it scored 94 and 96. The lowest of all sixteen home page runs that day was 72, while other work held the processor. Accessibility, best practices and search 100 on all three. The home page weighs 277 KB on a phone.
- Engine numbers: `eval/RESULTS.md`. Both halves were run again after the last change to the engine, with the same results, apart from one rotisserie chicken that now needs a look.
- Every state and place a visitor can pick is tested with ordinary food, drinks and candy (`tests/unit/places.test.ts`). Writing those tests found two faults, both fixed: 34 places with only the federal rule sent nearly all food to "needs a look", and Montana asked about caffeine for plain milk, water, juice and diet soda.
- The app sends no usage data to the makers of its web framework or payment library (`tests/api/usage-data.test.ts`).

## Changed on January 2, 2027

- **Hot rotisserie chicken.** A law signed on December 23, 2026 adds it to the hot foods SNAP can buy. We found no start date and no notice to stores. The app now says so beside the older rule and asks about hot rotisserie chicken, where it used to answer "not allowed". Lists approved before keep their answers, and the next upload asks again (`tests/unit/rotisserie.test.ts`, `tests/api/lists.test.ts`).
- **State counts follow the dates.** The numbers on the home page, the map, the state page and the method page come from the start date of each state's rule, so they change on that day (`tests/unit/states.test.ts`). A state moves to "not covered yet" on the day its own limits start, until we have read them.
- **Sample.** Every item has its own price, and the older list was loaded on a working day (`tests/api/sample.test.ts`).
- **Words.** "Register" and "store" everywhere a person reads.

## Not done, and limits

- **The accuracy target was missed** (criterion 5). We did not tune the words after seeing the test half, because that would make the number meaningless. A new, unseen list is needed to measure any improvement.
- **States.** We tried to read other states and could not: the federal food agency's site, Louisiana and Utah refused us, and hosts in Texas, Arkansas and South Carolina did not answer. The product says no for the states it has not read.
- **Register formats.** Files were made by us, one in the layout a register maker publishes. We claim no register by name.
- **Rules change.** Read on the dates shown beside each rule. Someone must reread them every month.
- About 200 rows of Oklahoma's list were seen before it was split, so a few test rows may not be fully unseen.
- The kept files count toward the storage of the plan. An approval from before this version whose list was reopened then has no copy of its file, only its changes in the record.
- Real payments and real email have not been tried. Both are off until the owner adds keys.

## Needed from the owner

See the end of `docs/MARKET.md`. Before launch: a lawyer for `src/app/(site)/privacy/page.tsx` and `src/app/(site)/terms/page.tsx`, a trademark search, `CONTACT_EMAIL`, SMTP and Stripe keys, a domain, and real register exports from at least three makes.

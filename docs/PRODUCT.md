# The product

## Buyer
The owner of one to ten corner stores or gas stations that take SNAP (food stamps). They set up the register themselves or call the dealer who sold it.

## Their job today
Every item in the register has a yes or no flag for SNAP. New items arrive every week. The owner copies the flag from the department, guesses, or calls the dealer. Since January 2026 some states also bar soda, candy, energy drinks or packaged desserts, each with its own definitions. Two things go wrong:

1. **Allowed food is refused.** The shopper pays cash, puts it back, or leaves the whole basket.
2. **Barred food goes through.** That puts the store's SNAP license at risk.

## Promise
Give us your register's item list. Get back the same file with the SNAP flags fixed, the reason for every change, and a short list of items to check by hand.

## Who we serve better
Small stores whose list comes out of an ordinary register, with short names like `HRSH KIT KAT KS`. Rivals sell barcode lists to chains, or a whole new register. We check the store's **own** list, in both directions, and hand back the store's own file.

## The journey
1. Pick the state. Upload the item list (CSV, Excel or register XML), paste it, or type items in.
2. Confirm which column is which. We guess first.
3. See three groups: **refused but allowed**, **allowed but barred**, and **needs a look**. Each item shows the rule, the state's own words and a link.
4. Answer the open questions from the label ("Does it list flour?"). One answer can cover a whole group of the same product.
5. The owner approves the changes by name.
6. Download the same file with only the SNAP column changed, a printed list for registers that can't load files, and a record of who decided what.
7. When new items arrive, add the new list. Only new or changed items need a look. Earlier answers are kept.
8. At the counter: type or scan a barcode and get the answer.

## Places covered in version one
- **States with their own food limits:** Florida, Idaho, Indiana, Montana, Oklahoma, Virginia. We opened and read each state's own text.
- **States without their own limits:** the federal rule.
- **Not covered:** states with limits we have not read in full, or where a court case is open. The product names them and says no.

## Acceptance criteria
1. A store uploads CSV, Excel or register XML it exported, and gets the same rows, order and columns back with only the SNAP column changed.
2. Every verdict shows the rule in the official words, its source link and the date we read it.
3. No item is called allowed when a fact the rule needs is unknown. It goes to "needs a look" with the exact question.
4. All example items printed by the six states get the state's answer, or go to "needs a look". None gets the opposite answer.
5. On barred items from Oklahoma's official list that were not used to build the word list, fewer than 1 in 100 are called allowed.
6. Measured against the two simple ways: flags by department, and matching the state's list as published.
7. A store with 10,000 items gets its answer in under 10 seconds.
8. An answer given once is remembered and used again when the next list comes in.
9. Changes are exported only after an owner approves them. The record shows who, when, before and after.
10. "Sales refused" is shown only from the store's own sales numbers, and the page says how it is worked out.
11. One store never sees another's data. The sample needs no account and is marked as a sample.
12. The whole journey works at 360 px and on a laptop, by keyboard, with no serious axe findings.
13. Once a list was approved, only an owner can delete it. The file of every approval is kept as it was that day.

## Not in version one
- Loading the file into the register for the store. We don't have access to the registers.
- States not listed above. WIC. Online ordering feeds.
- Legal advice. The store stays responsible for its flags, and the product says so.

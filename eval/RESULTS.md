# Measured results, 2026-12-31

Run with `node eval/run.ts REFERENCE.db OKLAHOMA.csv dev|test`. The word list was built from the "dev" half of Oklahoma's list only. The "test" half was run once, after the last word change.
About 200 rows drawn from the whole list were seen before it was split, so a few test rows may not be fully unseen.

## Barred items read from the name alone (Oklahoma's list switched off)

| Names | Half | Barred | Needs a look | Wrongly called allowed |
|---|---|---|---|---|
| Register-style | dev, 7,022 | 78.7% | 21.0% | 20 (0.3%) |
| Register-style | **test, 5,593** | 59.9% | 38.9% | **64 (1.1%)** |
| Full | dev, 8,872 | 58.2% | 39.0% | 246 (2.8%) |
| Full | **test, 8,601** | 62.2% | 35.7% | **178 (2.1%)** |

**The target was under 1% on the test half. It was missed: 1.1% on register-style names, 2.1% on full names.**
Many of the full-name misses are items the state's own page allows, such as 100% vegetable juice, but its list bars. We count them as misses anyway.
When the list is loaded, an item whose barcode is on it is barred whatever its name says.

## Ordinary groceries, read from the name alone (4,997 products)

Allowed 73.2%, needs a look 26.3%, wrongly barred 0.5%. This sample was used while building, so it is not an unseen test.

## Places with only the federal rule

The same names, put to the federal rule alone. All of them are food the federal rule allows, so none should be barred.

| Names | Allowed | Needs a look | Wrongly barred |
|---|---|---|---|
| Ordinary groceries, 4,997 | 77.6% | 22.4% | 1 (0.0%) |
| Soda, energy drinks and candy from Oklahoma's test half, 14,194 | 69.5% | 30.0% | 78 (0.5%) |

Measured again on 2027-01-02, after the new law on hot rotisserie chicken: one chicken moved from barred to "needs a look". Nothing else changed.

Until late on 2026-12-31 a mistake in the engine sent nearly all food in these 34 places to "needs a look". It is fixed, and `tests/unit/places.test.ts` now checks each place. The mistake was only in how these places were set up. The six states with their own limits don't use that part, and every other number on this page came out the same when we ran both halves again after the fix. No words were changed.

## Whole departments against the rule

The quickest way by hand is to switch SNAP off for a whole department. We judged candy and drinks from the label data in Open Food Facts, state by state. These are counts of products, not of sales. The label data comes from volunteers and has mistakes.

| State | Drinks still allowed | Drinks barred | Drinks that need a look | Candy still allowed |
|---|---|---|---|---|
| Florida | **74.7%** | 22.2% | 3.1% | 1.4% |
| Virginia | **72.7%** | 23.4% | 3.8% | 100% |
| Idaho | 47.0% | 37.3% | 15.7% | 10.6% |
| Indiana | 43.3% | 51.0% | 5.7% | 0.0% |
| Montana | 46.6% | 23.5% | 29.8% | 3.0% |
| Oklahoma | 30.7% | 36.9% | 32.4% | 0.0% |

Drinks: 12,202 products. Candy: 25,984. A store that switches off the drinks department in Florida refuses about three in four drinks that the state allows. A store that leaves it on lets about one in five barred ones through.
Montana's row changed on 2026-12-31, from 41.4% allowed and 35.1% to look at. The engine asked about caffeine for plain milk, water, orange juice and diet soda. Montana's energy drink limit needs caffeine and another stimulant such as ginseng or taurine, and of 7,792 US labels of plain drinks like these, 8 list one. The engine now takes that as known unless the label says otherwise. The other states don't use that fact. We ran both halves of Oklahoma's list again and nothing else on this page changed.

For candy, switching off the whole department is close to right everywhere but Virginia, which doesn't bar candy.

## Oklahoma's list, as published against mended

Of 830,601 US product barcodes, the published `upc` column matches 3,942. After mending damaged codes it matches 10,661.

## Speed

10,000 items judged in about 0.7 to 1.0 seconds on the build machine.

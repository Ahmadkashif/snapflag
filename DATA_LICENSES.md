# Data and licences

## In this repository

| What | Where from | Terms |
|---|---|---|
| Rules for six states and the federal rule | Written by us from the official pages, with short quotations. Each rule carries its link and the date we read it (`src/engine/places.ts`) | Laws and government rules. Facts, with short quotations and the source named |
| Word list for item names | Written by us. Checked against one half of Oklahoma's list | Ours |
| Sample store | Made up by us. Codes start with 4000000, the range kept for codes used inside a store | Ours |
| Archivo typeface, through `@fontsource-variable/archivo` | Omnibus-Type | SIL Open Font License 1.1 |
| Logo and pictures | Drawn for SnapFlag | Ours |

## Not in this repository, fetched by `npm run reference`

| What | Terms, in the source's words | What we do about it |
|---|---|---|
| [Open Food Facts](https://world.openfoodfacts.org/data) product export | "The Open Food Facts database is available under the Open Database License (ODbL). The individual contents of the database are available under the Database Contents License (DbCL)." | Commercial use is allowed. We name the source on every answer that uses it and on `/open-data`. The extract we make is offered there under the same licence, with the way we made it. We don't use product photos |
| Oklahoma's list of restricted products | Published by Oklahoma Human Services for retailers. We found no licence on it | Kept out of the repository. The owner fetches it. The product shows the state as the source |

The product works without either of them. Then every answer comes from the item's name and department, and more items need a look.

## Software

Packages are listed in `package-lock.json` with their licences. All are used unchanged.

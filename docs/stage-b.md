# Stage B: dynamic holdings (live since 2026-12-22)

> **A record of how a part of Arnak was built, from before the copied Google Sheet.** Not a setup guide: start at [the README](../README.md), and see [what works in your copy](extras.md).

> File names below are those of that release. [Where each file is now](../tools/moved-files.json).

**What changed.** The app no longer has a list of securities in its code. Every stock, ETF, Israeli fund or currency found in the Ledger gets its own card, logo, chart, table row, share of the portfolio, trade history and details page, and moves to "פוזיציות סגורות" when it is sold.

| File | Role |
|---|---|
| `app/holdings.js` | pure functions: builds the open and closed holdings, chooses price and cost sources, places the cards |
| `app/invest.js` | positions now handle any currency, fees and dividends in ₪, same-day trades listed in the wrong order |
| `app/index.html` | calcs `portfolio`, `holdings`, `trades_all`, `trades`; one details page for every holding; cards that appear and disappear |
| `app/m3.js`, `app/ask.js` | phone: allocation bar, tappable trades, sold holdings. Assistant: average price for every holding, results of sold ones |
| `apps-script/holdings.gs` | when a statement brings a new security, adds its rows to Holdings, Market data and Investments (only adds) |
| `apps-script/market.gs` | stores closes for the added symbols too; tries again when another script is running |
| `apps-script/statement-parse.gs`, `statement-import.gs` | dividends get their security's code; a pending trade is replaced exactly once |
| `tests/fixes.mjs` | one test for every problem the independent review found |

**Rules**
- A security is its code, never its ticker. A line without a code (dividends, some fees, trades waiting for a statement) joins a security only when there is exactly one it can be: `identify()` in `invest.js` is the one place that decides, for the app, the daily line and the assistant; `hdPlan` follows the same rule in the sheet. Anything unclear is listed under the table and on the phone, and left out of the profit.
- Every amount is kept in the holding's own currency. One written in another currency is converted at that day's rate; without a rate the average is unknown.
- Shares moved to another account aren't a sale. More units sold than bought: no final result, and a note.
- Units come from the Ledger. A quantity typed in the sheet that disagrees is ignored, with a note.
- A bare ticker is a US listing. A security in euros or pounds, or one of two sharing a ticker, gets a live price only with its exchange (`AMS:ABC`) in Holdings.
- With a holding missing, the investments total says "חלקי" on desktop and phone, and the gain is measured up to the last complete day.
- Value: the Investments row if there is one (the widget and the daily snapshot read the same row), else units × price × rate.
- Price: live → otherwise the newest of the last stored close, the last statement and the last trade. The Investments formula follows the same order, so the app, the widget and the snapshot agree; such a row says "Estimated: last known price". An older price shows its date in place of today's change.
- Cost: the broker's cost on the last statement, moved forward with later trades → the Investments tab → the Ledger.
- Average price and profit in the holding's own currency leave out fees; fees have their own line. A sold holding's final result includes fees and dividends, before tax.
- An unknown price or exchange rate stays unknown: the total is marked partial. Never 0, never converted at another rate.
- An Israeli fund that isn't known to follow anything stays at its last statement price.
- Leftovers worth less than ₪1 get no card and aren't counted.
- Desktop shows up to 8 cards (the biggest holdings, plus cash); the table always shows all.

**Still specific on purpose**
- Artwork for four symbols. Everything else uses the watchlist's logo or a letter tile.
- The `Live prices` and `Price history` tabs keep their fixed rows; the app matches them by symbol, not by position.
- Without a Ledger (an older copy of the sheet) the previous daily line and the Lots tab are used.

## Checked in a real spreadsheet (invented data)
- The first version of the fund price formula returned an error, so a new Israeli fund never got a value; `VALUE("")` is 0, not an error. Both replaced.
- `SORT` by a one-cell column reads that cell as a column number, so a fund with a single statement had no value. Now sorted by column 1 of a two-column list.
- Google gives `#N/A` for the "price" of an exchange rate; asked without that word, it answers.
- London prices come in pence and Tel Aviv prices in agorot: the price cell checks the currency and divides by 100.

## Went live on 2026-12-22
Backup compared with the sheet cell by cell (no differences except live quotes). `holdingsPreview`: nothing to add. `unitsPreview`: two typed quantities of one security, both equal to the Ledger, now formulas. Old and new code gave the same totals, holdings and all six ranges on the same copy of the sheet.
- Running a function by hand in the editor asks for one more Google permission (prompts and sidebars), which no Arnak script uses. Only approve it to run something by hand. The timers don't need it: `smsLog` ran normally after the install; the first `marketDaily` with the new code is the next morning's.
- For that reason the two previews ran on a copy of the sheet, with the same code, and the two formulas were written directly.
- Rollback: the previous artifact version, the `main` commit before this one for the scripts, and the backup from that day.

## Steps, for next time
1. Take a backup (`backupDaily`) and note the current artifact version for rollback.
2. Apps Script: add `holdings`, replace `market`, `statement-parse` and `statement-import`. Run `holdingsPreview` and `unitsPreview`: they only log what would change.
3. After checking that list: `linkUnits` turns typed quantities that agree with the Ledger into formulas; `syncHoldings` adds the missing rows.
4. Add `withdrawalNote` to the private `personal.js` (see `personal.example.js`).
5. Publish `index.html`, `invest.js`, `holdings.js`, `shim.js`, `m3.js`, `m3.css`, `ask.js`, `arnak.css` and `personal.js`.
6. Compare total worth, portfolio value and all six ranges with the figures before, at the same prices. They must be identical. Results of sold holdings change only by the dividends and fees that were missing.
7. Update the private guide and merge the branch.

## Why the "past month" figure had three values
All three were reproduced exactly from the same data.

| Figure | What it was |
|---|---|
| First estimate | A test run in which the Lots data was incomplete (the index-fund trades were missing). It never appeared on screen |
| Old app, on screen | Correct input, wrong method, one statement missing |
| Corrected | From the Ledger |

Two things separated the old app from the corrected figure:
1. **The same deposit was subtracted twice in part.** The old chart spread a deposit evenly between two statements, so about 40% of it was already inside the starting value, and then the whole deposit was subtracted again. This made the loss look bigger.
2. **The starting value was estimated differently.** The old line lacked the newest statement and used one fixed dollar rate and two securities. The corrected line uses that statement, each day's rate and everything held.

The figure still moves a little from day to day, because "a month ago" moves too.

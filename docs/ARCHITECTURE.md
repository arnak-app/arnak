# How Arnak fits together (one page)

> The picture shows **the older setup**, a page inside Claude. In the copied Google Sheet the page comes from the Sheet's own script, the data comes from the owner's own AI and from what you type, and none of the timers and tasks below run: [where Arnak runs](platform.md), [what works there](extras.md).

```
 iPhone Shortcut ─┐                          ┌─> Arnak app (Claude artifact, app/)
 bank extension ──┤   Claude scheduled  ┌──> │     reads the sheet through the         
 Gmail / Calendar ┘   tasks write rows ─┤    │     Google Sheets connector, every 2 min when stale
                                        │    │
                       Google Sheet ────┘    └─> Telegram alerts (Apps Script, alerts.gs)
                       "Money Tracker"  <──────  Daily net worth snapshot (Apps Script, snapshot.gs)
```

**One source of truth.** Everything lives in one Google Sheet. The app never stores money data of its own; it reads the sheet and draws it. The only things it writes are watchlist rows and its own layout/preferences.

**Who writes what**
| Writer | Writes | Reports health to |
|---|---|---|
| `sms-log.gs` (Apps Script, every 10 min, no AI) | Transactions from the SMS inbox; nightly 'Review queue' tab | Health row `quick_log` |
| Daily money review (scheduled task, nightly) | reads only 'Review queue'; writes Transactions, Income, Upcoming, Subscriptions | Health row `daily_review` |
| Weekly / monthly bank check (scheduled task, on the computer with the bank extension) | Bank, Transactions, a "Bank check" status row | the status row itself (`✓` / `✗` per source) |
| `snapshot.gs` (Apps Script, daily ~23:30) | one row per part of net worth per day in "Net worth history". Its groups follow an older rule than the app ([difference](snapshot-alignment.md)) | Health row `nw_snapshot` |
| The owner's own AI, when they give it a document; or the app's file import, where it is switched on | adds rows to Accounts, Activity, Positions, Securities and Imports; undo writes `cancelled` in Status |
| `statement-import.gs` + `statement-parse.gs` + `pdf-text.gs` (Apps Script, daily ~06:20, no AI) | Ledger, Statements, Statement positions; only when a statement fully agrees with the one before it, and in review mode only after approval | Health row `statements` |
| `market.gs` (Apps Script, daily ~06:40, no AI) | one Market data row per trading day: closes and the official dollar rate | Health row `market` |
| `fund-prices.gs` (Apps Script, inside `marketDaily`, no AI) | one Fund prices row per Tel Aviv trading day, marked ok, rejected or unverified; the app uses only ok | Health row `fund_prices` |
| `alerts.gs` (Apps Script) | nothing in the sheet; sends Telegram messages | — |
| `backup.gs` (Apps Script, nightly ~03:40) | a full copy of the sheet into a private Drive folder (14 daily / 8 weekly / 12 monthly); the Google Form copy each copy brings is moved next to it, marked with that copy's file id, and trashed when that copy expires | Health row `backup` |
| data check (inside `buildReviewQueue`, nightly) | fixes plain formatting only; flags bad rows "Check: …" | Health row `data_check` |

**Inside the app (`app/`)**. The file for each page and part: [map](agent/map.md).
- `core/engine.js`: the data engine. `DS` maps each data id to a sheet range. `core/loaders.js` turns cells into rows, `core/calculations.js` holds the calculations (functions of other ids), and the files in `ui/` draw. `dash.data(id)` returns `{status, data}`; status is `loading`, `ok` or `error`, so a failed tab is never shown as empty data.
- `core/accounts.js`: which part of the worth an Investments row belongs to, which cards show and in what order, which bank lines are card bills. Every screen asks it. The words it matches are in `rules/israel.js`.
- `core/holdings.js`, `core/invest.js`, `core/perf-model.js`: the list of holdings, the investment maths, the figures for a date range. No page, storage, network or Claude in them.
- `core/read.js`: numbers and dates as people write them; what can't be read is unknown, never 0. `core/money.js`, `core/records.js`, `core/book.js`: exchange rates, the tabs of the optional investment book, and its maths (any number of accounts and currencies, average cost or FIFO, debts). `core/returns.js`, `core/funds.js`: its returns and the comparison funds; it walks through the movements that `book.js` settled, and `book.js` stays the only place that decides what counts. No page, storage, network or Claude in them; `core/book-data.js` connects them to the page. [Guide](book.md).
- `core/modules.js`: the list of pages; every menu reads it. `core/settings.js`: the list of settings, with defaults. `core/version.js`: what's new.
- `core/state.js`: saved choices, one document per user. Writes only what changed and listens to the owner's other devices.
- `core/health.js`: judges each data source as fine, late, never reported, interrupted, failed or partial.
- `core/text.js`, `text/`: language, dates, currency sign. `core/extend.js`: `Arnak.card` and `Arnak.page` for the owner's own additions.
- `platform/claude/connector.js`: the only file that talks to Claude. Another host has a file of its own ([platforms](platform.md)).
- `personal/`: everything that is only the owner's (gitignored; `personal.example/` is the template). Loaded last.

**Definitions that must stay the same everywhere** (the app, the snapshot and the tests)
- Total worth = every Investments row's value + the newest Bank row that has a balance. A missing value is never counted as 0: the total is marked partial (`worth.complete=false`, `worth.missing`).
- **Why the book says "partial" more often than it could** (stage 2.3.1). Each choice, and what was rejected:
  - A cancelled trade is a row of its own (`cancel`) that `ArnakRecords.settle` pairs with the original before any maths. Rejected: deleting the original (nothing is ever deleted), and a sale at the same price (it would show a gain and break FIFO).
  - `Symbol` stays the key, with a longer name for a second security. Rejected: ISIN as the key (many files have none, and old rows would need rewriting), and a hidden ID (owners type these tabs by hand).
  - A price from before a split isn't used. Rejected: dividing it by the ratio: the day in a file may be the record day, the payment day or the ex-day, and a price may already be adjusted.
  - An old price counts and marks the total. Rejected: dropping it (the total would jump down), and staying silent.
- With `ARNAK_ME.book`: the Accounts tab is the list of accounts and debts are taken off the total worth. The Ledger is never converted: `ArnakBook.fromLedger` reads it in memory as one more account in shekels.
- Another currency = the rate of the movement's own day, today's for a value, at most 7 days old. Otherwise unknown, and the total is partial.
- Investments: the **Ledger** is the one source for units, cash, cost, deposits and trades. A line is `verified` (from a statement) or `awaiting statement` (typed before it; how the two are matched is in `docs/automations.md`); an estimated return looks like any other figure; that it is an estimate is said on hover (desktop) or in its details (phone, tap the return). Money that left the bank and hasn't reached the broker's records is counted as in transit, so worth doesn't drop.
- Ledger dates: a transfer's Date is the day it left the bank and Settled the day the broker credited it. For rights that expired (`expired`, zero value) Date is the expiry and Settled the day the broker removed them. Tax that is owed but not charged is a `tax_due` line: its amount is in Price and its cash cells stay empty, so it never lowers the cash.
- Return % = time-weighted, periods linked with Modified Dietz. ₪ gain = end − start − net deposits. Two different measures. The owner's own return (XIRR) is a third, shown in the details.
- Comparison with a fund = same starting value, same deposits and withdrawals on the same days. The tax the owner paid is not taken from the fund, which pays only on the profit in withdrawals. Method and assumptions: `stage-c.md`.
- Currency-hedged index fund between statements = statement price × SPY now ÷ SPY on the matching day (a Friday-to-Sunday price goes with Thursday's US close). No dollar rate.
- Spending = card purchases (not Investing, not "Not mine") + money out of the bank that isn't a card bill, an Excellence transfer or pass-through money.

**Bank figures vs Arnak figures:** the monthly bank check reports the bank's raw money in/out (card bills, Excellence transfers and pass-through money included). Arnak's spending and income leave those out, so the two never match exactly, and that's expected.

**Safety nets**
- `tests/`: regression tests on synthetic data (see `tests/README.md`).
- SMS log is crash-safe: permanent message id (Transactions column K), "pending" mark before each write, recovery on the next run.
- Rows flagged "Check…" are listed (clickable) in מצב הנתונים.
- Scheduled task instructions: before any edit, the current text is added to the private Drive file "Arnak — task instructions history".
- Rollback: every artifact version stays in its history; the branch `rollback-pre-session-1` holds the code before Session 1.

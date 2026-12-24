# Stage D: settings, menu, safer saving, TA-125

> **A record of how a part of Arnak was built, from before the copied Google Sheet.** Not a setup guide: start at [the README](../README.md), and see [what works in your copy](extras.md).

> File names below are those of that release. [Where each file is now](../tools/moved-files.json).



**What it adds.** One settings window (the gear on the computer, "הגדרות" in the "עוד" sheet on the phone); a menu the owner can reorder and trim, separately for computer and phone; choices that survive several open devices; hidden amounts on the phone too, with the places that still showed amounts closed; a fifth comparison fund, TA-125, whose price is checked every day before it is used.

| File | Role |
|---|---|
| `app/modules.js` | the list of pages. Sidebar, phone bar, "עוד" sheet, breadcrumb and the assistant's page names all read it |
| `app/settings.js` | the list of settings: where each is kept, its default, what is valid. No screens |
| `app/settings-ui.js`, `app/nav-ui.js`, `app/settings.css` | the settings window and sheet, the menu editors |
| `app/version.js` | version and "מה חדש". One entry per release |
| `app/shim.js` | `ArnakState` (saved choices) rewritten; two optional tabs added: `st_log`, `fund_prices` |
| `app/perf-model.js`, `app/perf.js`, `app/perf.css` | a fund priced in shekels on its own exchange (`local`); the funds on one line |
| `apps-script/fund-prices.gs` | the daily price check. Runs inside `marketDaily` |
| `tests/settings.mjs` | `logic` (saving on several devices, page list, price check) and `screens` |

## Settings
One place on each device: a window with a fixed sidebar on the computer, one full-height sheet on the phone. Nothing opens a second window on top.

| Section | What is in it | Kept as |
|---|---|---|
| כללי | "רק במחשב" / "רק בטלפון": start page, hidden amounts. "בכל המכשירים": הפחתת אנימציות | `start.desk`, `start.phone`, `privacy`, `privacy.phone`, `calm` |
| תפריט ופריסה (phone: סרגל ועמודים) | order and hidden pages (computer), the bar and "עוד" (phone), card layouts | `nav.desk`, `nav.phone`, `nav.on`, `layout.*` |
| השקעות | preferred fund, default range, shekels or percent (computer; the phone shows both) | `inv.*` |
| ↳ הגדרות סימולציה מתקדמות | tax, conversion and commissions of the hypothetical funds | `sim.*` |
| התראות בטלגרם | on/off, which watchlists, how close to the average, stop distance | the sheet: `Alert settings` B2:B5 |
| נתונים ותחזוקה | last updates; ↳ מצב הנתונים ↳ עסקאות לבדיקה; ↳ מה חדש | nothing of its own |

**Moving around.** `PAGES` in `settings-ui.js` is the list of pages; `up` names the parent. Back and close stay in the same corners. Going back restores the scroll and the focus. Resizing a window across 640px keeps the page and changes the frame. On the phone the sheet has the same height on every page, and gets shorter while the keyboard is open (`--kb`, from `visualViewport`).

**Saving.** There is no save button. The line at the bottom says: "השינויים נשמרים אוטומטית", "נשמר", or that it failed, with "ניסיון נוסף". Pages with nothing to choose leave it empty. A number is saved when its field is left, also by closing the settings.
- Account choices: `ArnakState.status()` is `saved`, `saving`, `failed` (kept on this device only) or `local` (no account storage). `onStatus(f)` and `retry()` go with it. A save is tried three times; a new change or a returning connection starts over.
- Alerts: one cell is written per choice, and only after the tab was read. If it can't be read, the page says so and shows no values, so defaults can't overwrite real settings. A failed write keeps the choice on screen until it is saved.

**Resets** appear only when something differs from the default, act at once, and offer "ביטול" until the page is left. Resetting the general section never shows hidden amounts again.

- A missing or broken value falls back to its default, so choices saved by an older version keep working. `privacy`, `ui` and `layout.*` have the same names as before.
- **Assumptions (`sim.*`) reach the fund simulation only.** Order: the owner's value (marked "ידני"), then `compare` in `personal.js`, then what the Ledger shows was usually paid (both marked "אוטומטי", with the source). Each typed value shows the automatic one and goes back to it with one tap. The portfolio's value, gain and returns, the Ledger and the statements never change; a test compares them before and after.
- **Hiding a page hides its button.** The data keeps loading, totals include it, and links to it still open it.
- **Hidden amounts are for people looking at the screen.** They are blurred, not locked: anyone using the device can show them again. Access is protected by the Claude account.
- **The alternative look (`ui: 'sc'`)** has no switch any more. A saved choice still works; resetting the general section clears it.
- To add a setting: one line in `DEFS` (`settings.js`) and one row in `settings-ui.js`. Name it by what it does for the owner, not by how it is built. A new page: one entry in `PAGES`, and in `TOP` if it belongs in the sidebar.

## Saving choices on several devices
Before, every change wrote the whole set of choices, so a second open device could put back old values. Now:
- only the changed keys are written; changes made elsewhere arrive while the app is open;
- a change made offline stays marked on the device and is saved at the next chance (after a day it no longer beats newer choices);
- dismissed alerts from both sides are joined, so an X never comes back;
- the first save checks that the database keeps a name with dots (`layout.bank.v1`) as one name; if not, the document is read again and written whole.

## TA-125
- **Fund:** a tracker of the TA-125 index traded in Tel Aviv (0.25% a year, inside its price; it reinvests dividends). Priced in shekels, so no conversion; buying and selling cost what an Israeli fund costs (`buy`, `sell`). Everything else follows the method in `stage-c.md`.
- **Price source:** Google Finance through the sheet, free. It has the fund and the index. Checked against 532 official closing prices: 525 equal, 3 slightly different (up to 0.7%), 4 wrong by a factor of 10 or 100. It has few Sunday sessions, so the older prices come from the exchange's own published values.
- **Check, before a price is used:** the fund and the index both traded that day, and since the last good price the fund moved like its index, within 1.5%. On those 532 days this refused all 4 wrong prices and no correct one (largest real gap: 1.24%).
- **A refused price** is written to `Fund prices` exactly as it came, with status `rejected` or `unverified` and the reason. It is never corrected and never used: the last good price stays. "מצב הנתונים" shows it until a good price arrives. It also reports a day that is missing, and a week without a new price.
- **Without the tab** nothing breaks: the fund isn't offered and nothing is reported.

## Extending
**A new page (module)**
1. One entry in `LIST` in `modules.js`: `id`, `icon`, `name`, `group` (`main` or `fixed`), `phone` (`tab`, `more` or `off`), `needs` (the data ids it reads), and `optional: true` if it should wait until the owner turns it on.
2. A `<section class="mn-page" id="…">` in `index.html` and, for the phone, a screen in `m3.js`.
3. Calculations go in a file of their own, without page code. Existing users keep their saved order; the new page joins the end of its group.
4. Don't add an entry before the page exists: nothing unfinished may show.

**An account**
- Today: a row in `Investments` (`Account · name`) counts toward total worth, in the part its Type says ([details](compatibility.md)). The Ledger holds one brokerage account.
- Several brokerage accounts are not supported yet. When they are, an account column belongs in Ledger, Statements and Statement positions, with "one account" as the default for existing rows. Until then don't mix two accounts in one Ledger.

**A provider**
- Holdings: a line in `Holdings` with the price source, plus its symbol in the live cells of `Market data`.
- A statement format: its own parser that returns the same events as `statement-parse.gs`; the importer's checks and approval stay the same.
- A Tel Aviv comparison fund: a row in the live cells of `Fund prices` (I:K: symbol, fund on Google, index on Google), an entry in `FUNDS` (`perf-model.js`, `local: true`) and its name and colour in `perf.js`.
- Costs of your broker: in the settings window, or `compare` in `personal.js`. No broker's prices are written in the code.

**The menu:** defaults are in `modules.js` (order of `LIST`, `first` for the phone bar, `MAX`/`MIN` for its size).

## Broker cash in ₪ and $
The Ledger keeps shekel and dollar cash in separate columns, so the balance of each on any day is the sum of its lines up to that day (`IV.cash(ledger, date)`). `Statements` also keeps both balances for every month end. Checked on all imported statements: every shekel balance equal, dollars within a few cents of accumulated rounding on trades. Sum by **Date**, not by Settled. The daily snapshot therefore needs no currency split; days after the newest statement rest on typed lines until that statement is imported.

## Release steps
1. Back up the sheet. Note the live artifact version for rollback.
2. Apps Script: add `fund-prices.gs`, update `market.gs`, run `setupFundPrices()` once.
3. Paste older prices into `Fund prices` A:D (Date, Symbol, Price, Index), leave Status empty, run `checkFundHistory()`, look at the rows it refused. Rows without an index value (Google has almost no Sundays) are used only if you type `ok` in Status yourself; do that only for prices taken from the exchange itself.
4. Publish the changed app files and the new ones (`modules.js`, `settings.js`, `settings-ui.js`, `nav-ui.js`, `version.js`, `settings.css`) in one patch. Never touch the live `personal.js`.
5. Check: every page on both sizes; a choice made on one device shows on the other; saved layouts are still there; the next morning `Health` has a `fund_prices` row.



**Rollback:** republish the previous version's files. Its choices still work: new keys are ignored. Remove the `fundPrices_` line from `market.gs`; the tab can stay.

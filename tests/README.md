# Tests

Regression tests for Arnak's calculations, the data-health view and the net worth snapshot.

```
npm install --prefix tests && npx --prefix tests playwright install chromium        # once (Playwright + d3), or use globally installed ones
node tests/run.mjs             # from the repo root: everything, compared with tests/baseline/
node tests/run.mjs --update    # re-record the baseline — only after you checked the change is right
node tests/visual.mjs [ref]    # screenshots of 7 pages, desktop + phone, current app vs a git ref (default HEAD)
python3 tests/fixtures/make_fixtures.py   # regenerate the synthetic fixtures
```

**What runs**
- 12 fixtures: `base`, `ledger` (investments from the Ledger) plus edge cases (empty sheet, zero balance, missing values, a refund month, a failed sync, broken automations).
- For each: no page errors, nothing written, no NaN/Infinity, every calculation equal to the baseline.
- Independent checks: spending, income, bank balance, total worth, Excellence, pension, subscriptions and the unusual-purchases list are recomputed by `lib/expected.mjs` (separate code) and compared with the app.
- Health: "ran, nothing new" counts as fine; started-but-never-finished, failed, never reported and partial are flagged.
- Optional extras (`extras.mjs`): Apple Pay purchases from a Google Form and the Telegram connection on a stand-in for Google and Telegram, with invented purchases and stocks.
- SMS log (`apps-script/sms-log.gs`): both SMS wordings, both Apple Pay formats, dollars, duplicate pairing (never drops an ambiguous one), skips, review queue.
- Phone: subscriptions, insurance and pension pages list their rows.
- SMS log end to end on a fake Google Sheets (`lib/gasfake.mjs`): stopped after every possible write then rerun, rerun after success, lock held by another run, double delivery, identical real purchases.
- Data check: only formatting is fixed; bad amounts/dates/categories and repeated Refs are flagged.
- Backups: retention over a simulated year, files not made by the script are never trashed, one copy per day. Restore check: stored values and formula text compared cell by cell. Form copies: only a copy whose own backup (by file id) is gone is trashed; never the original form, never a spreadsheet, never anything if no live backup is listed; a simulated year keeps exactly one form per live backup.
- Statements and investments (`statements.mjs`, fake PDFs from `lib/fakepdf.mjs`): reading, reconciling, review mode, quarantine, half-year statements, reruns, stopping midway; matching typed lines to statement lines (one to one, dates around month ends, parts, rounded prices, unclear cases); expired rights; tax owed; returns against hand-worked examples; transfer matching with unrelated fees; money in transit; fund prices; benchmark rules.
- Review fixes (`fixes.mjs`): one test per problem found in the Stage B review. `node tests/fixes.mjs logic` takes seconds, `screens` opens the real pages.
- Guides (`docs.mjs`): every file, link, command and calculation named in `AGENTS.md` and `docs/agent/` exists, and the first page stays short.
- Demonstration household (`demo.mjs`, data in `demo/`): balances, card payments, holdings and cash are worked out again from the raw rows; the app, without Claude or Google, must show the same figures in English and dollars on every page.
- Simulated upgrades (`upgrade-sim.mjs`): two made-up installations, one heavily customized and one of 2026.12.5 with its files in the old places, staged with `tools/upgrade-stage.mjs` and compared in a browser before and after. It can run beside the others.
- The rest of an upgrade (`upgrade-full.mjs`): an edit in every file is kept or listed, the owner's sentences reach the assistant, the same Sheet ranges and writes, the same scripts and bank tools, an installation changed by hand, new parts one at a time, and going back. Give it folders of older releases to upgrade them too: `node tests/upgrade-full.mjs ../old/app`. It can run beside the others.
- Long names (`names.mjs`): account, fund and institution names can be read in full, English and Hebrew, four widths. `--all` prints every name.
- Motion is measured at fixed points of each animation (`lib/motion.mjs`), not by the clock, so a slow computer can't fail a correct app. `SLOW=8 ONLY=motion node tests/accuracy.mjs` repeats it on a page slowed eight times.
- Notifications (`alerts.mjs`, data from `lib/alertfix.mjs`): none, one, several, many and long alerts; read, hidden and resolved kept apart; saved across reloads; closing, focus and keyboard; six window sizes, four phones; hidden amounts and less motion. It can run beside the others.
- Accuracy (`accuracy.mjs`, data from `lib/accuracyfix.mjs`): the fixes of 2026.12.4 against months worked out by hand: same days of a running month, first and last day, months without recorded income, a missing balance, cards apart from the bank, a hidden payment that becomes late, windows and Escape, hover. Give it another app folder to see the old behaviour fail. It can run beside the others.
- Owners of every size (`scale.mjs`, data from `lib/profiles.mjs`): the rules for accounts, cards and card bills; four invented households on desktop and phone, each figure compared with totals added up while the data was made; 1, 2, 4, 8 and 15 cards; real swipes; card orders that are partial, empty, stale or typed as numbers; 1024 and 768 px. `logic` takes a second, `screens` about a minute. `time` measures 10,000 to 100,000 purchases (`lib/bench.mjs`) and is not part of `run.mjs`: run it alone. It times what is on the screen, compares it with a separate recount of the raw rows, and exits with 1 when a figure is late or wrong. `screens` checks that it does report both. It can run beside the others.
- To run everything faster, run these at the same time: `run.mjs --core`, `statements.mjs`, `holdings.mjs`, `fixes.mjs logic`, `performance.mjs logic`, `settings.mjs logic`. Then `settings.mjs screens`, `fixes.mjs screens`, and after it `performance.mjs screens`: with two browser parts at once, a calculation can be read before it is ready.
- Holdings (`holdings.mjs`, fixtures `multi`, `mixed`, `wide`, `sold`): unfamiliar tickers, partial sales, sold and reopened positions, euros and pounds, a missing rate or price, a ticker named like the app's own rows, 14 holdings; every details page opened on desktop and phone; saved card layouts; `holdings.gs` only adds and a second run adds nothing.
- Performance (`performance.mjs`, data from `lib/perffixture.mjs`): the fund comparison, its tax and cost settings, the calculations running with no page or Claude, contribution and both returns against hand-worked examples; then the real pages (portfolio ahead, behind and at a loss; seven desktop widths; two phone sizes with a real finger drag), including no sideways scrolling on any page. `screens desk` or `screens phone` runs one half.
- Settings (`settings.mjs`): `logic` runs the app's own saving code as several devices on one fake database (overwriting, offline, first visit, old saved choices), the page list, and the fund price check on a fake sheet (wrong by 10 or 100, no index, holiday, rerun, a refusal that stays reported). `screens` has parts that can be named with commas: `nav` (one window, back, resizing), `sheet` (the phone at three sizes, the keyboard), `bar` (nothing covers the tab bar, seven sizes), `issues` (a flagged purchase), `alerts` (one cell per choice, failed saves, unreadable settings), `save` (the line about saving, resets and undo), `desk`, `phone`, `set`, `priv` (no amount readable while hidden), `ta` (TA-125 worked out again from raw prices), `sync`, `row`.
- Snapshot (`apps-script/snapshot.gs` with a fake SpreadsheetApp): Israel date, total equals the app's worth, missing values stay empty (never 0), same-day rerun adds nothing, history is kept.

**Rules**
- **Synthetic data only.** Never put real transactions, balances, screenshots or outputs in `tests/`. Real-data checks are done privately and never committed.
- Network is blocked and the clock is frozen at 2026-12-21 10:00 Israel time, so results are reproducible.
- The fake runtime (`lib/runtime.js`) has no network code and no credentials: a test cannot read or change the real sheet.
- Output goes to `tests/.out/` (gitignored).


## Installation inventory

Run `node tests/upgrade-check.mjs` and `node tests/scale.mjs logic` from the repository root. The second also covers `tools/profile-check.mjs`. For the first: No packages required. Temporary fictional files exercise new, unchanged, customized and unknown-base inventories and invalid inputs. This does not exercise the Claude runtime, Google services or real data. See [owner acceptance checks](../docs/owners.md#new-owner-walkthrough).

## Languages and pictures

- `node tests/language.mjs texts|app|screens`: both dictionaries match, no text is written inside the code, Hebrew and English show the same figures, and no Hebrew is left in English besides the owner's data. The three parts can run together.
- `node tests/excel.mjs`: Excel files as statements, without a browser: dates, numbers, formulas, several sheets, damaged and locked files, and the same movements as from CSV.
- `node tests/import.mjs`: reading files, without a browser: separators, encodings, dates, decimals, currencies, fees, overlaps, corrections, broken lines. The demo's exports must give the original records.
- `node tests/importapp.mjs [--look]`: the import screens and the Sheet, computer and phone, both languages: writing, an answer that got lost, a stop halfway, continue, another device, undo, drag and drop, keyboard, two accounts at one broker. `--look` leaves pictures in `tests/.out/import-*.png`.
- `node tests/cash.mjs`: bank and card files, read and planned: in or out, spending, refunds, bills, own transfers, doubles, balances, an invented household in six file shapes, whole and overlapping
- `node tests/cashapp.mjs [--look]`: the same in the app, computer and phone, both languages: each purchase counted once on every page, net worth, the questions, foreign currency, undo, 10,000 lines. `--look` leaves pictures in `tests/.out/cash-*.png`
- `node tests/private.mjs [LIST]`: no name of a real owner, address of a real file or key in the repository. The names come from a list outside it.
- `node tests/book.mjs`, `book-ledger.mjs`, `bookapp.mjs`: the investment book. The expected results are not made by the app: `tests/expected/riley.py` works them out in Python from the demo's CSV files, the small cases are typed by hand, and the Ledger is compared with the older shekel engine. Never copy a result of the app into them.
- `node tests/returns.mjs`: returns, the part of the exchange rate, comparison funds. `tests/expected/returns.py` works them out in Python in another way (units of a fund, price moves of each holding) for three base currencies; small cases are typed by hand.
- `node tests/money-safety.mjs`: cancelled trades, brackets, tickers, splits, old prices, lots, cash in lieu. The arithmetic stands beside each figure; 300 accounts with corrections come from `tests/expected/corrections.py`.
- `node tests/speed.mjs`: how long the investment book takes with 1,000 to 30,000 movements, each total checked. `scale.mjs time` does the same for purchases. Run them alone.
- `sh tests/guard.sh`: every Hebrew screen against the starting version (tag `base`). The only expected difference is the language selector in Settings.
- `node tests/lib/sheets.mjs <folder>`: one picture per page, English beside Hebrew, computer above phone. Look at them after any layout change.

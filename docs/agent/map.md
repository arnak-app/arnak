# Which file

Load order is the order in `app/index.html`. Files share global names, so keep that order.

| Page (id) | Computer | Its numbers (`core/calculations.js`, or as noted) |
|---|---|---|
| Summary (`summary`) | `ui/pages/summary.js`, `summary-money.js` | `worth`, `cash`, `spend_now`, `income_now`, `recent`, `due` |
| Bank and cards (`bank`) | `ui/pages/bank.js`, `purchases.js`, `summary-money.js` | `bank_head`, `bank_now`, `bank_moves`, `buy_months` |
| Investments (`stocks`) | `ui/pages/investments.js`, `performance.js`, `watchlist.js` | `portfolio`, `holdings`, `pf_line`; `core/holdings.js`, `invest.js`, `perf-model.js` |
| One holding (window) | `ui/pages/holding.js` | `portfolio` |
| This year (`year`) | `ui/pages/year.js` | `year_summary`, `year_cats`, `top_merchants` |
| Map (`globe`) | `ui/pages/globe.js` | inside the file |
| Subscriptions, insurance, pension (`subs`, `ins`, `pension`) | `ui/pages/subscriptions.js`, `insurance.js`, `pension.js` | `subs_summary`, `ins_summary`, `pension_rows`, `pension_sum` |

**All phone screens:** `ui/phone.js`, `styles/phone.css`.

| Part | File |
|---|---|
| Reads the Sheet, runs calculations and drawings | `core/engine.js` (tab ranges at the top), `core/loaders.js` |
| Numbers and dates as written in cells | `core/read.js` |
| Investments page for owners with the investment book: accounts, returns, comparison, price history | `ui/pages/portfolio.js` (computer and phone), `styles/portfolio.css`, `core/price-check.js`, `import/history.js` (the one press), `ui/settings/history.js` (price history, funds) |
| Investment book, currencies, debts ([guide](../book.md)) | `core/money.js` (rates), `core/records.js` (tabs to rows), `core/book.js` (maths), `core/returns.js`, `core/funds.js` (returns, comparison funds), `core/book-data.js` (the page) |
| Import of files ([guide](import.md)) | `import/*.js`, `ui/settings/import.js`, words in `rules/import-words.js` |
| Imported bank and card rows in the spending, income and bank lists | `core/cash.js` |
| Paid card bills whose purchases are missing | `core/bills.js` |
| Account kinds, cards, card bills | `core/accounts.js`, words in `rules/israel.js` |
| The owner's own logos | `core/pictures.js`, from `personal/pictures.js`; drawn in `ui/helpers.js` |
| List of pages, menu | `core/modules.js`, `ui/navigation.js`, `ui/settings/menu-editor.js` |
| Settings: list, screens | `core/settings.js`, `ui/settings/settings.js` |
| First setup ("the wallet") | `setup/setup.js`, `setup/look.js`, words in `text/setup.js`, saved ideas in `text/ideas.js`; later name and country: `setup/me.js` |
| Settings → Profile (name, country, currency), Menu and layout → What you track and the Settings entry in the menu | `ui/settings/profile.js`, for every owner |
| First dashboard of a new owner | `core/first.js` (what is tracked, what is there), `ui/first-steps.js`, `styles/first-steps.css`; sample data: `setup/sample.js` |
| Mark in the menu | `ui/logo.js`; an owner's own letter or picture there stays |
| Saved choices | `core/state.js` |
| Words, dates, money | `core/text.js`, `text/he.js`, `text/en.js` |
| Moving and resizing cards | `ui/cards-pages.js`, `ui/cards-investments.js` |
| Notifications, data health | `ui/alerts.js` (what counts: `alerts` calculation), `core/health.js` |
| Assistant | `assistant/ask.js`; what it is told: `assistant/instructions.js` |
| Where it runs | the owner's Google Sheet: `apps-script/app/`; a page inside Claude: `platform/claude/connector.js` ([platform](../platform.md)) |
| Colors and base styles | `styles/base.css`; one file per area beside it |

**Older paths:** [tools/moved-files.json](../../tools/moved-files.json) lists where each file of 2026.12.5 went.

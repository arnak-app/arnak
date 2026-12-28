# Data and figures

Sheet tab → `core/engine.js` (`DS`: id and range) → `core/loaders.js` (cells to rows) → `core/calculations.js` (`dash.calc`) → drawing.

- A calculation: `dash.calc('id', { inputs: ['transactions'], title, description, fn: (transactions) => rows })`. Inputs arrive only when all are `ok`. `pure: true` only if the answer depends on nothing but the inputs (no date, no picked month); `pure: 'day'` if also on what day it is.
- What columns each tab has: [setup](../setup.md#1-create-the-google-sheet). Positions matter, not only names.
- The app writes only what the owner does in it: imported files, balances they type, watchlist rows, alert settings, and a purchase they approve in the assistant.

**Meanings that must be the same on every screen**
- Total worth = all Investments values + the newest bank balance (with the [investment book](../book.md): the accounts of the Accounts tab, less debts). Something without a value makes it partial (`worth.missing`), never 0.
- Spending = purchases (without Investing and "Not mine") + money that left the bank and isn't a card bill, a transfer to investments or pass-through money. Decided once, at the top of `calculations.js`.
- Imported bank and card rows live in `Activity` and join the lists of purchases, income and bank lines in `core/cash.js`, before anything is counted. They have `book: true` and no row in those tabs: never edit or delete them there. Those without an exchange rate stay out; `mnLost(kind, test)` counts them, together with paid card bills whose purchases were never added (`core/bills.js`). A new total of spending or income needs that mark (`MN.lost`), and is "—", not 0, when all of it is left out (`mnTotal`).
- Income is ₪0 only for a month somebody recorded: `mnIncome(income, bank)(month)`. Before the first record, and after the last, it is unknown. What was left is then shown as a loss of the whole spending, marked "No income recorded" (`mnLeft`, `MN.leftOf`, `MN.netOf`); a month without any record stays empty. From the middle of a month: partial, with the day. Below the 12 months `MN.flowNote` writes both reasons.
- Which part of the worth a row belongs to, and which bank lines are card bills: only `core/accounts.js`. The owner's exceptions: `accounts`, `cardBills`, `passThrough` in `personal/settings.js`.
- `rules/israel.js` holds words that banks write. They are matched, not shown: never translate them.
- A purchase whose Flag starts with OK was confirmed by the owner. Leave it.
- Category names are stored in English in the Sheet and shown through `ArnakText.cats`. Show them translated, store them as they are.

**Fixed amounts to know about:** "unusual" and double charges start at a round amount for the Sheet's currency (`limits` in `core/accounts.js`); the owner's `limits` setting comes first.

After any change to a figure run `node tests/run.mjs`. A difference from the recorded results is a finding: explain it before `--update`.

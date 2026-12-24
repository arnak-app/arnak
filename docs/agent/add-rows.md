# Add statement lines to their Sheet yourself

"Add this data to my Arnak": you can edit their Google Sheet, and you have read and checked the lines as in [a PDF, a scan or another document](import-pdf.md). Arnak then shows them like its own import, and can undo them.

## Only when all of this is true
- It is a **bank account or a credit card**. A broker, pension or fund: [add-investments](add-investments.md).
- It is their own Arnak Sheet, with the tabs `Accounts`, `Activity` and `Imports`. Not sure which Sheet? Ask.
- Its account is in `Accounts` with Group `bank`, Detail `movements`, Status `Open`. Or it is a new account, and the tabs `Investments`, `Bank` and `Debts` hold no rows, and no typed balance (Detail `value`) could be the same account.

Otherwise make the file: **Import** asks what has to be asked.

## 1. Look before you write
Read the three tabs with their headings, and `Transactions`, `Income` and `Bank`.
- **Already there?** The same account, or one of the older tabs, has the same amount up to three days apart: ask. Rows with Status `cancelled` don't count. Two equal lines in the statement are two purchases, unless the Sheet has them.
- Find each column by its heading in row 1. A heading is missing: make the file.

## 2. Add now, or ask first?
Their "add this" is the yes for the lines that are clear. **Add them without asking** when the statement confirms them: the check in step 3 of [import-pdf](import-pdf.md) comes out exactly.

**Show every line and wait for a yes** when it doesn't come out, when no total or balance is printed to check with, or when they ask to see them first.

A line that is unclear, or perhaps already there, is never added on your own: leave it out, name it and ask. If only that line explains the difference, add the rest, but don't work its amount out. After the answer: a new code, and if this line is now the last one, the closing balance stands on it too.

## 3. Write, in this order, only below the last row
Never change or delete an older row. Dates as `2026-11-30`. Put `'` before text, so that it stays text.

**`Imports`, one row:** Import = a new code such as `ai-20261130-1` · Date = today · File = the document's name · Kind = `cash` · Account = the Account ID · Rows = how many you add · From, To = first and last day · Left out = how many lines you left out.

**`Accounts`, only for a new one:** Account ID = `everyday-card` (new) · Name (a card: with its last 4 digits) · Institution · Type = `Bank account` or `Credit card` · Group = `bank` · Currency = `USD` · Detail = `movements` · Status = `Open` · Note = the import code.

**`Activity`, one row for each line, oldest first:**

| Column | What |
|---|---|
| Date, Account, Currency | the day, the Account ID, the account's currency |
| Type | `spending`; `income`; `own_transfer` for money between their own accounts and for paying a card's bill |
| Amount | out with a minus, in without. A refund is `spending` without a minus |
| Import | the same code |
| Fingerprint | the code and the number of the line: `ai-20261130-1-1`, `ai-20261130-1-2`. Written twice by accident, it counts once |
| Note | the text of the line |
| Category | spending only: `Food & Drinks`, `Transport`, `Travel`, `Health`, `Bills`, `Going out`, `Studies`, `Subscriptions`, `Shopping`, `Hobbies` or `Other` |
| Balance | on the last row: the closing balance printed on the statement. For a card, what is owed, with a minus. Not printed: empty, never worked out |

Leave the other columns empty. Not clear whose a transfer is? Ask.

## 4. Check
Read the new rows back: number, sum, dates. Failed halfway? See what arrived and add only what is missing.

**Tell them:** how many lines you added, to which account, money in and out beside the statement's own total, what you left out and why, and your questions. They refresh Arnak to see it. Wrong? **Import → Import history**, this one, **Undo this import**. Another currency counts only with a rate in `Rates`.

# Add statement lines to their Sheet yourself

"Add this data to my Arnak": you can [edit their Google Sheet](connect-sheet.md), and you have [read and checked](import-pdf.md) the lines. Arnak can undo what you add.

## Only when all of this is true
- It is a **bank account or a credit card**. A broker, pension or fund: [add-investments](add-investments.md).
- It is their own Arnak Sheet, with the tabs `Accounts`, `Activity` and `Imports`. Not sure which Sheet? Ask.
- Its account is in `Accounts` with Group `bank`, Detail `movements`, Status `Open`. Or it is a new account. Status is `Undone`, or `Closed` with only `cancelled` rows: write `Open` there.

**A new account, and there are older ones?** First follow [the rule](import-pdf.md#a-new-account-beside-older-ones).

## 1. Look before you write
Read the three tabs, and `Transactions`, `Income` and `Bank`.
- **Already there?** The same account, or one of the older tabs, has the same amount up to three days apart: ask. Rows with Status `cancelled` don't count. Two equal lines are two purchases, unless the Sheet has them.
- Find each column by its heading in row 1. A heading is missing: after a yes, add it in the first free cell. A tab is missing: [upgrade](upgrade.md) first.

## 2. Add now, or ask first?
Their "add this" is the yes for clear lines. **Add them without asking** when the statement confirms them: the check in [step 2](import-pdf.md) comes out exactly.

**Show every line and wait for a yes** when it doesn't come out, when no total or balance is printed, or when they ask to.

An unclear line, or one perhaps already there: leave it out, name it and ask. If only that line explains the difference, add the rest, but don't work its amount out. After the answer: a new code, and if this line is now the last one, the closing balance stands on it too.

## 3. Write, in this order, only below the last row
Never change or delete an older row. Dates as `2026-11-30`. Put `'` before text, so that it stays text.

**`Imports`, one row:** Import = a new code such as `ai-20261130-1` · Date = today · File = its name · Kind = `cash` · Account = the Account ID · Rows = how many you add · From, To = its printed period · Left out = how many lines.

**`Accounts`, only for a new one:** Account ID = `everyday-card` (new) · Name (a card: with its last 4 digits) · Institution · Type = `Bank account`, `Savings account` or `Credit card` · Group = `bank` · Currency = `USD` · Detail = `movements` · Status = `Open` · Note = the import code.

**`Activity`, one row for each line, oldest first:**

| Column | What |
|---|---|
| Date, Account, Currency | the day, the Account ID, the account's currency |
| Type | `spending`; `income`; `own_transfer` between their own accounts and for a card's bill |
| Amount | out with a minus, in without. A refund is `spending` without a minus |
| Import | the same code |
| Fingerprint | the code and the number of the line: `ai-20261130-1-1`. Written twice, it counts once |
| Note | the text of the line |
| Category | `Card bill` for paying a card's bill. For spending: `Food & Drinks`, `Transport`, `Travel`, `Health`, `Bills`, `Going out`, `Studies`, `Subscriptions`, `Shopping`, `Hobbies` or `Other` |
| Balance | on the last row: the closing balance printed on the statement. For a card, what is owed, with a minus. Not printed: empty |

Leave other columns empty. Whose transfer is unclear? Ask.

**A card's bill, and the card isn't in Arnak?** The month stays partial: ask for the card's statement. Never add the bill as spending.

## 4. Check
Read them back: number, sum, dates. Failed halfway? Add the rest.

**Tell them:** how many lines you added, to which account, money in and out beside the statement's own total, what you left out and why, your questions. Wrong? **Add your data → Added data**, this one, **Undo this import**. Not Arnak's currency? It shows "—" until they press **Settings → Data & upkeep → Exchange rates → Get exchange rates → Save**. Never convert.

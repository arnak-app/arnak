# Add an investment statement to their Sheet yourself

For a broker, pension or fund statement, when you can [edit their Sheet](connect-sheet.md). First [read it](import-pdf.md). [Add-rows](add-rows.md) holds here too: look first, ask about what is unclear or perhaps already there, only below the last row, read it back, tell them, **Undo**.

## Which way
| Their account | Do |
|---|---|
| Not in `Accounts`, or Detail `positions`; the statement lists the holdings | **A. The holdings** |
| Detail `movements`, `Open` | **B. The movements** |
| New, and you have every statement since it was opened | **B**, with Detail `movements` |

**Don't add, and say why:** Detail is anything else, or the tab `Ledger` already follows this account (it would count twice) · a short position, an option, a merger or a spin-off: Arnak has no type for it.

**A new account, and there are older ones?** First follow [the rule](import-pdf.md#a-new-account-beside-older-ones).

**Prices in pence or agorot:** write pounds or shekels, a hundredth, with Currency `GBP` or `ILS`. Check that quantity × price then fits the amount.

**A** shows value and gain, not dividends or returns. Say so. Those need B.

## A. The holdings
Check: all values + cash = the account value printed on the statement. Exactly, in one currency. Otherwise show every line and wait for a yes.

`Positions`, one row for each holding, **all of them**, also the unchanged ones: only the newest date of an account counts.
- Account = the Account ID · Date = the statement's last day · Symbol · Quantity · Price · Currency · Cost = what was paid for all units, empty when not printed · Value · Import = the code.
- **Cash** is a row too: Symbol, Quantity, Price and Cost empty, Value = the amount.
- The same account and date is there already: don't add. Ask.

## B. The movements
Check, for every holding and for the cash: what `Activity` gives before + the new rows = what the statement prints at the end. Units and money, exactly. Not printed, or it differs? Don't add: movements are probably missing before it. Show the difference and ask.

`Activity`, oldest first:
- Date · Account · Symbol · Quantity in units, without a minus · Price · Currency · Fee · Tax · Import = the code · Fingerprint = the code and the line number · Note
- Type: `buy` `sell` `dividend` `reinvest` `interest` `fee` `tax` `deposit` `withdrawal` `contribution` `employer_match`. Others (split, exchange of currency, transfer of shares, cancelled trade): first read [their rules](../book.md#the-tabs), then show the lines and wait for a yes.
- **Amount = what the cash changed**, after fee and tax: a purchase of 100 with a fee of 1 is `-101`, a sale of 100 is `99`, a dividend is what arrived. `fee` and `tax` as types: with a minus.
- A dividend that bought new units is two rows: `dividend` with a plus, `reinvest` with a minus.

Then add the statement's holdings as in **A**, without the cash row, under a second code of their own. That gives Arnak their prices.

## Both
- **Symbol:** the one in `Securities` for this security. The same letters with another currency, exchange or ISIN is another company: it gets a longer name, such as `BP@LSE`. Never look up a symbol: use the printed one, or the ISIN.
- **`Securities`**, a row for each new symbol: Symbol, Name, Currency, and ISIN if printed and the column exists.
- **`Imports`:** as in add-rows, with Kind `positions` (A) or `activity` (B). Rows counts only the rows in `Positions` or `Activity`. One code for each account.
- **An account that says `Undone`:** write `Open` in its Status.
- **`Accounts`, new only:** Account ID · Name · Institution · Type, such as `Brokerage account` · Group = `investments` or `retirement` · Currency · Detail = `positions` (A) or `movements` (B) · Status = `Open` · Cost method = `average` · Note = the code.

Order: `Imports`, `Accounts`, `Securities`, then the rows.

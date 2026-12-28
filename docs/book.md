# The investment book: accounts in several currencies, and debts

Optional. Without `book: true` in `app/personal/settings.js` none of these tabs is read and every figure stays what it was. An upgrade never switches it on.

**What it adds:** any number of accounts, each in its own currency; holdings, cash, cost, gains, dividends, fees and tax from the movements; loans, mortgages and card balances taken off the net worth.

**On the screen:** [the Investments page](#the-investments-page), with accounts, holdings, returns, base currency and comparison with funds.

## The tabs

The first row holds the headings below. Columns may be in any order; other columns are ignored. Leave out a tab you don't need. Dates: `2026-12-31` is always safe.

| Tab | Headings |
|---|---|
| `Accounts` | Account ID · Name · Institution · Type · Group · Currency · Tax · Detail · Status · Cost method · Value · As of · Note |
| `Activity` | Date · Account · Type · Symbol · Quantity · Price · Amount · Currency · Fee · Tax · Link · Import · Fingerprint · Status · Note. Optional, for bank and card files: Category · Balance |
| `Positions` | Account · Date · Symbol · Quantity · Price · Currency · Cost · Value · Import · Status |
| `Securities` | Symbol · Name · Type · Currency · Google symbol · Price now · Price date · Typed price · Typed date. Optional: Ticker · Exchange · ISIN · Former symbols · Also in |
| `Rates` | Date · `USD/ILS` · `EUR/USD` … (1 of the first in the second). Filled by **Settings → Data & upkeep → Exchange rates → Get exchange rates → Save**, also without investments. Without a rate an amount shows "—" and the total is partial |
| `Prices` | Date, then one column for each symbol, in the security's own currency: pounds, shekels, rand. A column in hundredths says so in its heading: `TEVA (ILA)`, `VOD (GBX)`. More Date columns may follow, each with its own symbols |
| `Debts` | ID · Name · Type · Currency · Balance · As of · Cards · Payment words · Status · Note |
| `Imports` | Import · Date · File · Kind · Account · Rows · From · To · Left out · Lines · Signature |

**Accounts**
- `Account ID` never changes; the name may. Other tabs point to the ID.
- `Group`: `investments`, `retirement` or `bank`.
- `Detail`: `movements` (from Activity), `positions` (from Positions: values and gains, but no history, returns or dividends), `value` (the amount typed in Value, with its date), `investments` (follows the row of the Investments tab with the same name), `ledger` (the account the Ledger tab follows), `bank` (the account of the Bank tab).
- `Cost method`: `average` or `fifo`.
- **One account under both:** an open account with movements, positions or a typed value takes the place of the `investments` line with its name, once every holding has a price and its file is in completely. Until then the balance of the Investments tab counts, with its date, and the total is partial. Never both, never half. Close it (or undo the import) and the old balance counts again.
- **When this tab has an open account it is the list of accounts.** A row of Investments whose account isn't named here is reported as missing, and not counted a second time. The first import therefore adds a line with `investments` for every account that tab already has, so nothing drops out of the total. Holdings of the Ledger stay as they are.

**Activity**
- Types: `buy` `sell` `dividend` `reinvest` `interest` `fee` `tax` `deposit` `contribution` `employer_match` `withdrawal` `transfer_in` `transfer_out` `fx` `split` `cash_in_lieu` `cancel` `correction`, and for a bank or card `spending` `income` `own_transfer`.
- `spending` below zero is a purchase, above zero a refund. `own_transfer`: money between your own accounts, and the payment of a card's bill. It is neither spending nor income.
- `Balance`: what the bank wrote beside the movement; a card's debt is negative. The newest one, with the movements after it, is the account's balance. **Without any, the balance isn't known** and the total is partial: movements alone don't say what was there before.
- `cancel`: a trade that was taken back, all of it or part. Quantity and Amount are the opposite of the original's. It is matched to the original by account, security, currency and price; without a certain match nothing is taken off, and the total is partial. A purchase with a negative quantity is not read: write `cancel`.
- `cash_in_lieu`: money for a fraction of a share. Quantity is the fraction, if the shares still contain it.
- `reinvest` in one line without a dividend near it: the dividend is counted too, so the cash isn't short.
- A worthless security: a `sell` with Amount 0.
- `Amount` is the change in the account's cash, after fee and tax. The direction follows the type, whatever sign the file has. For `fx`, `fee`, `tax`, `dividend`, `interest` and `correction` the sign counts.
- `fx` is two rows, one per currency. `split`: Quantity is the shares added (2-for-1 on 30 shares: 30).
- `transfer_in` of shares: Price is what one share originally cost. Without it the cost stays unknown.
- **Between your own accounts:** two rows, out and in, with the same `Link`. Cost goes along, and it isn't a deposit.
- `Status` = `cancelled` takes a row out without deleting it. `Fingerprint`: the same one twice in an account counts once.

**Securities**
- `Symbol` is the security's lasting name in every tab, usually its ticker. A ticker means different companies on different markets, so a second one gets a longer name: `BP@LSE`, or `BP@GBP` when the market isn't known. Its real ticker goes in `Ticker`.
- An import tells them apart by ISIN, then exchange, then currency. If that doesn't settle it, it asks once.
- `Former symbols`: earlier tickers of the same security (`FB` for `META`), with commas. The history goes on under the new one.
- `Also in`: other currencies the same security trades in. Without it, one symbol priced in two currencies has no value where the currency doesn't fit, and the total is partial.

**Debts**
- `Balance` is what is owed, as a positive amount. A card may have a credit, written negative.
- A card with its last digits in `Cards` is brought up to date by itself: purchases since the balance date are added, and bank lines that contain `Payment words` are taken off. Those lines aren't spending, because the purchases already are.
- A loan or mortgage stays at the balance you typed. After a later payment the total is marked partial until you update it: how much of the payment was interest isn't known.

## Importing files

With the book on, **Add your data** appears in the toolbar, in Settings, and on the Bank, Investments and Pension pages. It says how the owner's own AI [adds their documents](agent/import-pdf.md). **Added data**, at its bottom, lists what came in, with undo.

**Reading files in the app itself is off.** `fileImport: true` in `personal/settings.js` turns that page into Import. The rest of this section is about it; the notes on tabs, undo, prices and bank rows hold for what an AI adds as well. It takes a CSV file (chosen, dropped or pasted) with movements or holdings from a broker, or the movements of a bank account or card, when the file has headings. It shows what is new, what the Sheet has already and what can't be read, and asks what it can't be sure of. "After this import" shows the cash and shares the account will hold, to compare with the broker, and the net worth and every account before and after. Then it adds rows. No AI takes part and the file isn't sent anywhere except as rows to the owner's own Sheet.

- **Tabs needed:** `Accounts`, `Activity`, `Positions` and `Imports`, with the headings above, also when empty. The app never creates a tab. `Securities` is filled when it exists. In a Claude artifact the page needs the Sheets tool `append_values` as well.
- The `Date` columns must be in date format, headings too: Google gives new rows the look of the row above. If dates come back as numbers the app stops, says so, and sends nothing twice.
- No empty rows inside these tabs: Google adds new rows after the first block. The app stops and names the row.
- **Accounts you already have** in the Investments tab are offered by name, and none is chosen for you. A new account can't take a name that exists. The Ledger's account is refused: the Ledger tab counts it. An account listed under another name is asked about once.
- **The same file again** adds nothing. Statements that overlap add only what is new. A row that may be the same as one typed by hand is asked about.
- **Stopped halfway:** Continue, or import the same file again. Only what is missing is added.
- **Undo** writes `cancelled` in Status. Nothing is deleted. An account that only this import had gets the status `Undone`: it is closed until rows arrive for it again, such as the corrected statement. To close one for good, write `Closed`. The same file can be imported again afterwards.
- A line that was left out stays in Notifications until its file is imported completely or undone.
- **New securities have no price**, and their value is missing until you choose a source: Settings → Investments → Prices. The last price in the files is shown there, and never used by itself.
  - **Google Finance:** Look up shows the name, price, currency and day before you use it. Another currency is refused; pence and agorot are converted. Google names no currency for mutual funds: only its markets `MUTF` (US), `MUTF_CA` and `MUTF_IN` are accepted. Looking up writes a question in the security's own empty `Price now` cell and takes it out again.
  - **Your own price**, with its day. An older one is used and marked old. After 35 days (one monthly statement to the next) it still counts, but the total is marked partial and names it.
  - A price that your Sheet already works out in its own way is left alone.
- **Bank and card files:**
  - Choose the account, or a new one: bank account or credit card. Files with one amount, with money in and out apart, or with a word for the direction are read, in English, Hebrew, German, French, Spanish and Dutch. When in or out isn't certain it asks, with a line of the file as the example.
  - Purchases, refunds, income and fees then count everywhere the Transactions, Income and Bank tabs count. A card's bill never counts beside its purchases. A transfer to or from a name asks once whether it is spending, income or your own money; the answer is remembered without the name.
  - If the bank's bill payment is imported but the card isn't, those purchases are missing from your spending, and the review says so.
  - A line that is already in Transactions, Income or Bank is held and shown with its row. Leave it out, or it counts twice.
  - Income: a month the bank files reach, with nothing coming in, shows 0. A month without a file shows "No income data", and a file that begins or ends in the middle of a month says from or until which day.
  - A file without balances: type the balance, or what is owed, on its last day.
  - A foreign purchase counts at its day's rate. Without one it is left out, and every spending or income total it belongs to is marked partial, with how many are missing. A comparison with such a month isn't shown. Add the rate and the mark goes away.
  - The balance is compared with the movements. A gap (a missing file, a line left out) appears in Notifications.
  - Change an imported row through its import: undo it, or edit `Activity`. The assistant doesn't edit it.
  - A card or bank that already updates itself in Transactions or Bank should stay that way. Use files for the others.
- Excel: `.xlsx`. A file with several sheets asks which one; hidden sheets aren't offered. Old `.xls` files must be saved as `.xlsx` first.
- **Not yet:** PDF files. The owner's own AI adds one: [how](agent/import-pdf.md). **No broker's, bank's or card's format has been checked with a real export.** Adding one: [import](agent/import.md).

## Rules it keeps

- Every amount stays in its own currency. Another base currency changes the display and no record.
- A movement uses its own day's rate, a value today's. No rate that day: the last one before it, at most 7 days back. Older, or none: the amount is missing, named, and the total partial. Never a guess, never 0.
- `€50` in a dollar account isn't 50 dollars: the row is left out and reported.
- Rows that can't be read, half a transfer, half an exchange, more sold than held and rows that may be doubled appear in Notifications.
- A price from before a split is never used for the shares after it. An account that missed a split other accounts had has no value for it. Both are named.
- Several lines for one holding in one file are added together. Two lines exactly alike, or one that is the sum of the others, are asked about.
- `(5)`, `$(5)` and `(5) USD` are below zero. `1.2M`, `50 CR` and a single bracket can't be read, and are never guessed.
- Gains have two parts: price, and exchange rate. Estimates for information, not a tax report.

## Known limits
- `BRK.B` and `BRK B` are two symbols until one is written in `Former symbols`.
- An account with only a typed total counts as complete whatever its date.
- A delisted security keeps its last price until a sale is recorded, and the total says the price is old.
- Mergers, spin-offs, rights, options and short positions have no type of their own. Record them as sales, purchases and transfers, or keep that account as a list of holdings.

## Returns

`dash.data('returns')`: every account with movements, and all of them together, since the first movement. `mnReturns({ base, from, to })`: another currency or period.

- **`pct`**: what the investments did, whatever was paid in or out (time-weighted, day by day). `perYear` only from 365 days. **`owner`**: what your own money earned, with its days (XIRR). **`gain`**: end − start − money put in. Never mix them.
- `pctPrice` and `pctFx`: the part of the prices and the part of the exchange rates. (1 + pct) = (1 + pctPrice) × (1 + pctFx). A security counts in the currency it trades in, not where the company does business.
- Money that comes in counts from the start of its day, money that leaves until the end. Employer money is money put in. Shares from another broker count at that day's price, not at what they once cost.
- A move between your own accounts is money in and out for each of them, and nothing for all together.
- Fees and tax taken from the account are in the result.
- **It needs a price history** in `Prices`, for each security from the day you had it. Between days without a price of the last 7 days, money that moved is weighted by its days (`exact: false`). When those days are more than 35 apart there is no `pct`, and `why` says so; `gain` and `owner` stay when the first and last day are known.
- **A period is covered from its first day to its last, or it has no return** (`why: 'short'`, `what`: the security without prices). A shorter period is never given in its place. `asked` has the days that were wanted, `from` and `to` the days that are covered. The first day may use a price of the 7 days before it. When the last prices are up to 7 days old the figures end there, with `old`. An account that began inside the period has the return of its own time and `began` says since when.
- No return for an account without a history, with something doubtful, or with purchases but without the deposits that paid for them (`cash_below_zero`). It is named in `without`, and the total is `partial`.
- **Splits:** a history from Google has its old prices rewritten after a split, one written day by day hasn't. The price around the split shows which. When it fits neither, nothing before the split is used.

**Comparison funds** (`funds`): the same money, on the same days, in one fund. World shares and large US companies, in a share class for your country (`core/funds.js`); your own list: `compareFunds` in `personal/settings.js`. Not a recommendation. Its prices go in `Prices`, in a column with the fund's symbol.
- The US funds pay their dividends out, so their price alone shows too little: `dividendsIn: false`. To add them, a column `VT DIVIDEND` with what one share paid, on its ex-dividend day.
- A fund whose price jumps by 30% or more in a day isn't used (`jump`): that is a split or another unit. London is often quoted in pence: divide by 100.
- Tax on money taken out of the fund only with a tax rate (`compare.taxRate`). Without one, none, except 25% in Israel.

## The Investments page

`ui/pages/portfolio.js` shows the book on the computer and the phone. It appears by itself when `book: true`, there is an account with movements or positions, and no account is kept in the `Ledger`.

- **Investment return or personal return:** one switch changes the figure, the periods, the line and the comparison together. Setting `inv.measure`.
- **Currency:** any with a rate in `Rates` (`inv.base`). **Funds:** up to three at once (`inv.funds`), and the owner's own (`inv.ownFunds`).
- **A period without a return** shows none, with the reason and the security that has no prices. **All accounts together** have a return only when the accounts that count hold at least half of the money; the page says how many count.
- A fund without its dividends is marked, and no difference in money is shown.

## Filling Prices and Rates

**With one press:** Settings → Investments → Price history. For every security ever held, the chosen funds and the missing exchange rates, the app writes one cell in free columns on the right of `Prices` or `Rates`, looks at the answer, and shows it. Only what the owner saves stays; columns that were there are never changed.

- Before it is shown it is checked: the currency, and the prices paid. A purchase may stand 5% outside the closing prices of the day before, that day and the day after (`core/price-check.js`).
- **Pence and agorot.** The app writes pounds and shekels, and says so in the heading: `VOD (GBP)`. A column without a unit, of a security listed in `GBX` or `ILA`, is held against prices you paid or typed near those days: about the same, or a hundred times apart. When they can't tell, the column isn't used, the security is named in the alerts and the total is incomplete. The same when the list says `ILS` and the column looks like agorot.
- **Prices that don't fit what you paid** are not used. The page shows each purchase, the closing price, the difference and the row in `Activity`. Four ways on: correct the row, another Google symbol, your own prices, or "Use these prices anyway" (kept as "Confirmed by you").
- **What Google doesn't have:** "Add prices yourself" takes a CSV file or a pasted table with a date and a closing price in each line. The same checks. Days that already have a price stay as they are. An adjusted close is refused: nobody paid it. A line with an unclear date or price is counted and left out.
- Prices that differ by a whole number before some day look like a split that isn't in the movements. The app asks, and uses nothing until it is there.
- Google has no history for funds in Frankfurt and Milan, nor for Tokyo. The app then tries Amsterdam; the owner can type another symbol. Tried in a real Sheet on 24 December 2026: US shares, ETFs and mutual funds, London (in pence), Tel Aviv (in agorot), Amsterdam, exchange rates, an unknown symbol, and a share that was split.
- **Google's own data has wrong days.** Seen on 24 December 2026: shekels to dollars about 5% off on roughly one day in eight until September 2025, and a Tel Aviv share at a tenth of its price for two days. So exchange rates are asked against the dollar, the usual way round first (`USD/ILS`, `EUR/USD`), and the other way when that column jumps about. A daily rate more than 3% away from the days before and after it, or a price at less than half or more than twice them, isn't used; the last good day holds. A fall that stays is kept, and so is a list with one line a month. The page says how many days were left out. That is also why euros go through the dollar.
- **Wrong for weeks.** A rate that stays wrong looks like a real move, and a big real move must never be thrown away. So nothing is judged by its size alone:
  - Rates are held against each other. When three columns close a circle (`USD/ILS`, `EUR/USD`, `EUR/ILS`), or one pair is there both ways round, they must agree within 3%. If they don't, the one that jumped when it began is left out for those days, and named. Can't tell which: all stay, and the app says they disagree.
  - A price is left out for a longer time only when it changes to exactly 10, 100 or 1,000 times (or a tenth, a hundredth…) and comes back within 122 days: a mistake in the unit, not a market.
  - Tried on real history from 2014 to 2026: the crises of 2020 and 2022, GameStop, AMC, the ruble and the lira all stay. The wrong euro rates of 2019 and 2025 go.
  - **Limits:** one pair alone has nothing to be held against. A lasting wrong price that isn't ten or a hundred times off can't be seen here; your own purchase prices are the check for that.

**When Google has no prices,** in this order. All free, none needs a server or a key:
1. Another exchange with the same share class in the same currency. The app tries the ones it knows (`core/funds.js`).
2. Another Google symbol, typed by the owner.
3. The owner's own prices: a file or a table from the broker, the fund company or the exchange. Prices from month-end statements are enough for a return over long periods; the gaps are named, and money that moved between them makes the figure approximate.
4. For exchange rates, the European Central Bank's daily list, pasted into `Rates` as `EUR/ILS`, `EUR/USD`.
5. None of these: the value of the account still shows from its own statement, the return says what is missing, and the total says how much it covers.

A paid price service isn't needed and isn't built in.

By hand:

Google's own cells work without a script or a permission:

    =QUERY(GOOGLEFINANCE("LON:VWRP","price",DATE(2024,12,1),TODAY(),"DAILY"),"select Col1, Col2 label Col1 'Date', Col2 'VWRP' format Col1 'yyyy-mm-dd'",1)
    =QUERY(GOOGLEFINANCE("CURRENCY:GBPUSD","price",DATE(2024,12,1),TODAY(),"DAILY"),"select Col1, Col2 label Col1 'Date', Col2 'GBP/USD' format Col1 'yyyy-mm-dd'",1)

The first for `Prices`, the second for `Rates`. One such block per security or pair, side by side: each column belongs to the Date column on its left. Google's help says old prices may not be readable from outside the Sheet; in our test (December 2026) they were. The European Central Bank's daily rates are the alternative; an `IMPORTDATA` cell for them must be allowed once by the Sheet's owner.

Files: `core/money.js` (rates), `core/cash.js` (bank and card rows in the lists of purchases and income), `core/records.js` (reading), `core/book.js` (maths), `core/returns.js` and `core/funds.js` (returns, comparison), `core/book-data.js` (the page). Tests: `tests/book.mjs`, `returns.mjs`, `money-safety.mjs`, `book-ledger.mjs`, `bookapp.mjs`, `import.mjs`, `importapp.mjs`, `cash.mjs`, `cashapp.mjs`, `portfolio.mjs`, `price-check.mjs`. The effect of an import and the net worth on the Summary come from the same functions (`mnHoldings`, `mnTally`).

# Investments

**What works today**
- One main account in detail, kept in **shekels**: units, cost, cash, dividends, tax, returns, comparison with funds. Its rows in Investments start with `Excellence`, whatever broker name is shown.
- Securities in dollars, euros, pounds and others inside that account, converted to shekels with each day's rate.
- Any number of other accounts by value only.
- With another currency setting the detailed screens are off on purpose, because the records behind them are in shekels. Net worth still counts every written value. Don't switch them on by removing the guard (`ArnakText.home`): every amount would get a wrong sign.

**Two pages in one place.** An owner with the investment book (`book: true`), at least one account in it and no open `ledger` account gets `ui/pages/portfolio.js`. Everybody else keeps the page described here. That file does no maths: it asks `mnBookView` (`core/book-data.js`). Rules of the book: [book](../book.md).

**Files.** `core/holdings.js`: the list of holdings, from the Ledger. `core/invest.js`: the maths. `core/perf-model.js`: figures for a date range and the comparison funds. No page code in these three. Screens: `ui/pages/investments.js`, `performance.js`, `holding.js`; phone in `ui/phone.js`.

**Tabs.** `Ledger` is the one source for units, cash, cost and trades. `Statement positions`: month ends. `Holdings`: names, types, price source. `Market data`: daily prices and rates.

**Rules**
- A currency without a rate has no value. Never fill in a rate.
- Profit is value − start − net deposits. Growth of the account is not profit.
- Return is time-weighted; the owner's own return (XIRR) is a different figure. Don't mix them.
- Known old exception: without a Ledger, `pf_line` uses an estimate written for two securities. Don't extend it.

Method: [performance](../stage-c.md), [holdings](../stage-b.md). Tests: `node tests/holdings.mjs`, `statements.mjs`, `performance.mjs`.

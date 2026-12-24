# Proposal: several tracked bank accounts and brokers

> **A record of how a part of Arnak was built, from before the copied Google Sheet.** Not a setup guide: start at [the README](../README.md), and see [what works in your copy](extras.md).

Status: **a separate future stage. Reviewed by the owner and left out of the compatibility release; nothing here is built.** It changes what the Sheet means, so it starts only with an owner's decision and its own branch.

## What works today without it

| Need | How | Counted once? |
|---|---|---|
| A second bank account, a joint account, a deposit | A row in Investments, Type `Bank account` or `Deposit`, value kept up to date by hand or by a task | Yes: in the bank part of the total |
| Another broker, or a second account at the same one (`Excellence 2`) | A row in Investments, Type `Brokerage account` | Yes: in the investments part. One value, no list of holdings and no return |
| Several pension and savings funds, any company | A row each | Yes |
| A transfer between your own accounts | A word that identifies it in `passThrough` | Left out of income and spending |

**The one trap:** all rows of the Bank tab are read as one account. The balance on screen is the newest row that has one. If two accounts write to that tab, one balance hides the other: 12,480 and 23,111 show 23,111. The balances are not added, and the total worth is short by the older one. Until this proposal is built, only one account may write to the Bank tab.

## 1. Bank: an optional Account column

**Recommended.** Add `Account` as the last column of the Bank tab. Empty means the main account, so a Sheet without the column behaves exactly as now.

- Balance = the newest balance of each account, added up. An account with no balance makes the total partial, never 0.
- The bank page shows the total and one line per account. With one account there is no new line.
- Transfers between two tracked accounts are matched by equal and opposite amounts within three days, in two different accounts, one to one. Both sides leave income and spending. Anything ambiguous stays counted and is listed for the owner. It is never dropped silently.
- An account moves from an Investments row to the Bank tab in one step, or it is counted twice. The app should refuse to count both when the names are equal.

**Work:** the reader in `index.html`, `bank_now`, `mnFlows`, `worth`, the balance part of `snapshot.gs`, the bank writers (task and extension) and the data checks. `Bank!A:I` fails on a grid that is only eight columns wide, so the reader must check the width first.

**Migration:** back up, add the column, fill it only for the second account, compare total worth and month totals before and after at one cutoff.

**Alternatives.** *One tab per bank:* clean writers, but every reader and the backup must learn a list of tabs. *Keep Investments rows:* no work, but no movements for the second account. That is enough for most people.

## 2. Brokers: an account id on the statement tabs

The Ledger, Statements and Statement positions follow one account at one broker. Rows in Investments that begin with `Excellence` are that account. Units, cost, tax and returns are correct only inside one account.

**Recommended.** Stay with one detailed account, and show the others by value. If another owner needs a second one in detail: add `Account` as the last column of the three tabs, compute each account separately with the code that exists, and add up only values and deposits. A return over all accounts must be worked out from the joined deposits. Averaging returns is wrong. A transfer of securities between two accounts must not look like a sale and a purchase.

**Work:** large. The importer, holdings, performance, comparisons and the units formula each assume one account, and each other broker needs its own reader for its PDF. It should be an optional module, off by default.

## 3. Long histories and the assistant

The pages stay quick with 100,000 purchases ([measurements](compatibility.md#speed)). Two limits remain:

- The whole Transactions tab is read each time. 50,000 rows are about 4 MB, so the wait is the connector's, not the page's. If that becomes slow, move closed years to an archive tab with monthly totals.
- "שאל את ארנק" sends the list of purchases with a question. A very long list will not fit. A later change could send monthly totals and only the rows that a question needs. This cycle did not touch the assistant.

## 4. The daily net worth record

It sorts accounts by an older rule. That can be fixed without this stage: [what has to change together](snapshot-alignment.md).

## What should be decided

1. Will a second bank account need its movements, or only its balance? Balance only: nothing to build.
2. Does anyone need units and returns at a second broker? If not, leave section 2 unbuilt.

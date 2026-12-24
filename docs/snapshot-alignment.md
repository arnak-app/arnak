# Daily net worth record: bringing it in line with the app

> **A record of how a part of Arnak was built, from before the copied Google Sheet.** Not a setup guide: start at [the README](../README.md), and see [what works in your copy](extras.md).

Status: **review only. `snapshot.gs` and the other scripts are unchanged.** Changing them needs the owner's approval.

**Today nothing on the screen is wrong because of this:** the app doesn't read "Net worth history". It matters before anyone builds a chart from that tab, or trusts its groups.

## Where the two differ

| | The app (`core/accounts.js`) | `snapshot.gs` |
|---|---|---|
| Another broker, shares held elsewhere | investments | pension & savings |
| Another bank account or deposit | bank | pension & savings |
| A second account at Excellence | investments | investments |
| The owner's own decision (`accounts` in `personal/settings.js`) | respected | unknown: a script can't read that file |
| A holding that is in the Ledger and has no Investments row | counted | **left out, and the day still says "complete"** |
| Type of the account | read each time | not saved, so an old day can't be sorted again from its own row |

Measured on the invented family, where only the cash has an Investments row (₪):

| | Investments | Pension and savings | Bank | Total |
|---|---|---|---|---|
| App | 1,373,884 | 764,000 | 135,453 | 2,273,337 |
| Snapshot | 67,600 | 988,533 | 49,920 | 1,106,053 |
| Snapshot rows, sorted by `core/accounts.js` | 206,600 | 764,000 | 135,453 | 1,106,053 |

So sorting alone fixes pension and bank. The rest of the gap is holdings without a row. `holdings.gs` normally adds that row, and then the totals agree. It doesn't when it isn't installed or failed. It can also miss one when a second account has a row such as `Excellence 2 · Fund (TLX)`: the script takes that for the main account's TLX row.

## What has to change together

1. **One rule.** Put `core/accounts.js` in the Apps Script project as it is (it is pure, with no page code), and let `nwCollect_` ask it. A test compares the two copies, so they can't drift apart.
2. **One place for the owner's decisions.** An optional last column `Part` in Investments (`invest`, `bank`, `pension`; empty = by the rule), read by both. `personal/settings.js` stays as a fallback in the app. *Alternative:* a copy in Script Properties. Simpler, but two lists will differ one day.
3. **Save the decision with the day.** Two new last columns in Net worth history: `Part` and `Type`. `Group` stays as it is, so anything that reads it keeps working.
4. **Say when a day is partial.** Compare the open holdings of the Ledger with the Investments rows. A holding without a row makes the day `partial` with its name, never `complete`.
5. **`holdings.gs`** should look only at rows of the main account, by the same rule.
6. **Other readers.** The home screen widget adds up the same tab. Check its split too.

## Days already saved

- Never rewrite or delete them. Amounts and totals are what was known that day.
- A chart sorts old rows when it reads them, by the name of the account: first a short list the owner approves, then the account's row in Investments today. A name that no longer exists is shown as "not sorted", not guessed.
- A renamed account is one account only if the owner says so in that list.
- Days with holdings missing can't be repaired from the tab. They stay marked partial from the day the check exists; earlier days can be compared with the month-end statements.
- Keep the date of the change. A step in the split on that day is a change of method, not money that moved.

## Order

Back up the Sheet and scripts → add the empty columns → run the new script on a copy for the same day as the old one: total equal, or the difference is a named holding → the owner approves → replace the script, same timer → compare the next morning with the app. To go back, restore the old script; the extra columns can stay empty.

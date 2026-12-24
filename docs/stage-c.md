# Stage C: performance and comparisons

> **A record of how a part of Arnak was built, from before the copied Google Sheet.** Not a setup guide: start at [the README](../README.md), and see [what works in your copy](extras.md).

> File names below are those of that release. [Where each file is now](../tools/moved-files.json).

**What it adds.** On the investments page: a comparison with four funds (₪ or %), the profit in ₪, two returns (the owner's own and the investments'), where the profit came from by holding, and how each figure is worked out. Desktop: a fourth chart view (השוואה), a פירוט button and a details window. Phone: the gain under the total is a button, and one row opens the comparison.

| File | Role |
|---|---|
| `app/invest.js` | added `costs`, `fundLine`, `compare`, `contribution`, `priceBook`, `annual`, `tidy`; the existing functions didn't change |
| `app/perf-model.js` | one model per date range from plain data: `prepare(data)`, `range(P, window)`, `at(...)`, `growth(...)`. No page, storage or Claude: it also runs in Node. The names and colours of the funds are in `perf.js` |
| `app/perf.js`, `app/perf.css` | the screens only; they draw what the model returns |
| `app/index.html`, `app/m3.js`, `app/m3.css`, `app/arnak.css` | small hooks, the watchlist's plain percentages on the phone, and the two scrolling fixes |
| `tests/performance.mjs` | `logic` (hand-worked examples) and `screens` (desktop and phone) |

**Method**
- **Same money, same days.** The fund starts with the portfolio's value on the first day of the range and gets every deposit and withdrawal, on the first trading day from that date. The range starts no earlier than the first verified statement.
- **Three questions, never mixed in one figure:**

  | Question | Portfolio side | Fund side | Rests on |
  |---|---|---|---|
  | What happened (default, ₪) | its real value, after the tax really paid | same money; tax only on the profit part of what is withdrawn | recorded data + tax rate on withdrawals |
  | The investments alone, before tax (%) | time-weighted return with tax put back | change of the fund's price | recorded data only |
  | If everything were sold today (₪) | real value − tax on the open profit − tax already owed | value − tax on its open profit | an estimate: one rate, ₪ profit, no earlier losses |

- **The owner's tax is never taken from the fund.** Someone who just holds a fund pays tax only when selling. (The first version of Stage C took it from both sides; that understated the fund's value.) Postponed tax isn't cancelled, which is why the third question exists.
- **Cost at the start.** The money that starts in the fund keeps what it had cost (broker's cost + cash), so profit made before the range isn't forgiven on one side only.
- **Commissions and conversion.** The portfolio's are already inside its value. The fund is charged, in this order: what is set for that fund, what is set for all funds, what the Ledger shows was usually paid (median conversion margin and commission), or nothing, and then the screen says the cost isn't known. Settings are `compare` in `personal.js` (see `personal.example.js`): `taxRate`, and `fx`, `trade`, `buy`, `sell`. Nothing is tied to one broker.
- **Management fees** are already in the funds' prices. **Dividends:** the funds reinvest them; the portfolio's are counted after the tax withheld.
- **Precision.** Fund amounts are a calculation, not money that existed, so they are rounded to ₪100 (₪10 below ₪1,000). The portfolio's own amounts are exact. Percentages have one decimal.
- **Two returns.** *התשואה שלך* is money-weighted (XIRR), so the timing of deposits matters. *ביצועי ההשקעות* is time-weighted, the same figure as the chip above the chart. "Per year" is offered only for ranges over a year.
- **Contribution** = value at the end − value at the start − net purchases + dividends after tax, per security code. Trades use that day's market rate, so the conversion margin and commissions appear in their own rows. This is why a holding's gain here can differ slightly from the holdings table, which uses the broker's cost. The rows always add up to the profit. "למה זה שונה מהרווח בטבלת האחזקות" under the list explains it with an example from the data. A holding without a price is listed as missing, never guessed or counted as 0.
- Currency attribution (price against exchange rate) is left for a later stage. Stage D added a fifth fund, TA-125: `stage-d.md`.

**Reusable elsewhere.** `invest.js`, `holdings.js` and `perf-model.js` load in an empty JavaScript engine (a test does this, and checks that they never mention the page, storage, the network or Claude). Input: plain rows and `settings`.



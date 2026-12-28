# Demonstration data

**Not an installation.** Setting up Arnak for someone? Never give them this: go to [install](../docs/agent/install.md).

One fictional household, for screenshots, films, an interactive demonstration and tests. **Everything is invented**: the person, shops, bank, brokers, funds, companies, prices and exchange rates. The names were made up and not checked against every register of companies or ticker symbols, so check them once more before anything is published.

**Riley Bennett**, designer, rents in Denver. Salary twice a month, two cards, savings, a 401(k), a Roth IRA, a US brokerage account and a small account in pounds from two years in London. January 2025 to 21 December 2026.

| File | What it is |
|---|---|
| `us/make.mjs` | Makes everything below. The same run gives the same files. Change the story here, never in the results |
| `us/sheet.json` | The Sheet's tabs, exactly as the app reads them today, in dollars |
| `us/truth.json` | The figures a page or a film may quote |
| `us/personal/` | Settings, wording ("Retirement", "401(k)") and card pictures: an example of an American setup made without touching the app |
| `us/investments/` | Every movement, holding, price and rate of the four investment accounts, in three currencies. The app can't read these yet: they are for the next stage and are its answer key |
| `us/exports/` | The same movements as two invented brokers might export them: month first, dollars and brackets; day first, pence and pounds |
| `connector.js` | Runs the app from `sheet.json`, without Claude or Google |

```
node demo/us/make.mjs                    # make the data again
node demo/build.mjs us OUTPUT_FOLDER     # a complete demo that opens by itself (index.html). --plain: without the note at its top
node demo/build.mjs us OUTPUT_FOLDER --sheet   # the app with the real Claude connector, for a test artifact
node demo/xlsx.mjs us OUTPUT.xlsx        # the Sheet, every tab ready, to upload to Google Drive
node tests/demo.mjs [--look]             # everything adds up, and the app shows the same figures
```

**On purpose in the data:** a lunch charged twice (15 and 16 December), a large purchase (headphones), a subscription that went up in November, a refund, three trips, a share split, a dividend reinvested, foreign tax withheld, a part sale.

**Not shown yet:** the investment page has account values, cost and gain, but no performance chart, holdings or activity in dollars. Retirement charts draw the 401(k) only. The student loan is a payment, not a debt that lowers the net worth.

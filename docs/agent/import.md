# Files from banks and brokers

Off by default: [AIs add documents](import-pdf.md). With `fileImport: true` in `personal/settings.js` the app reads CSV and Excel. No real export was checked: **no broker is supported.** Say so.

## Before writing a format
Try the file first:

    node tools/try-import.mjs "path/to/file.csv"

It prints the recognized columns, what would be asked, and how many lines go to which list. It writes nothing. `--show` adds amounts, names and account numbers: ask the owner first.

| What it says | What to do |
|---|---|
| Everything recognized | The owner imports it in the app |
| A column or a word is asked about | The owner answers once in the app; it is remembered |
| Rows sit between sections, several tables in one file, one movement over two lines | Add a format, below |

## Add a format
In the owner's copy: `app/personal/extra.js`. For everybody: a file of its own in `app/import/brokers/`, with its script line in `app/index.html` after `import/run.js`. Never touch `core/`: a format only says which column is what.

```js
ArnakImport.add({
  id: 'example-broker', name: 'Example Broker',
  match: (lines) => lines.some((l) => l.cells[0] === 'Trades' && l.cells[1] === 'Header'),   // only what no other file has
  rows: (lines) => lines.map((l) => l.cells[0] === 'Trades' && /^(Header|Data)$/.test(l.cells[1])
    ? { ...l, cells: l.cells.slice(2) } : { ...l, other: true }),                            // optional: tidy up the lines
  kind: 'activity',                                                                          // or 'positions'
  columns: { date: ['When'], type: ['Kind'], symbol: ['Sym'], quantity: ['Q'], price: ['T. Price'], amount: ['Proceeds'], fee: ['Comm'], currency: ['Cur'] },
  types: { 'bought': 'buy' },      // the file's words, lower case. Only those that aren't recognized
  order: 'MDY', decimal: '.',      // optional: used only when the file itself doesn't settle it
  amountIs: 'gross',               // 'gross': before fees. 'net': after. Leave it out when unsure: it is worked out or asked
});
```

- Fields: `date type symbol isin exchange name quantity price amount in out fee tax currency account ref`; for positions also `value cost average`. `fee` and `tax` may name several columns.
- [Bank or card](import-bank.md).
- `rows` returns **every** line it was given. One that isn't a row gets `other: true`; it is then shown to the owner under "Headings, totals and notes". Never drop a line.
- A line: `{ line, cells, broken }`. Keep `line`, it is the number the owner sees.
- Types: `buy sell dividend reinvest interest fee tax deposit contribution employer_match withdrawal transfer_in transfer_out fx split cash_in_lieu cancel correction`, or `none` for a line that isn't a movement.

## Check it
1. Make an **invented** file with the same shape: same headings, other numbers and names. Real files never enter the repository.
2. Work out by hand what it should give: rows, cash, holdings.
3. Add it to `tests/import.mjs`, with a second file that overlaps it. Run `node tests/import.mjs` and `node tests/importapp.mjs`.
4. In the app: import, again (nothing new), undo. Balances equal the broker's.
5. Add a line to [compatibility](../compatibility.md): which export, which date, checked with what. "Supported" needs a real export with details removed, from its owner, and their approval.

## What must stay true
Every line ends in one list the owner can open. What isn't certain is asked, and nothing is written while a question is open. Rows are only added; undo marks them `cancelled`. Files stay on the device.

| Part | File |
|---|---|
| To cells; Excel | `import/file.js`; `excel.js` |
| Columns, words, formats | `import/formats.js`; `rules/import-words.js` |
| What is new, the same, doubtful, unreadable | `import/plan.js` |
| Balances after it; prices | `import/after.js`; `import/prices.js` |
| Reading, writing, undo | `import/run.js` |
| Screens | `ui/settings/import.js`, `styles/import.css` |

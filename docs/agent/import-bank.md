# Files from bank accounts and cards

Read [files from banks and brokers](import.md) first: the steps, the way to add a format and the rules are the same. **No bank or card is officially supported yet:** everything was tested with invented files. Say so.

    node tools/try-import.mjs "path/to/file.csv" --account=bank      (or --account=card)

- For `cash`: `date type side name memo amount in out balance currency category account ref`. `amountIs` says what a plus means: `minus_out` (money out has a minus) or `plus_out` (a card that writes purchases without one). Types: `spending income own_transfer`, and the bank's own `interest fee tax`.
- In or out is worked out from two columns, a word on each line, or the bank's own balances. If none settles it, the owner is asked. Never decide it from the look of one file.
- A new word for a card's bill, a refund, a salary or a transfer: `CASH_WORDS` in `rules/import-words.js`. A company's own name goes only in the owner's `cardBills`.
- A movement counts once: a bill is `own_transfer` because the purchases are in the card's file; a line that is already in Transactions, Income or Bank is held for the owner.
- The bank's balance is copied, never added up. Without one the owner types it, or the account's balance is unknown and the total partial.
- Tests: `node tests/cash.mjs`, `node tests/cashapp.mjs`.

| Part | File |
|---|---|
| In or out, spending or the owner's own money, doubles | `import/cash.js` |
| Its rows in the lists of purchases, income and bank lines | `core/cash.js` |
| Balance of the account | `core/book.js` |

The review opens with a short summary or one question at a time (`ready` and `asking` in `app/ui/settings/import.js`); all the controls are behind Change details (`full`). `fill` in `import/run.js` names a new account and sets bank or card and the currency from the file (`ArnakImportCash.which`). It never picks one of the owner's existing accounts, and what it can't tell stays empty and is asked.

For owners: [the investment book](../book.md#importing-files).

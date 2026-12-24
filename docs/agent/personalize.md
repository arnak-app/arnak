# Make it the owner's own

`app/personal/` is loaded last, is ignored by Git, and no upgrade touches it. If it doesn't exist, copy `app/personal.example/`.

Use the first of these that can do it:

| Wish | Where |
|---|---|
| Move or resize cards, reorder or hide menu pages, start page, language | in the app: drag, and Settings. Nothing to code |
| Name, language, currency sign, region, cards, account kinds, remove a page | `personal/settings.js` |
| The assistant's tone, goals, what it helps with | `personal/settings.js`, `ai` |
| Amounts that count as unusual | `personal/settings.js`, `limits` |
| Accounts in several currencies, FIFO, debts | [the investment book](../book.md) |
| Rename any label | `personal/words.js`. Find the key: `grep -n "Subscriptions" app/text/en.js` |
| Colors, sizes, a font of their own | `personal/style.css`. The colors are variables on `.mn` |
| Their logo, and logos of shops and holdings | a picture in `personal/`, named in `personal/pictures.js` |
| A new card or page | `personal/extra.js` |
| A prompt that says "Arnak idea", or a page about a goal, a trip, a household, a business | [ideas](ideas.md), with ready starting points |
| Finer coasts, flags and opening view of the map | `personal/maps.js` |
| Anything else | a stock file, plus a line in `personal/CHANGES.md` |

```js
// settings.js: a page of their own
pages: [{ id: 'my-goals', name: 'Goals' }],

// extra.js
Arnak.card({ id: 'my-coffee', page: 'summary', title: 'Coffee', w: 12, h: 8,
  draw(box, M, data) {
    const t = data('transactions'); if (t.status !== 'ok') return;
    box.append(M.el('b', 'n', M.ils(t.data.filter((x) => /cafe/i.test(x.merchant)).reduce((s, x) => s + x.amount, 0))));
  } });
Arnak.page('my-goals', (box, M, data) => { /* … */ });
```

- Ids start with `my-`. `w` is of 24 columns, `h` is in rows of 20 px. Cards and pages show on the phone too.
- `data(id)` gives `{ status: 'ok' | 'loading' | 'error', data }` for any calculation or tab. Draw nothing unless `ok`.
- `M.el(tag, class, text)`, `M.ils(amount)` (the owner's currency sign), `M.P1(share)` (percent).
- Set text with `M.el` or `textContent`, never `innerHTML`: names come from a bank or a Sheet.
- Page ids for `removedPages`: globe, subs, ins, pension, year, stocks, bank. Summary always stays.
- Hidden amounts work by themselves on own pages and cards: every text with a digit, field and canvas. An element you add outside them (a tooltip, a window) needs an id or class that starts with `my-`. `my-open` marks text that is never an amount, such as a date on an axis.

Check: open the page on computer and phone, in the owner's language; the total beside it hasn't changed.

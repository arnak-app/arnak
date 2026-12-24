# How an own page looks

An own page must look as if Arnak had always had it. Build it from `My`, the parts in `docs/ideas/look.js`: don't read that file, and don't write CSS, colors, fonts or charts of your own. The parts handle computer and phone, Hebrew, hidden amounts, themes and upgrades.

Look at one picture before you start: [household](../ideas/img/household.jpg), [mortgage](../ideas/img/mortgage.jpg) or [salary](../ideas/img/work.jpg).

## A page

```js
Arnak.page('my-pets', (box, M, data) => {
  const t = data('transactions'); if (!My.ready(t)) return;
  const W = My.words({ en: { year: 'This year' }, he: { year: 'השנה' } }), P = My.page(box);
  P.figures([{ label: W.year, value: M.ils(1840), note: 'Food · Vet' }, { label: 'Vet', value: M.ils(620), chip: { text: 'Partial', tone: 'warn' } }]);
  My.bars(P.card('By month', 4), [{ label: 'Jan', title: 'January 2026', value: 120 }, { label: 'Feb', value: null }], { usual: 140 });
  My.rows(P.card('Last visits', 2), [{ name: 'Alpine Vet', sub: 'Dec 4', icon: 'pet', value: M.ils(95) }]);
});
```

`P.figures`: 1 to 4, the most important first. `P.card(title, span)`: span of 6 columns (4 + 2, 3 + 3 or 6 in a row). `P.column(2).card(title)`: cards one above the other beside a tall one.

| Part | For |
|---|---|
| `My.figure(card, { value, note, chip })` | the number a chart is about |
| `My.rows(card, rows, show)` | a list. A row: `name, sub, value, note, icon, bar` (0 to 1), `tone, tap, action: { text, run }` |
| `My.bars(card, items, { usual, color, now })` | one amount a month |
| `My.stack(card, series, items, { now })` | what an amount is made of, by month or year |
| `My.area(card, points)` | a balance through time. `other`: a dashed line to compare with |
| `My.table(card, cols, items, show)` | exact figures. Each item also has a `row` for the phone |
| `My.form(card, key, fields, result)` | "what if", never saved |
| `My.progress`, `My.legend`, `My.unread`, `My.empty` | a goal or budget, colors, unreadable rows, nothing yet |

`tone`: good, bad, warn, soft. `icon`: a category in English (`Bills`, `Health`, `Travel`) or home, energy, water, net, work, loan, up, gift, calendar, coin, check, warn, person, pet, doc. Working examples: the starting points in `docs/ideas/`.

## What makes it good

- One question per page. The first figure answers it; the rest explains it.
- Figures, then a chart, then lists, then exact tables. Four to seven cards.
- Each row of cards about equally tall: a chart beside a list of 4 or 5, a long table beside a form.
- A figure needs something to compare with: a usual month, a budget, last year.
- One color, one meaning, in the whole page. Green and red only for good and bad.
- Titles of one to four words. No explanations, hints, emoji or decoration. What is wrong gets a row under "To check".
- Missing is "—", partial gets a `warn` chip. A total of payments: `chip: My.partial(My.lost(test).length)`, for those without an exchange rate.

## Yours to choose

Which question, which figures, the order, the charts, the colors of the series, what a tap opens. Something the parts can't do: put `M.el` elements in a card, with `var(--fg)`, `--mut`, `--acc`, `--line`, and look at it in both languages.

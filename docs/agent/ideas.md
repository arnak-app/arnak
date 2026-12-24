# Build an idea from Make It Yours

The owner chose an idea, or has one of their own. Everything goes in `app/personal/` and stays there in an upgrade. Household, a goal, a trip and a mortgage are screens of Arnak already: Explore in the menu, "Add to my Arnak". Build those only for what they can't do. Don't open `docs/ideas.md` or `docs/ideas/library.json`: they are for people.

**First, the owner's folder.** Go on in the Arnak folder of an earlier change (with `arnak.json`): a new one would take the earlier screens away. No folder and a copied ready-made Sheet: [make one from it](install-files.md). Afterwards the app file goes in through Settings, Data & upkeep, Update Arnak.

1. `node tools/ideas.mjs ID` prints what this idea needs. The ID is in the prompt, after "Arnak idea". Without an ID: `node tools/ideas.mjs` lists them.
2. **Ask** only what the prompt says to ask, in one message. Say what is ready in Arnak and what you will build.
3. `node tools/ideas.mjs add ID` puts the starting point and the shared parts in `personal/extra.js`, and prints the line for `pages` in `personal/settings.js`.
4. **Show a picture first**: `node tools/ideas.mjs try EMPTY_FOLDER` makes the real page over invented data. Show it on a computer and a phone. Don't draw a separate sketch.
5. **After the owner's yes**, change the settings at the top of the starting point. Words are there in English and Hebrew.
6. **Compare** net worth, this month's income and spending, and the year before and after. They must be equal. Look at the page on computer and phone. The tests of the repository are for Arnak itself: don't run them for an idea.

**Read little.** This page, the brief and, for a page of your own design, [how it looks](ideas-design.md) are enough. Don't open `docs/ideas/shared.js`, `docs/ideas/look.js`, `docs/book.md` or the app's code, and print the first rows of a tab, not all of them.

| Starting point | Shape |
|---|---|
| `docs/ideas/goal.js` | a card: an amount, a date, what an account holds |
| `docs/ideas/months.js` | spending in own groups, beside a usual month and through the year |
| `docs/ideas/period.js` | payments between two dates against a budget; each can be left out |
| `docs/ideas/waiting.js` | rows of an own tab: late, waiting, done, per currency |
| `docs/ideas/loan.js` | a loan with parts: years, the bank's schedule, an extra payment |
| `docs/ideas/payslips.js` | gross to net, raises, days off, each payslip beside the bank |

Two pages from one starting point: copy it twice and give the second another id.

**An own tab**
- Ask before creating it in the real Sheet. Only a new tab, named "My …", with English headings in the first row and dates as 2026-12-31. Never change a tab of Arnak.
- The owner's numbers belong in the tab, not in the code of the page.
- Write no invented rows into it. `try` has invented ones.
- Read it with `My.tab(name, { Heading: kind })`. Kinds: `text`, `date`, `amount` (the Sheet's currency), `number` (anything else, or money with a Currency column). It is read when the app opens and at most every ten minutes. The assistant inside Arnak doesn't see it.
- Draw by `status`: `loading` nothing yet; `none` there is no such tab; `error` it can't be read, `missing` names absent columns. An empty cell is `null`: show "—". Cells listed in `bad` were written but can't be read: leave the row out and mark the total partial.

**Always**
- What counts as spending is decided in `window.mnFlows`. Don't write your own rule.
- Money in an own tab is usually in Income, Bank or Transactions too. Show it, never add it to a total of Arnak.
- Never add up two currencies, guess a rate, or fill in an assumption. No tax or investment advice.
- Rows: `transactions` date, merchant, what, amount, category, card · `bank` date, what, amount, dir (In, Out), note · `income` date, from, amount, type · `holdings` name, value.
- Set text with `M.el` or `textContent`, never as HTML.

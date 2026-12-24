# 2026.12.4

> **A record of how a part of Arnak was built, from before the copied Google Sheet.** Not a setup guide: start at [the README](../README.md), and see [what works in your copy](extras.md).

> File names below are those of that release. [Where each file is now](../tools/moved-files.json).



## What changed
| Area | Before | Now |
|---|---|---|
| Notifications | a panel that pushed the page; one state | a window attached to the bell (a bottom sheet on the phone); read, hidden and resolved are separate |
| A payment hidden before its date | stayed hidden after it was missed | comes back once, as new, when it is overdue. Hidden again, it stays hidden. Payments due before 2026-12-22 that were already hidden stay hidden |
| Comparison chart on the phone | stuck on phones that report no finger pressure | follows the finger |
| Income and spending against last month | a month that is still running was compared with a whole month | compared with the same days; the label says which |
| Months before income was recorded | shown as a loss | unknown: no bar, a dash, and left out of the 12-month savings total |
| Missing bank balance on the phone | ₪0, and an empty bank page | a dash, and the total is marked partial |
| "יצא בכרטיסים" on the phone | included rent and other direct bank payments | purchases only. The spending row on the summary still has both, and its list shows the bank payments apart |
| Yearly average label | "בלי טיולים" | "בלי טיולים ומנויים", which is what the figure always was |
| Escape | could miss the performance window after a click on an empty spot; waited for the closing motion | closes at once, everywhere |
| Windows | opening again while closing jumped | the movement turns around from where it is |
| Hover colours | stuck after a tap on touch screens | only with a real pointer |
| App status message on the phone | squeezed into a narrow column | uses the width of the screen |
| Cash flow chart with no income data | an axis with no meaning | says that there is no income data |

## Definitions
- Spending = purchases without Investing + money that left the bank by itself (not card bills, not transfers to investments, not `passThrough`). Decided once, in `mnFlows` in `index.html`.
- Income of a month is *known* when the first recorded income or bank movement is on or before the 3rd of that month. Nothing recorded at all: every month is unknown.
- Same days: from the 1st to today's day of the month. On the last day of a month the whole earlier month is used.

## For customized copies
| Files | What to carry over |
|---|---|
| `alerts.js`, `alerts.css` (new), `index.html` (bell, alerts panel, two tags in the head and at the end), `settings.css`, `m3.js`, `m3.css` | the notifications |
| `index.html` (`mnFlows`, `mnSumMonth`, `cash`, `cash_sum`, the cash chart), `summary.js` (`month_cmp`, the tiles), `m3.js` (summary, bank, year) | the figures. These go together: `summary.js` and `m3.js` call functions that `index.html` defines |
| `index.html` (`mnSheet`), `perf.js`, `m3.js`, `arnak.css`, `m3.css` | windows and Escape |
| `perf.js` | chart dragging |
| `ask.css` | status message width, hover. The assistant itself is unchanged |
| `globe.css` | hover only. If the map was removed, skip it and keep the map removed |

A copy whose Summary sits in another tab keeps it there: the changes are in how the tiles are worked out and drawn, not in where they are. No page, menu entry or start page was added, moved or renamed.

## Tests
`tests/accuracy.mjs` (these fixes, against hand-worked months), `tests/alerts.mjs` (notifications), `tests/performance.mjs` (dragging).

## Known limits
- Notifications are identified by their row in the Upcoming tab. If rows are inserted above, a hidden payment can show again.
- Older iPhones (before iOS 17.5) open windows without the entrance motion. Everything else works the same.
- Not checked on a physical iPhone before release: only in a browser that imitates one.

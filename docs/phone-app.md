# Arnak — phone app (spec + full code)

> **A record of how a part of Arnak was built, from before the copied Google Sheet.** Not a setup guide: start at [the README](../README.md), and see [what works in your copy](extras.md).

Last updated: 2026-12-21 · Live version: see the main guide
Read together with [the short guide to the phone screens](agent/phone.md).

This file describes exactly how Arnak looks and works on a phone (screens up to 640px wide), and contains the full code, so it can be rebuilt or shared without redoing the research.

## 1. Rules (the owner's)
- Desktop (wider than 640px) must never change because of phone work. Check desktop pixel by pixel after every phone change.
- Hebrew, right to left. Big numbers sit on the right.
- No page titles and no header on the phone: the tab bar already says where you are.
- Keep it uncluttered, like real apps (Monarch, Trust Wallet, Wise, Wealthsimple, Public, Mercury, Revolut on Mobbin). No tables, toggles, axis labels or desktop leftovers.
- Everything that looks like a row must be tappable.
- Dark theme.

## 2. Sources used
- Mobbin (iOS): Monarch, Trust Wallet, Wise, Wealthsimple, Public, Mercury, Revolut, Copilot, Origin, YNAB, Yahoo Finance, Lightyear, Klarna, Rover.
- Apple Human Interface Guidelines: at most 5 tabs; avoid overflow tabs; default text 17pt, minimum 11pt; controls at least 44×44pt.
- Haptics: iPhone web pages can't vibrate; the only trick is a hidden `<input type=checkbox switch>` clicked from a tap (Safari 17.4–26.4; Apple blocked it in 26.5). Android uses `navigator.vibrate`.

## 3. Files
- `styles/phone.css`: all phone styles, inside `@media (max-width:640px)`. Outside that, only `.m3,.m3-more,.m3-sheet,.m3-title{display:none}`.
- `ui/phone.js`: builds the phone screens.
- `index.html` loads them: `<link rel="stylesheet" href="styles/phone.css">` at the end of `<head>`, `<script src="ui/phone.js"></script>` at the end of `<body>`.
- Depends on the app's own pieces: `dash` (data engine: `dash.data(id)`, `dash.onData`), `window.MN` (`ils`, `el`, `dayHe`, `dayShort`, `monShort`, `logo`, `brand`, `catColor`), `window.mnPfWin` (portfolio range math), `window.mnOpen(key)` (details window; `'wl:'+label` for watchlist), `ArnakState`, the `mn:go` page event, the bell `#bell` and the alerts panel `#alerts`.

## 4. Layout
- On the pages summary, stocks, bank, year, subs, ins and pension, ui/phone.js puts a `.m3` block first, and the CSS hides every other child on the phone. The desktop sections are untouched.
- Nothing may stick out past the screen, or the whole page slides sideways. `html, body` use `overflow-x:hidden` and `overscroll-behavior:none` (no sideways drag, no rubber-band stretch), `.mn`/`.mn-app`/`.mn-main` use `overflow-x:clip`, the chart uses `overflow:hidden`, and its line is inset 8px so the end dot stays inside. Check: `document.documentElement.scrollWidth` must equal the screen width on every page.
- The app fills the phone edge to edge: `.mn` padding 0, background #0F1012 everywhere (no outer frame, so the glow reaches the screen edges).
- The header `.mn-main > .mn-hd` is hidden on the phone. Your photo, name, email and the alerts row live in the "More" sheet.
- **Tab bar** (the existing floating glass pill), by default: סיכום · השקעות · עובר ושב · השנה · עוד. The owner picks two to four pages for it (`nav.phone`, see `stage-d.md`); the list of pages is in `core/modules.js`.
  - Pages that aren't in the bar are in "עוד", unless hidden there. The map has no phone screen.
  - "עוד" (`.m3-more`) opens the More sheet and shows an orange badge with the number of unread alerts, or a small red dot when all were read but a payment is late.
  - Opening the map on the phone jumps to the summary.
- **Glow:** a soft radial glow at the top of each page, from `--glow` (an RGB triplet) on `.m3::before`.
  - summary: orange 238,95,30
  - stocks: green 61,214,140 if the selected range is up, red 255,107,107 if down
  - bank and More pages: blue 79,163,255
  - year: purple 174,62,246
- **Type scale:**
  - hero 40px/700, right-aligned
  - label 15px
  - section title 20px/700
  - row name 16px/500
  - row note 13px
  - pills 14px
  - tab labels 11px
- **Sizes:** rows 62px tall (50px for small ones), logos 40×40 with a 12px radius, groups with an 18px radius, 16px side padding.
- **Colors:**
  - groups: rgba(22,23,26,.92), border #232428
  - sheet: #141518
  - pill on: rgba(255,255,255,.1)
  - up #3DD68C / down #FF6B6B (pill backgrounds #1F6B48 / #7A2E2E)

**The return on the investments page:** no ≈ next to the percentage. Tapping the return opens a sheet with the gain, the method and whether it is exact or an estimate (`h.delta` in ui/phone.js).

**Stage C (live since 2026-12-22; `ui/pages/performance.js`, `docs/stage-c.md`):**
- The gain line is a button with a small arrow on its left. The arrow is CSS (`::after`), so redrawing the line never loses it. It opens the profit sheet.
- One row, "מול …", with a signed ₪ amount and no words, opens the comparison sheet. Dragging on its chart shows the date and both percentages.
- Watchlist percentages are plain coloured text, like the holdings.
- `body` uses `overflow:clip visible`, so the page itself scrolls and not a box inside it.
- `window.M3KIT` gives `ui/pages/performance.js` the shared building blocks (`row`, `grp`, `section`, `openSheet`, …).

## 5. Building blocks (ui/phone.js)
- `hero(label, value, delta[])`: big number with a delta line under it.
- `section(title, onAll, body)`: 20px title, with "הכל" on the side if `onAll` is given.
- `row({logo|dot, name, sub, bar, barColor, spark, value, vcls, vsub, vsubcls, tap, sm})`: the one row style. With `tap`, it gets a chevron and haptics.
- `grp(...rows)`: rounded group.
- `dayGroups(list, byMonth)`: purchases with day (or month) headers.
- `openSheet(title, build, onClose)` / `closeSheet()`: bottom sheet. Closes by swiping down, tapping the backdrop, the X, or Esc. Locks page scroll while open.
- Ready-made sheets:
  - `purchaseSheet(t)`: what, date, category, card, refund or purchase, plus more at the same merchant
  - `listSheet(title, label, list, {logo,img,byMonth,sub})`
  - `incomeSheet(month)`
  - `subSheet(bill)`
  - `watchSheet()`
  - `moreSheet()`
- `lineChart(pts, up, onScrub)`: edge-to-edge SVG with no axes. A finger drag (pointer events, `touch-action:pan-y`) moves a dot and a vertical line, and `onScrub(i)` updates the hero to that day's value, change and date. Lifting the finger restores the current values.
- `spark(hist, up)`: 56×24 mini line. Currently unused: the owner asked to drop the watchlist mini charts.
- `hap()`: haptic tick, also exposed as `window.mnHaptic`. Called on every tap, tab change, pill and chart touch.

## 6. Screens

**סיכום**
- Hero: שווי כולל, with a three-colored mix bar.
- A group with תיק השקעות / פנסיה וחיסכון / עו״ש. Tapping goes to stocks / pension / bank.
- Section for the current month (with "הכל" → bank):
  - הכנסות: taps into the income sheet
  - הוצאות: taps into that month's purchases
  - נשאר
  - a 12-month bar chart of what was left each month (left to right, the current month brighter)
- Section קניות אחרונות: 4 rows; each opens the purchase sheet.
- Section תשלומים קרובים: 3 rows; each opens the subscription sheet.

**השקעות**
- Hero: תיק Excellence, with the change for the selected range. It uses `mnPfWin`, so the numbers match the desktop and deposits don't count as profit.
- Scrubbable chart.
- Range pills: 5 י׳ / חודש / 6 ח׳ / השנה / שנה / הכל, shared with the desktop through `MN_VIEW.range`.
- Section האחזקות שלי: each row shows the value and profit, with today's change under the name. Tapping opens the app's details window via `mnOpen(key)`.
- Section רשימת מעקב:
  - Shows the current list (named in the title when there are several) and its first 5 tickers, in the saved order (`wl.order`).
  - Each row looks exactly like a holdings row: the desktop logo (`mnWatch.logo`), ticker, name, price (`mnWatch.fx`/`dec`), and the day change as a green or red pill. No mini chart, per the owner.
  - Tapping a ticker opens `mnOpen('wl:'+label)`.
  - "הכל" opens the full sheet: list pills, sections, and an "עריכה" button.
- Watchlist edit mode uses the desktop's own functions through `window.mnWatch.api`: `rows`, `listNames`, `curList`, `addSymbol`, `removeRow`, `moveRow`, `order`, `setOrder`, `newList`, `setList`, `err`. In edit mode:
  - Add a ticker: input plus "הוספה". It writes a new Watchlist sheet row with formulas, exactly like the desktop.
  - Remove: the red ⊖ button, then confirm with "הסרה". This clears the sheet row.
  - Reorder: drag the ☰ handle. The finger is tracked on the whole window, because moving the row loses the pointer capture. The order is saved to ArnakState `wl.order[list]`, the same as the desktop.
  - Tap a name: the desktop's list/section pickers (`mnWatch.moveUI`) move it.
  - "+ רשימה חדשה": creates a new list.
  - The sheet redraws when new data arrives, but not during a drag.
- Section פעולות אחרונות: last 3 trades.

**עובר ושב**
- Hero: יתרה בחשבון.
- Month group: נכנס (taps into the income sheet) / יצא בכרטיסים (purchases only, without direct bank payments; taps into the purchase list).
- Section לאן הלך הכסף: categories with bars; each taps into that category's purchases.
- Section הכרטיסים שלי: card tiles (images and order from personal/settings.js: cards, cardOrder) showing the month total; tapping one opens that card's purchases.
  - One or two cards: tiles side by side. Three or more: a row to swipe (`.m3-cards.many`), one card per swipe, the next one showing at the edge, and a dot for each. It uses the browser's own scrolling, so an upward swipe over the cards still scrolls the page.
  - New data keeps the card that is in front. A card without a picture, or whose picture is missing, gets a plain dark face.
  - Which cards and in what order: `ArnakAccounts.cards` (order in the settings, then the other cards in the settings, then cards seen in purchases; `hiddenCards` never).
- Section חשבונות נוספים, only when there are any: other bank accounts here, other brokers on the investments page.
- Lists of purchases open in parts of 500, with a button for the rest.
- Section of the month's purchases, grouped by day; each opens the purchase sheet.

**השנה**
- Hero: spending over the last 12 months (the `year_months` set), with the average without trips.
- A mix bar by category.
- Section לפי קטגוריה: tapping a category shows its purchases, grouped by month.
- Section איפה הוצאת הכי הרבה: top 6 merchants; tapping one shows that merchant's purchases.

**עוד** (sheet)
- Profile: photo, name, email.
- התראות with the number of unread ones. Tapping opens the alerts sheet: the same list as the computer's (`ArnakAlerts.view()` in `ui/alerts.js`), with "סמן הכול כנקרא".
- The pages that aren't in the bar (מנויים / ביטוחים / פנסיה by default), each with its amount.
- הגדרות, with "N לבדיקה" when a data source needs a look. Opens the settings sheet (`ui/settings/settings.js`): general, bar and pages, investments, Telegram alerts, data. Every page has the same height, "back" at the top right and "close" at the top left; back from the first page returns to עוד. עריכת הסרגל opens the bar page directly, and back returns to עוד.
- עריכת הסרגל: two lists, מועדפים and עמודים נוספים. Tap + to add; when the bar is full it asks which page to replace. Or drag.

**Hidden amounts:** the eye beside each page's title. Saved for the phone alone (`privacy.phone`).

**מנויים / ביטוחים / פנסיה** (reached from More)
- Hero plus a list.
- Every row opens a detail sheet. Harel opens the app's details window.

## 6b. Ask Arnak on the phone (the AI assistant)
Research (Mobbin):
- Entry: the owner rejected both the floating button and a tab-bar slot. Of four mock-ups (a top bar, a corner button, a chip under the hero, a row in More) he picked **the small round button in the page corner**.
- Sheet: Origin, Neo, Binance AI.
- Greeting: Cleo, Gemini.
- Clean answers with follow-ups: Trust Wallet, Zip.
- Thinking state: Lloyds.
- Recent chats: Origin.

How it looks and works (≤640px only; the computer version is pixel-identical):
- **Entry:** `.m3-askbtn` is a 44px round glass button with the purple character, at the top-left corner of every phone page. It scrolls with the page. It shows only when Ask is available (`window.akApi.ready()`; ui/phone.js re-renders when `.ak-fab` stops being hidden). The old floating `.ak-fab` and the tab-bar `.ak-navask` are hidden on the phone.
- **Sheet:**
  - `.ak-panel` becomes a bottom sheet: top at 44px, a 28px top radius, background #121316, a purple glow at the top, and the page dimmed behind it (box-shadow).
  - It slides up when opened. A swipe down on the header closes it (ui/phone.js clicks `.ak-x`).
- **Home view (`hello()`):**
  - `window.m3AskHello()` (ui/phone.js) builds "היי <firstName>" plus one line from the real numbers: this month's card spending, % vs last month (green if less, red if more), the top category, and the next bill.
  - The suggestions are short pills from `window.m3AskSugs()`, which depend on the current page (summary, stocks, bank, year, subs, ins, pension).
  - "שיחות אחרונות" lists the last 5 chats, stored in ArnakState `ak.hist` (max 8: id, title, time, turns). Tapping one restores it, as text only (charts don't come back).
  - "+" starts a new chat and returns to this view.
- **Messages:**
  - Your question sits in a #2A2B31 bubble. The answer is clean full-width text with no bubble.
  - Charts and buttons from the tools stay in the answer.
  - A copy button follows each answer.
  - Follow-up questions (lines starting with `>>` in the answer) show as ↩ pills.
- **Thinking:** "חושב…" with dots. Every tool the AI actually runs adds a line, for example "מכין גרף", "מחפש חדשות עדכניות", "פותח עמוד באפליקציה". It pulses while running and turns into ✓ (or !) when done. Steps appear only when a tool really runs.
- **Input:** one floating rounded bar: text field, mic (when dictation is available), and a purple send button. Under it: "ארנק יכול לטעות. כדאי לבדוק מספרים חשובים."
- **Desktop:** the new pieces (`.ak-steps`, `.ak-acts`, `.ak-hist`, `.ak-hello`, `.ak-disc`) are `display:none` outside the phone media query.

The code for these pieces is in `app/styles/assistant.css` (phone block at the end) and `app/assistant/ask.js` (step lines, history, copy button, `hello()`).

## 7. Testing recipe
- To test Ask without Claude, add a fake `sample` to the injected `window.claude.use`. It should call one tool (`show_chart`) and return text with `>>` follow-up lines, so you can screenshot the button, home, thinking, answer and recent chats.
1. Copy the live files, inject fake or real sheet data before core/engine.js, and use Playwright at 390×844 (mobile, touch).
2. Screenshot each tab, a scrub, every sheet, and the More sheet.
3. Compare the desktop (1440×1000) before and after on every page. It must be identical, apart from the live status timestamp and the map animation.

## 8. Full code
The phone code lives in `app/styles/phone.css` and `app/ui/phone.js` (loaded at the end of `app/index.html`). It is not copied here, so it can never go out of date.

# What Arnak works with

## Devices
| Device | State |
|---|---|
| Windows, Chrome | installation and first setup worked on real Google |
| iPhone | the page opens from Safari and from the Home Screen, and an invented CSV file was imported. Excel there wasn't tried |
| Android, Mac, iPad, Firefox | not tried |

In the owner's own Sheet: no use without a connection, a letter in place of the logo on the iPhone's Home Screen, and a line of Google's above the page. Being signed in to several Google accounts can stop the page from opening.

## AI agents
| Agent | State |
|---|---|
| Claude | built and tested Arnak, and answered questions about invented data |
| Codex, Cursor, Gemini CLI | the skill's files install; none has done a whole setup or a change yet |
| Any AI as a guide through the ready-made Sheet | the guide is written; no AI has done a whole setup with it yet |
| ChatGPT and Gemini, to ask about the figures | not tried |

Arnak in the owner's own Sheet runs without any AI.

---

# 2026.12.5: many cards, accounts and providers

> File names below are those of that release. [Where each file is now](../tools/moved-files.json).

Based on the 2026.12.5 application release. Preserve your own rollback copy.

## What changed
| Area | Before | Now |
|---|---|---|
| Cards on the phone | tiles in one row, squeezed when there were many | one or two as before; three or more swipe, one at a time |
| Which cards show | only those in `cardOrder` | `cardOrder` first, then the other configured cards, then cards seen in purchases (on the phone, of the last 12 months). `hiddenCards` never. Ids may be text or numbers |
| Parts of the total | the Excellence rows were investments, every other row was pension | each Investments row goes to investments, bank or savings by its Type, then its name, or by `accounts` |
| A second account at Excellence (`Excellence 2`) | counted inside the main account, so its value and return were wrong. A row for a security the main account had sold vanished from the total | investments, by its own value, once. The main account doesn't move |
| Card bills in the bank account | matched parts of words, so a person's name could count as a card company | a company's full name, or a short name (מקס, כאל, ויזה, express) next to billing words only. `העברה למקס כהן` and `Pizza Express` are spending. Card fees are spending. `cardBills` adds more |
| Unknown income, empty portfolio | could show ₪0 or ₪1 | "—" |
| Long histories | 50,000 purchases froze the page for over a minute | the longest freeze is about a quarter of a second at 100,000. [Measurements](#speed) |
| An owner with little data | phone pages could stay blank | they load |
| Removed pages | came back with an upgrade | `removedPages` keeps them out everywhere |
| Own categories, bank and broker names | grey, and the example owner's names | a steady color each; `bankName`, `brokerName` |
| 641 to 1180 px | amounts, the gear and the eye could be out of sight | visible |

## Figures that may change on purpose
At the same moment and prices, **total worth must not change**. These can:
- Pension total and the three parts of the worth: a row can move between parts. The sum stays the same.
- Spending, what was left, and the year: when a bank line was wrongly read as a card bill, a card fee was left out, or a bill is now recognized.
- The main broker account and its return: when a second Excellence account was counted inside it. In that case total worth can also **rise**, by a row that used to vanish. That is the one exception to the rule above; name the row.
- Income: only from a number to "—", when nothing was ever recorded.

Trace each difference to its rows. Anything else is a fault.

## Settings
All optional, in the private `personal/settings.js`. Without them the usual rules apply. Examples are in [the template](../app/personal.example/settings.js).

| Key | Use |
|---|---|
| `cards`, `cardOrder` | pictures, names and order. A card without a picture gets a plain face |
| `hiddenCards` | cards left out on purpose. Their purchases still count in the totals |
| `accounts` | `{ 'name as written in Investments': 'bank' }`, or `invest`, or `pension`. It decides before the words do, also for `Excellence 2`. It can't move a holding of the main account (`Excellence · Name (SYMBOL)`, `Excellence · Cash`): the Ledger lists it, and it would count twice |
| `bankName`, `brokerName` | names of the bank and broker that are followed in detail |
| `cardBills` | more words that mark a card's monthly bill in the bank account |
| `removedPages` | pages this owner doesn't have. **Summary can't be listed**: it is the app's home page |

## What it does not do

[What works in the copied Sheet, and what is only for the older setup](extras.md). "Excellence", the Ledger and the Bank tab below belong to the older one.

- **Bank:** the Bank tab is one account. A second one writing there hides a balance. Others are rows in Investments, with a balance and no movements.
- **Broker:** units, cost, tax and returns follow one account. Its rows start with `Excellence`, and the statement reader knows only that broker. `brokerName` changes the name on the screen, nothing else. Others show their value.
- **CSV and Excel (`.xlsx`) files:** read by their headings, for owners of the [investment book](book.md), which a new installation has. Tested with invented files only. Old `.xls`, PDF, OFX, scans and photos can't be imported. For a PDF, the owner's own AI can [make a file for Import](agent/import-pdf.md), or add its lines to the Sheet if it can edit it ([bank and card](agent/add-rows.md), [investments](agent/add-investments.md)); both were tried with invented statements only, the second only with Claude and its Google Sheets connector. No broker is supported by name until a real export, with its details removed, was checked. Bank and card files are read too, also tested with invented files only: no bank or card is supported by name.
- **Second account at Excellence:** name its rows `Excellence 2` or `Excellence 2 · …`. Its trades and statements must stay out of the Ledger and out of the importer's folder.
- **Pension:** any number of funds from any company. The chart over time follows one fund, and its title and some details are written for Harel.
- **Insurance:** any number of policies from any company, as rows with a monthly price. Cover is not compared.
- **Daily net worth record** (`snapshot.gs`, unchanged): every row that doesn't start with `Excellence` is recorded under pension and savings, and a holding without an Investments row is left out although the day says "complete". The app doesn't read this record. [What would have to change](snapshot-alignment.md).
- **Assistant and a second Excellence account:** it isn't in the lists the assistant gets, so its answers leave it out.
- **Assistant** (only in a page inside Claude): it sends the whole purchase list. In 2026.12.5 and earlier it also contains facts about the example owner. See [upgrading](upgrading.md#financial-profile).
- **Live prices:** up to 199 symbols. More than 100,000 purchases are untested.

Several accounts in detail are [a separate future stage](accounts-proposal.md), not part of this version.

## For customized copies
| Files | What to carry over |
|---|---|
| `accounts.js` (new), `index.html`, `summary.js`, `m3.js` | go together: the three call `ArnakAccounts`, and `index.html` loads it before them. Leaving one out breaks the page or splits the figures |
| `index.html` (`mnFlows`, `portfolio`, `holdings`, `pension_rows`, `unusual`, `top_merchants`, `MN`, `mnPageGrid`) | sorting of accounts, card bills, speed, names, room for more bank accounts |
| `summary.js` (`month_cmp`, the parts of the worth, the desktop cards) | figures and cards. If Summary was moved, carry over the calculations and keep its place |
| `m3.js` (`cardsRow`), `m3.css` | the card row on the phone |
| `shim.js` | Live prices reads `A:I` in place of 20 rows; repeated work is remembered |
| `modules.js` | `removedPages`. A copy that deleted a page by hand can keep doing so |
| `arnak.css` (end of file) | widths between 641 and 1180 px |

## Speed
Invented data, middle of three runs, on a desktop computer (Core i7-8700, headless Chromium), in milliseconds. In every run the figures on the screen were compared with a separate recount of the raw rows: total worth, month, year, year by category, month by card.

| Purchases | Screen | Page loaded | Correct figures on screen | Longest freeze | A new purchase on screen | Its longest freeze |
|---|---|---|---|---|---|---|
| 10,000 | desktop | 143 | 285 | 91 | 89 | under 50 |
| | phone | 112 | 218 | 54 | 82 | under 50 |
| | phone, processor 4× slower | 615 | 1,217 | 358 | 331 | 208 |
| 50,000 | desktop | 212 | 422 | 158 | 170 | 122 |
| | phone | 190 | 365 | 123 | 161 | 111 |
| | phone, processor 4× slower | 1,227 | 2,136 | 705 | 698 | 578 |
| 100,000 | desktop | 321 | 627 | 252 | 279 | 220 |
| | phone | 304 | 574 | 219 | 264 | 208 |
| | phone, processor 4× slower | 1,811 | 3,268 | 1,266 | 1,268 | 1,148 |

**What this doesn't measure:** Google's and Claude's time. The rows are already on the computer and "arrive" after 20 to 30 ms. With 100,000 purchases the real sheet sends about 8 MB, which will take longer than everything above, and whether the connector sends that much in one answer is untested. "Phone" is a phone-sized page on a computer; the slowed processor is an estimate, not an iPhone. Times are for the first page (Summary), and freezes under 50 ms aren't recorded by the browser.

`node tests/scale.mjs time` repeats it. A figure that is late or wrong is a failure with its name.

## Tests
`tests/scale.mjs` with the four households in `tests/lib/profiles.mjs`. `tools/profile-check.mjs` is covered by its `logic` part.

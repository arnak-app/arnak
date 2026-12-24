# Extras: what works in your copy

Checked in the code of 2026.12.7. **The copied Sheet** is the [normal setup](../README.md#set-it-up). **The older setup** is a page inside Claude, with scripts and Claude tasks that were added to the Sheet by hand.

## Works in the copied Sheet
| What | How |
|---|---|
| Bank, card and broker files (CSV, Excel) | **Import** in Arnak. [Details](book.md#importing-files) |
| A PDF, scan or photo of a statement | Your own AI adds bank and card lines to the Sheet if it can edit it, and asks about unclear ones, or it makes a file for Import. [Details](agent/import-pdf.md) |
| Balances of accounts, savings, pension and loans | Type them in the first setup, or under **Next steps** on Summary |
| Subscriptions, insurance, upcoming payments | Type them in the Sheet: [below](#type-it-in-the-sheet) |
| Purchases and income without a file | Type them in the Sheet: [below](#type-it-in-the-sheet) |
| Watchlist | On a computer: Investments, **+**. Prices come from Google Finance |
| Comparing your investments with a fund | It needs past prices in the hidden tab `Prices`. [Details](book.md#returns) |
| Moving cards, the menu, hidden amounts, English or Hebrew | In Arnak: drag a card, or open Settings |
| Asking Claude about your figures | **Settings → Data & upkeep → Answers for Claude**. Off until you switch it on. [What it can see](ask.md) |

## Needs more setup
| What | What it takes |
|---|---|
| Stock alerts in Telegram | Not tried with a real Telegram message yet in a copied Sheet. The script `alerts.gs`, a Telegram bot of your own, and two more Google permissions: to connect to an outside service, and to run by itself. [Guide](telegram-alerts.md) · [עברית](telegram-alerts.he.md). Until then Settings shows **Not connected** |
| Purchases logged by the iPhone (Apple Pay) | Sending purchases this way is in daily use, and the setup was tried on an iPhone. Adding them to Arnak was tested with invented purchases. A Google Form of your own, and an automation on the iPhone that fills it in. No code and no new Google permission. Anyone who has the Form's link can fill it in, but not see anything. [Guide](iphone-shortcut.md) · [עברית](iphone-shortcut.he.md) |
| Map | Computer only. It isn't in the menu until it has a place: Arnak doesn't know where your shops are. Your AI adds your places [in your own files](agent/personalize.md) (`places` and `placeDefaults` in `settings.js`). |
| Your own cards, pages and colors | [The skill](../README.md#make-it-yours) and an AI that can write files. [Ideas](ideas.md) |

## Only for the older setup
Don't add the scripts in this table to a copied Sheet: they were made for tabs, permissions or a time zone that a new Arnak doesn't have.

| What | File |
|---|---|
| The assistant inside Arnak, with voice and news | only in a page inside Claude |
| Claude tasks: daily review, bank checks, pension reminder | [automations](automations.md) |
| [Bank tool](../bank-extension/README.md) | It reads the bank into a Claude chat. The tasks that write it to the Sheet are for the older setup |
| Card text messages logged by the iPhone | `sms-inbox.gs`, `sms-log.gs`. [How it was set up](older-sms-log.md) |
| Nightly copy of the Sheet | `backup.gs`. In a copied Sheet: [make a copy yourself](#keep-a-copy) |
| Daily record of net worth | `snapshot.gs`. Arnak doesn't show it |
| Market prices, holdings and Tel Aviv funds | `market.gs`, `holdings.gs`, `fund-prices.gs` |
| PDF statements of one Israeli broker | `pdf-text.gs`, `statement-parse.gs`, `statement-import.gs` |

## Type it in the Sheet
Arnak has no form for these. Open your Sheet, choose the tab, and add one row for each, right under the last one. Leave row 1 as it is. Arnak shows it the next time it reads the Sheet, within about ten minutes, or when you open it again.

| Tab | Fill in |
|---|---|
| **Subscriptions** | Service, Price, Billing (`Monthly` or `Yearly`), Next renewal, Per month, Status (`Active` or `Ended`). For a yearly one, divide the price by 12 for Per month |
| **Insurance** | Policy, Per month, Source, Updated |
| **Upcoming** | Date, What, Amount, In/Out (`Out` or `In`), Status (`Open`, later `Paid`) |
| **Transactions** | Date, Merchant, Amount, Category |
| **Income** | Date, From, Amount, Type |

- Amounts are in the currency you chose for Arnak, without a minus.
- Categories: Food & Drinks, Shopping, Subscriptions, Transport, Bills, Going out, Health, Studies, Travel, Hobbies, Investing, Other.
- **Don't type a purchase that also comes in with a bank or card file:** it could count twice. The same goes for income.
- A row in Subscriptions, Insurance or Upcoming is a reminder. It isn't counted as spending.

Your AI can prepare the rows for you to paste. It sees what you give it.

## Keep a copy
Arnak makes no copies by itself. In your Sheet: **File → Make a copy**, and keep it private. Do it before a large import or an update. To go back to an earlier state: **File → Version history**. That covers what is in the Sheet, not the settings of the script.

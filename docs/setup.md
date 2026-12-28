# Setting up your own Arnak

Arnak is a personal money app: spending, bank accounts, investments, a stock watchlist, pension and insurance. In English or Hebrew, with a separate phone layout.

All the data lives in **one Google Sheet** of your own. The app runs in one of two ways:
- **In that Sheet** (recommended): a small script in it serves a private page only you can open, on the computer and the phone. No AI subscription, no other host, no computer that stays on. An optional setting lets you [ask an AI about your figures](ask.md); it is off until you switch it on.
- **As a Claude artifact**: a private page hosted by Claude, which reads the Sheet through Claude's Google Sheets connector. It has an assistant inside the app, and it needs a Claude account.

**Already have an Arnak?** Don't set up a new one. Your AI [takes it over](agent/reconnect.md) with its Sheet, Drive folder and automations, and can then [upgrade](upgrading.md) it.

Two ways to start: copy the ready-made Sheet, below, or let an AI that can run programs [make the files](#from-the-files).

## Copy the ready-made Sheet

Once, on a computer. An AI can [guide you](agent/install.md) through the same steps.

More than one Google account signed in can stop the page from opening. Use a browser window with only the one you want: [how](agent/install-help.md#more-than-one-google-account).

First open the link to the Sheet and press **Make a copy**. The copy is yours, and only you can open it. Then seven steps, with the same numbers as in its first tab:

1. In the copy, open **Extensions → Apps Script**. A new browser tab opens.
2. Press **Deploy → New deployment**. The page is full of code; change nothing.
3. Press **Deploy**. Everything is already filled in; "Only myself" means that nobody else can open your Arnak.
4. Press **Authorize access** and choose your Google account. No small window? Allow pop-ups for the page.
5. Google warns that it hasn't reviewed the app. Continue only if you trust where you got the Sheet: **Advanced → Go to Arnak**.
6. Press **Allow**. If there are boxes, tick them all first. Arnak can use this Sheet and see your email address.
7. Open the link under **Web app**. This is your Arnak; bookmark it.

On your phone, open the same link with the same Google account, then **Share → Add to Home Screen**. Lost the link? In the Sheet's menu: **Arnak → Open Arnak** shows it, or **Extensions → Apps Script → Deploy → Manage deployments**. The same steps, with pictures, are in the Sheet's first tab. [Something doesn't open?](agent/install-help.md)

## From the files

For people who want to change how Arnak looks or works. It needs an AI that can run programs and write files on your computer. Two things are installed, one after the other: the **skill** (what your AI needs to know, and the clean app), then **your Arnak** in a folder of its own.

1. Install the skill, in a terminal with Node.js 22.20 or newer. For Claude Code: `npx -y skills add arnak-app/arnak -g -a claude-code -y`. Another AI: `codex`, `cursor` or `gemini-cli` in place of `claude-code`
2. Say: **Set up Arnak for me.** It asks your name, country and language, shows you the app with invented purchases, and then connects a Sheet of your own.

You sign in and approve permissions yourself.

**The rest of this page is reference.** An AI doing the setup uses it, and so does anyone who wants the optional parts.

## What you need
- A Google account for the Sheet, and a computer for the setup.
- To start from the files: an AI that can run programs and write files on your computer, and Node.js 22.20 or newer.
- For a page inside Claude only: a Claude account with artifacts and the **Google Sheets** connector turned on. Turn on **Parallel Search** too if you want the assistant to read news.
- Optional:
  - [optional bank extensions](../bank-extension/README.md) for checks against your real bank and card data
  - [extras](extras.md): what works in the copied Sheet, what needs more setup, and what is only for the older one

## 1. Create the Google Sheet
`node tools/arnak.mjs new` makes the file `Arnak Sheet.xlsx` with every tab the app reads. Open it as a Google Sheet; nothing has to be typed by hand. Tabs you don't need at first are hidden (**View → Hidden sheets**). The tabs are described in [starter/sheet.json](../starter/sheet.json). Tabs of scripts that aren't in it are made by the script or by hand when you switch it on.

What each tab holds. Row 1 is the header; the app reads by column position, except in the tabs of the investment book. The Hebrew installations of earlier releases write `(₪)` in their headings; that is the same.

| Tab | Columns |
|---|---|
| Transactions | Date \| Merchant \| What \| Amount (₪) \| Category \| Source \| Card \| Flag \| Month (I1 holds one ARRAYFORMULA that fills the month; never write to column I) \| Ref (Isracard transaction id written by the bank checks) \| Source id (message id written by the SMS script) |
| Income | Date \| From \| Amount (₪) \| Type (Reserve duty / Salary / Scholarship / Refund / Other) \| Note |
| Bank | Date \| Time \| What \| Amount (₪) \| In/Out \| Balance after (₪) \| Source \| Note |
| Upcoming | Date \| What \| Amount (₪) \| In/Out \| Source \| Status (Open/Paid/Received) \| Note |
| Subscriptions | Service \| Price (₪) \| Billing (Weekly, Monthly, Quarterly, Yearly, or words such as Every 6 months) \| Next renewal \| Per month (₪) (formula) \| Status (Active, Family plan, Included, Free, Ended) \| Note |
| Insurance | Policy \| Per month \| Source \| Updated \| Note |
| Investments | Account \| Type \| Holding \| Value (₪) \| Updated \| Note \| Cost (₪). One row per account. Type decides the part it counts in: `Bank account` or `Deposit`, `Brokerage account`, `Pension fund`, `Kupat gemel`, `Keren hishtalmut` (Hebrew works too). Only one bank account may use the Bank tab; the others go here |
| Live prices | holdings with units and prices (GOOGLEFINANCE), plus settings rows (USD/ILS, last report date and so on) |
| Accounts, Activity, Positions, Securities, Rates, Prices, Debts, Imports | only with the [investment book](book.md#the-tabs) |
| Ledger, Statements, Statement positions | created and filled by `apps-script/statement-import.gs` (see `automations.md`) |
| Holdings | Optional registry read at A:H. Code, symbol, name, type, currency and price source are populated by [holdings.gs](../apps-script/holdings.gs). Follow [Stage B](stage-b.md) before enabling automatic updates. |
| Market data | Date + one column of daily closes per symbol; live cells in P:S. Filled by `apps-script/market.gs` |
| Fund prices (optional) | Date \| Symbol \| Price (agorot) \| Index \| Status \| Source \| Note; live cells in I:O. Created by `setupFundPrices()`. Only for comparing with a TA-125 fund |
| Earlier history | Date \| Amount ₪ \| Confidence \| What \| Source. Deposits from before the first statement |
| Lots | Date \| Holding \| Action (buy/sell/transfer in) \| Units \| Price \| Currency \| Total ₪ \| Total $ |
| Portfolio history | Date \| Value |
| Price history | daily closes from GOOGLEFINANCE |
| Pension history | Date \| Value \| Deposited \| Source |
| SMS inbox | Timestamp \| sms \| Processed (fed by the iPhone Shortcut) |
| Watchlist | A:AA. The app writes the row and its GOOGLEFINANCE formulas when you add a symbol |
| Watchlist chart | A1 = symbol (written by the app), A3 = 2-year history formula |
| Alert settings | A1:C5: Setting \| Value \| Note. Near SMA % (3), Stop ATR multiple (1.5), Paused (FALSE), Lists (all) |
| Health | Key \| Name \| Last attempt \| Last finished \| Last success \| Status \| Error \| Expected every (hours) \| Note. Format as plain text. Rows: `quick_log` (14), `daily_review` (26), `nw_snapshot` (26). The automations fill it; the app reads it for the data-health view |
| Net worth history | Snapshot date \| Taken at \| Component \| Group \| Value (₪) \| Status \| As of \| Source \| Note. Filled daily by `apps-script/snapshot.gs` |

See the [field guide](guide.md) for related topics.

Categories used everywhere: Food & Drinks, Shopping, Subscriptions, Transport, Bills, Going out, Health, Studies, Travel, Hobbies, Investing, Other. A row whose Card is "Not mine" is hidden by the app. That is how duplicates and other people's purchases are removed without deleting rows.

## 2. Fill in your personal settings
`node tools/arnak.mjs new` writes `app/personal/settings.js`, and `connect` fills in the Sheet. To do it by hand or change it later:
1. Copy the folder `app/personal.example/` to `app/personal/` and fill in `settings.js`. Outside Israel, also set `region` there.
2. Fill in your name, email, the sheet ID (the long code in the sheet's URL between `/d/` and `/edit`), your cards, and the AI assistant's background notes.
3. Keep `personal/settings.js` ignored and review [owner-specific rules](owners.md#what-belongs-where), especially the sample tuition exclusion and private images.

Start page, menu, hidden amounts, the preferred comparison fund and the costs used for comparing funds are chosen in the app itself (the gear, or "הגדרות" under "עוד" on the phone). They save by themselves: in a hidden tab of your Sheet, or, for a page inside Claude, per Claude user. Not in this file. `compare` in `personal/settings.js` still works as the starting point for those costs.

## 3. Create the artifact
Only for a page inside Claude. For the page in your own Sheet, see [the steps](#copy-the-ready-made-sheet).

`node tools/arnak.mjs page FOLDER` lists the files and the permissions of a basic installation.
1. In Claude, ask: "create an artifact from these files" and give it everything in `app/` (including your `personal/`, without `personal.example/`).
2. The artifact needs these capabilities:
   - `db`
   - `user`
   - `sample` (with images)
   - `mcp`, with Google Sheets (`get_values`, `update_values`, and `append_values` for imports)
   - optional: `dictation` (speaking to the assistant), `desktop` (installing it as an app), and in `mcp` also Parallel Search (`web_search`, `web_fetch`) for the assistant's news
3. Open it. The first time, Claude asks you to allow the Google Sheets connector for the page.

## 4. Keep the sheet current

> **For the older setup, a page inside Claude**, together with the two parts below it (TA-125 and Excellence). In the copied Sheet, don't add these scripts: [what works there](extras.md).

- **Optional bank tools.** Keep existing imports and customizations. Use [Arnak Bank](../bank-extension/standard/README.md) for Hapoalim, Isracard and Amex. [Extra Banks](../bank-extension/extra-banks/README.md) covers the additional providers it lists. Only when the owner asks, and after [the notice](../bank-extension/README.md). Ask for provider names only. Get approval before installation or fetching. Leave unsupported providers manual and verify duplicates before changing any automation.

Arnak reads financial records from the Sheet. Set up only the sources you use.

- **Purchases** — The [iPhone Shortcut](iphone-shortcut.md) sends SMS and Apple Pay messages to the inbox. Apps Script logs purchases. The nightly Claude review handles exceptions and receipts.
- **Bank and card checks** — The [bank extension](../bank-extension/) supports the weekly and monthly Claude checks. See [automations](automations.md) for setup.
- **Pension and other providers** — Update these separately. The PDF importer below understands the supported Excellence statement format only.

### Compare with the TA-125 index (optional)

Needs the daily [market prices](automations.md#market-prices-apps-script) script.

1. Add [fund-prices.gs](../apps-script/fund-prices.gs) to the same Apps Script project and use the current [market.gs](../apps-script/market.gs). There is no extra timer.
2. Run `setupFundPrices()` once. It creates the **Fund prices** tab. After a minute, L2:O2 should show a price and a date for the fund and for the index.
3. The comparison covers only dates that have a price. For earlier dates, paste Date, `TA125`, price in agorot and index value into A:D and leave Status empty. For days without an index value, type `ok` in Status only if the price comes from the exchange itself. Then run `checkFundHistory()` and look at the rows it refused.
4. The next morning, check the `fund_prices` row in Health and that ת״א 125 is offered under השקעות → השוואה.

Skip this section and the app simply doesn't offer that fund. How prices are checked: [TA-125](stage-d.md#ta-125).

### Set up Excellence PDF imports

**Who does what?** You or an optional email rule place the original PDF in Drive. Google Apps Script reads it and checks it against prior records. You review the result in Sheets. No scheduled Claude task is needed for this import.

1. In your own Google Drive, create one private folder named `דוחות Excellence`. Put your earliest available statement directly inside it. Use one brokerage account per setup. Keep reports and account IDs out of GitHub.
2. In your own tracking Sheet, open **Extensions → Apps Script**. Add [pdf-text.gs](../apps-script/pdf-text.gs), [statement-parse.gs](../apps-script/statement-parse.gs) and [statement-import.gs](../apps-script/statement-import.gs) to that same project. Create the Health tab as described above to see run status.
3. Run `setupStatements()` once and review Google's permission request. Setup remembers the folder and account in Script Properties and schedules `importStatements` daily around 06:20 Israel time. Check that `ST_FOLDER_ID` and `ST_ACCOUNT` match your own folder and account, and keep `ST_MODE` set to `review`.
4. Run `importStatements()` once or wait for the timer. The script creates **Statements**, **Ledger** and **Statement positions**. Check the period, total and Reason in Statements. A first report with a nonzero opening balance may need earlier statements.
5. For a correct `ready for approval` row, type `approve` in **Action** (column D). Run `importStatements()` again or wait until the next morning. Confirm the status changes to `imported` and compare the holdings and cash against the PDF. Add the remaining statements in chronological order. See [market prices and holdings](automations.md#market-prices-apps-script) for the separate dashboard refresh.

**Future reports.** Download each original statement from your broker into the same folder. If you receive an actual PDF attachment, an existing Gmail-to-Drive agent can save it there instead. Verify the destination folder ID and test that the PDF arrives. Email links, subfolders and Excel exports are outside this scan. Use one delivery method and let the importer write the Ledger. Asking another agent to enter the same trades manually risks duplicates.

**Troubleshooting.** Check the `statements` row in Health for the last run and Statements for individual results. `no-change` means the scan found no new work. `missing` indicates a period gap. For `quarantined`, read Reason and investigate the mismatch before taking action. An identical imported report is skipped. Review any corrected edition carefully before approving it. The original PDFs stay in Drive. See [importer details](automations.md#statement-importer-apps-script).

## Updating an existing install

The file names in these older steps are those of their release. [Where each file is now](../tools/moved-files.json). For a customized copy use [the upgrade guide](agent/upgrade.md).
Use [the upgrade guide](upgrading.md) first. The checklist below assumes a verified Stage C baseline, completed staging, backups and deployment approval. For customized copies publish only the reviewed private merge.

**To 2026.12.9 (from 2026.12.8):** app files, and for the copied Sheet a new script: replace it, then **Deploy → Manage deployments → Edit → New version**. No new tab or permission. Totals can change: [what to compare](upgrading.md#3-plan-dependencies-in-order).

**To 2026.12.8 (from 2026.12.7):** app files only, no new tab or permission. The older setup: choosing files in the app is off unless `fileImport: true` is in `personal/settings.js`.

**To 2026.12.7 (from 2026.12.6):** app files only, no new tab or permission.

**To 2026.12.6 (from 2026.12.5 or earlier):** files moved into folders and private choices live in `personal/`, so don't copy file by file. Follow [the upgrade guide](agent/upgrade.md); [what to look at first](upgrading.md#coming-from-2026125-or-earlier).

**To 2026.12.5 (from 2026.12.4):**
1. Note your artifact's current version, and write down total worth, its three parts, the pension total and this month's spending and income.
2. Publish the reviewed changed files in `app/` and the new `accounts.js` together: `index.html` loads it, and three files call it. Leave your own `personal.js` as it is; every new key is optional.
3. Nothing changes in the Sheet, the scripts, permissions or saved choices.
4. Compare the figures you wrote down. Total worth must be equal, unless a second Excellence account was missing before. [Which others may change, and why](compatibility.md#figures-that-may-change-on-purpose). Check the cards on the phone: one that was missing from `cardOrder` shows now, unless it is in `hiddenCards`.

**To 2026.12.4 (from Stage D):**
1. Note your artifact's current version, so you can go back.
2. Publish the reviewed changed files in `app/` and the two new ones, `alerts.js` and `alerts.css`. `index.html` loads both and holds the bell's markup, so the three go together. Leave your own `personal.js` as it is.
3. Nothing changes in the Sheet, the scripts, permissions or saved choices. Alerts you hid stay hidden.
4. Check the bell on both sizes, the comparison chart with a finger, and the summary: a running month now says which days it is compared with. [What moved and why](release-2026.12.4.md).

**To the version with the settings window (Stage D):**
1. Note your artifact's current version, so you can go back.
2. Publish every reviewed changed file in `app/` and the new ones: `modules.js`, `settings.js`, `settings-ui.js`, `nav-ui.js`, `version.js`, `settings.css`. Leave your own `personal.js` as it is.
3. No tab has to change. Saved layouts, dismissed alerts, hidden amounts and the chosen look carry over. No new permission or capability is needed.
4. Check that the gear opens the settings, that your card layouts are as you left them, and that a choice made on one device appears on another. Open הגדרות → התראות בטלגרם and check that it shows the values of the `Alert settings` tab (B2:B5); if it says it couldn't read them, check the tab's name. The "shadcn" switch is gone; whoever had it on keeps that look until they reset the general settings.
5. Optional: [TA-125](#compare-with-the-ta-125-index-optional).

## Supported providers
The app has built-in support for these Israeli providers. These are the scheduled checks and the statement reader, not file import: for [files](book.md#importing-files) no company is supported by name yet. Any other bank, card, broker, pension or insurance company works as rows with a value or a monthly price ([what that covers](compatibility.md#what-it-does-not-do)). Special features would need code changes:
- Bank Hapoalim
- Isracard / American Express
- the Excellence brokerage
- Harel and Menora pension funds

Holdings are built dynamically. A new provider may still need a matching importer and price source. Check [investment performance](stage-c.md) for the data needed for comparisons. Leave unsupported features disconnected. One brokerage account per setup; what adding a page, an account or a provider takes is in [extending Arnak](stage-d.md#extending).

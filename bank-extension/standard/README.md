# Arnak Bank: local bank scraper extension

> This tool is optional and unofficial. It signs in to your bank with your own login details and sends your transactions to Claude. Read the code and your bank's rules before deciding. You use it at your own responsibility. [Full notice](../README.md)

A Claude Desktop extension that runs **on your own computer** (Mac or Windows). It logs in to Bank Hapoalim, Isracard and American Express in a hidden Google Chrome window and returns your transactions and bank balance to Claude. The weekly and monthly bank checks (`docs/automations.md`) use it to compare the real data with the sheet.

**Read-only:** it cannot move money or change anything.

It is based on [mottibec/israeli-bank-mcp](https://github.com/mottibec/israeli-bank-mcp) (MIT), reviewed and trimmed, and uses [eshaham/israeli-bank-scrapers](https://github.com/eshaham/israeli-bank-scrapers). Automated logins are not officially supported by the bank or the card company, and may stop working when their sites change.

## Privacy by design
- Logins live only in the Claude app's extension settings, stored as sensitive fields. They are never passed through the chat and never committed here.
- Error messages are scrubbed of any login value before they reach Claude.
- Account numbers are cut to their last 4 digits, and ID-like numbers (7+ digits) in transfer notes are hidden.
- It uses the Chrome already installed on your computer. Nothing is downloaded while it runs.

## Tools
| Tool | Input | Returns |
|---|---|---|
| `list-accounts` | — | for hapoalim, isracard and amex: whether the login is filled in (`ready`), never the login itself |
| `fetch-transactions` | `account` (`hapoalim` \| `isracard` \| `amex`), `since` (`YYYY-MM-DD`, default 30 days ago, at most one year back) | per account: last 4 digits, balance, and transactions (date, charged date, description, amount, original amount and currency, installment, status, memo) |

A fetch takes 20–90 seconds. Errors come back as short codes: `NOT_SET_UP`, `NO_CHROME`, `BAD_DATE`, a login error type, or `SCRAPER_ERROR`.

## Files
- `manifest.json`: the extension's description and its settings fields
- `package.json`: the three libraries it needs (pinned versions)
- `server/index.js`: the whole server, about 100 lines

## Build and install
You need Node.js 18 or newer and Google Chrome.

```bash
cd bank-extension/standard
PUPPETEER_SKIP_DOWNLOAD=1 npm install --omit=dev   # downloads the libraries into node_modules (not committed)
npx @anthropic-ai/mcpb pack                        # creates standard.mcpb
```

1. Double-click the `.mcpb` file, or in Claude Desktop open **Settings → Extensions** and install it from there.
2. Open **Settings → Extensions → Arnak Bank → Configure** and fill in:
   - **Hapoalim:** user code and password
   - **Isracard:** ID number, the 6 card digits the site asks for, and password
   - **American Express** (optional): leave empty to reuse the Isracard login, since both share one account on Isracard's site. Fill in the Amex 6 digits only if Amex rejects it.
   - **Chrome location** (optional): found automatically on Mac and Windows.
3. In a Claude chat ask: "Use Arnak Bank to list my accounts". The accounts you filled in should show `ready: true`.
4. Create the bank-check scheduled tasks from `docs/automations.md`, and turn on **Require this computer** for them in the Claude desktop app.

## Keeping it current
The bank sites change. When fetches start failing:
1. Check the [israeli-bank-scrapers releases](https://github.com/eshaham/israeli-bank-scrapers/releases) for a fix to your bank.
2. Raise the version in `package.json`.
3. Rebuild and reinstall.

This build pins 6.13.0. As of December 2026, the later releases (6.13.1–6.13.3) only fix Max and Mizrahi and update dependencies.

## Transaction references (v1.2.0)
Each transaction now has `ref`: a 12-character hash of source + account + the bank's own transaction id (Isracard voucher number, Hapoalim reference number). Raw ids never leave the computer. Before the bank checks rely on it, verify on real data: fetch a year twice, and check that every `ref` is unique within its source and account and identical across both fetches. Rows without an id get `ref: null` and are matched the old way.

**Verified 2026-12-21 (50 days of real data, results not stored):** Isracard refs are unique per transaction and identical across separate logins, so they can be relied on (Isracard dates come back one day earlier than the SMS date: match with ±1 day). Hapoalim refs are **not** unique: the bank reuses one reference per payer/payee (e.g. every National Insurance payment, every card bill), so for Hapoalim keep matching by date + amount + description.

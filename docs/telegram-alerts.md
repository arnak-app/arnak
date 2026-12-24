# Telegram stock alerts (free, no AI)

A small Google Apps Script, attached to the Money Tracker sheet, checks the Watchlist every hour. It sends you a Telegram message when a stock reaches your entry rule. The app's watchlist shows the same rule as an orange flag.

## The rule
For each stock in the lists you chose (Alert settings → Lists), using the 150-day simple moving average (SMA 150) and ATR 14 that the Watchlist tab already calculates:
- **near** 🟡: the price is under the SMA 150 and within the "Near SMA %" from it
- **cross** 🟢: the price is at or above the SMA 150, after yesterday's close was below it

The message includes:
- 🎯 Entry: the SMA 150
- 🛑 Stop: SMA 150 − (Stop ATR multiple × ATR 14), with the % distance
- 📈 / 📉: whether the SMA is rising or falling compared with a month ago

Each stock is sent at most once a day, and only when its state changes. "Paused = TRUE" in Alert settings stops everything. In the app these values are under הגדרות → התראות בטלגרם; each choice is saved to its own cell at once.

## Setup
1. **Create a bot**:
   - In Telegram, talk to **@BotFather** → `/newbot` → follow the steps.
   - Copy the **token** it gives you. Treat it like a password: never put it in GitHub.
2. **Get your chat id**: send any message to your new bot, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser and find `"chat":{"id":…}`.
3. **Add the script**:
   - In the sheet: **Extensions → Apps Script → +** (new file).
   - Paste `apps-script/alerts.gs`.
4. **Script Properties** (Project Settings):
   - `TELEGRAM_TOKEN` = the token
   - `TELEGRAM_CHAT` = your chat id
5. **Run `testAlert` once** from the editor. Google asks for permissions, then you get one "🧪 TEST" message.
6. **Run `setup` once.** It creates the hourly trigger that runs `checkSma`.

Don't run `checkSma` by hand unless you're fine receiving real alerts.

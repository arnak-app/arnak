# Stock alerts in Telegram

[עברית](telegram-alerts.he.md)

Optional and free. Arnak checks the stocks on your watchlist every hour, and your own Telegram bot sends you a message when one comes near its 150-day average price or crosses above it. No AI is involved.

**Not financial advice.** A message says that a price reached a line. It doesn't say what to do. You use it at your own responsibility.

> **Tested so far:** the script, with invented stocks and a stand-in for Telegram, and the figures it reads, in a real Google Sheet. The rule that decides when to write to you is the one already in daily use. What nobody has tried yet is this new way of connecting a bot, with a real message in Telegram.

**You need:** your Arnak Sheet, a computer, Telegram on your phone, and about 15 minutes.

**The easy way: ask your AI.** Paste this: "Help me set up Telegram alerts in Arnak. Follow this guide: https://github.com/arnak-app/arnak/blob/main/docs/agent/extras.md". It does the steps on the computer, or tells you where to click. It doesn't need your token, so never paste the token into a chat.

## Set it up

### 1. Make your bot
1. In Telegram, search for **@BotFather**, the one with the blue check mark, and press **Start**.
2. Send `/newbot`. Choose any name, then a username that ends in `bot`.
3. BotFather answers with a **token**, a long line such as `123456789:ABC…`. It works like a password. Leave it in Telegram for now.

### 2. Add the script to your Sheet
1. On the computer, open your Arnak Sheet, then **Extensions → Apps Script**. Always open it this way: the windows in part 4 don't appear otherwise.
2. Next to **Files**, press **+ → Script** and name it `alerts`.
3. Open [alerts.gs](https://github.com/arnak-app/arnak/blob/main/apps-script/alerts.gs) and press **Copy raw file**, the two small squares above the code.
4. Back in the new file, delete what is there, paste, and save with **Ctrl+S** (Mac: **⌘S**).

Leave the other files as they are.

### 3. Let the script reach Telegram
Your copied Arnak may only use its own Sheet and see your email address. Alerts need two more permissions: to **connect to an outside service** (Telegram), and to **run by itself** every hour.

1. Press the gear, **Project Settings**, and tick **Show "appsscript.json" manifest file in editor**.
2. Go back to the editor (**< >**) and open `appsscript.json`.
3. Find the line `"oauthScopes": [` and paste these two lines right under it:
   ```
   "https://www.googleapis.com/auth/script.external_request",
   "https://www.googleapis.com/auth/script.scriptapp",
   ```
4. Save.

No line with `oauthScopes`? Then you have an older setup, and Google works this out by itself. Skip this part.

### 4. Connect
1. Open the file `alerts`. At the top, choose **connectTelegram** in the list of functions and press **Run**.
2. Google asks for permission. Choose your account, then **Advanced → Go to Arnak**, and allow. Continue only if you trust the code you pasted.
3. **Go to the browser tab with your Sheet.** A window waits there. Paste the token and press **OK**.
4. The window shows a number. In Telegram, open your new bot, press **Start** and send it that number. Then press **OK** in the Sheet.

A test message arrives in Telegram, and the window says **Connected**. From now on Arnak checks every hour, also when your computer is off. You don't need to deploy anything again.

## Choose your stocks and rules
- **Stocks:** in Arnak on a computer, **Investments → +** adds a stock to the watchlist.
- **Rules:** **Settings → Telegram alerts**. Choose the lists, how near is near, and the stop distance, or switch **Send alerts** off.

## What a message says

| In the message | What it means |
|---|---|
| 🟡 near SMA 150 | The price is under the average of the last 150 trading days, and close to it: within 3% unless you change that |
| 🟢 crossed above SMA 150 | The price is at the average or above it, after closing below it the day before |
| 🎯 Entry | The 150-day average itself |
| 🛑 Stop | The average minus 1.5 times the stock's usual daily movement (ATR). You can change the 1.5 |
| 📈 📉 | The average is higher or lower than a month ago |

A stock is sent at most once a day. No message can simply mean that no stock reached a line. Prices come from Google Finance and can be late or missing, so a move can be missed.

## What Telegram sees
Stock names, prices and the lines above. Never how much you own, your balances or your purchases.

## Something isn't right?

| What you see | What to do |
|---|---|
| Nothing happens after **Run** | Look at the browser tab with your Sheet: the window is there |
| "Open your Sheet, choose Extensions, Apps Script there…" | Close the script tab and open it from the Sheet |
| "Telegram does not know this token" | Copy the whole token from BotFather again |
| "The number has not arrived yet" | Send the number to **your** bot, not to BotFather, then press **OK** |
| You don't have permission to call `UrlFetchApp` or `ScriptApp` | Part 3 is missing, or wasn't saved |
| Someone saw your token | Send BotFather `/revoke`, choose the bot, and run **connectTelegram** with the new token |
| You want another test | Run **testAlert** |

## Turn it off
- **For a while:** **Settings → Telegram alerts**, switch **Send alerts** off.
- **For good:** run **disconnectTelegram**. It stops the hourly check and forgets the token and the chat. Then you can delete the file `alerts` and the two lines from part 3. To delete the bot too, send BotFather `/deletebot`.

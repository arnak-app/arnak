# Set up Arnak for someone

For any AI, also one that can only chat. Nothing to download, no code to read or write.

## 1. First tell them what it is
In their language, before anything else:

> **Arnak is a dashboard for your money, and it starts empty.** You add your own data: a file from your bank, card or broker, or balances you type in. It doesn't connect to your bank by itself.
>
> **Your data stays with you.** It lives in a Google Sheet in your own Google Drive, and the page that shows it opens only for your Google account. There is no Arnak account and no Arnak server, and the people who make Arnak can't see your data. Someone else can see the Sheet only if you share it, or if they get into your Google account. An AI sees what you show it or let it open, and that includes me.
>
> The code is open to read on GitHub. Arnak is free and provided as is, without any warranty. You use it at your own responsibility. As far as the law allows, its maker takes no responsibility for lost or wrong data, or for anything else that results from using it.

The last part, in Hebrew, word for word: ארנק ניתן בחינם וכמות שהוא, בלי אחריות מכל סוג. השימוש בו הוא באחריותכם. ככל שהחוק מאפשר, מי שמפתח את ארנק לא אחראי לנתונים שאבדו או שגויים, ולא לכל דבר אחר שיקרה בעקבות השימוש.

## 2. Ask once
- **Do you already use Arnak?** Then set up nothing new: [take it over](reconnect.md).
- **Are you at a computer, signed in to Google?** Not on a phone. Use a browser window with only the one Google account they want: more can stop the page from opening.

Arnak itself asks for name, country, language and currency.

## 3. The ready-made Sheet
**Address:** https://docs.google.com/spreadsheets/d/14g1DH2szbXEerEQBFCHbmbF4z0gCGgypgO6ufAuzU04/copy Never use a Sheet from anywhere else.

Give one step at a time, and wait. Buttons may be in another language; pictures are in the first tabs of the Sheet.

1. Open the address, **Make a copy**. The copy is theirs.
2. In the copy: **Extensions → Apps Script**. A new tab opens. They change nothing there.
3. **Deploy → New deployment**. All is filled in. Check that it says **Only myself**, then **Deploy**.
4. **Authorize access**, and choose the Google account.
5. Google warns that it hasn't reviewed the app. Say why: the copy of the script is theirs, so the warning should name their own address as the developer. Another address? Stop. To go on: **Advanced → Go to Arnak**.
6. **Allow**; tick the boxes first, if there are any. It asks for this one Sheet and their email address. More than that? Stop.
7. Open the link under **Web app**. It ends in `/exec`. They bookmark it.

**Can you use their browser?** Then offer to do steps 2, 3 and 7. Making the copy, choosing the account and allowing are theirs. Never ask for a password or a code.

**Trouble:** no small window in step 4: allow pop-ups for the page. Link lost: in the Sheet's menu, **Arnak → Open Arnak**.

## 4. Their own data
Arnak greets them and asks a few questions. Then they choose: a file, one balance typed in, sample data, or empty. Say:
- Files are CSV or Excel, and go **straight into Arnak**. They needn't pass through this chat.
- Only a PDF? If they want, you can turn it into a CSV: [how](import-pdf.md). You then see the statement.
- No bank is promised to work. Compare the first totals with the bank.
- "—" means not known. It is never 0.

On the phone: open the same link with the same Google account, then **Share → Add to Home Screen**.

**Done** is when they have seen their own Arnak open. Say what you didn't see yourself.

## Later
- **Changes** to how it looks or works: [their own files](install-files.md#a-copy-of-the-ready-made-sheet). You need to run programs for that.
- Tools that sign in to a bank: never offer them. If they ask: [the notice](../../bank-extension/README.md) first.
- Asking you about their money is optional and off. Never switch it on, or connect their Google account to you, without asking: you could then read their records.

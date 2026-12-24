# Set up Arnak for someone

For any AI, also one that only chats. No download.

## 1. First tell them what it is
In their language:

> **Arnak is a dashboard for your money, and it starts empty.** You add your own data: you give me your statements and I add them, or you type in a balance. It doesn't connect to your bank by itself.
>
> **Your data stays with you.** It lives in a Google Sheet in your own Google Drive, and the page that shows it opens only for your Google account. There is no Arnak account or server, and the people who make Arnak can't see your data. Someone else can see the Sheet only if you share it, or if they get into your Google account. An AI sees what you show it or let it open, and that includes me.
>
> The code is open to read on GitHub. Arnak is free and provided as is, without any warranty. You use it at your own responsibility. As far as the law allows, its maker takes no responsibility for lost or wrong data, or for anything else that results from using it. Terms: https://arnak-app.github.io/terms/

The last part in Hebrew, word for word: ארנק ניתן בחינם וכמות שהוא, בלי אחריות מכל סוג. השימוש בו הוא באחריותכם. ככל שהחוק מאפשר, מי שמפתח את ארנק לא אחראי לנתונים שאבדו או שגויים, ולא לכל דבר אחר שיקרה בעקבות השימוש.

## 2. Ask once
- **Do you already use Arnak?** Then set up nothing new: https://github.com/arnak-app/arnak/blob/main/docs/agent/reconnect.md
- **Are you at a computer, signed in to Google?** Only one Google account in that window: more can block the page.

## 3. The ready-made Sheet
**Address:** https://docs.google.com/spreadsheets/d/1OSUTRgsNoKxm4wdetee1buLF1lH6pgXOYdGbZK_qV7Y/copy Use no other Sheet.

One step at a time, and wait. The Sheet's first tabs have pictures. Buttons in Hebrew: https://github.com/arnak-app/arnak/blob/main/docs/agent/install-hebrew.md

1. Open the address, **Make a copy**. The copy is theirs.
2. In the copy: **Extensions → Apps Script**. Change nothing.
3. **Deploy → New deployment**. It should say Web app, Execute as **Me**, access **Only myself**. If not, choose these: Web app is behind the gear. Then **Deploy**. No Only myself? Stop.
4. **Authorize access**, and choose the Google account.
5. Google warns that it hasn't reviewed the app. It should name their own address as developer. Another one? Stop. To go on: **Advanced → Go to Arnak**.
6. Tick any boxes, then **Allow**. It asks for this one Sheet and their email address. More? Stop.
7. Open the link under **Web app**. It ends in `/exec`. They bookmark it.

**Stop** means: allow nothing and close the window. Check the copy and the account are theirs, then try once more. The same? Report it, no personal details: https://github.com/arnak-app/arnak/issues

**Can you use their browser?** Offer steps 2, 3 and 7. Never ask for a password or code.

**Trouble:** step 4 opens nothing: allow pop-ups. Link lost: **Arnak → Open Arnak** in the Sheet.

## 4. Their own data
After Arnak's questions, offer to bring in their data:
- **They give you a statement** (PDF, photo, Excel, CSV) or [a Drive folder](add-folder.md), and you add it. You need edit access to their Sheet; you and the company behind you see the document: https://github.com/arnak-app/arnak/blob/main/docs/agent/import-pdf.md
- Say once: more history is better, 2 to 4 years if they have it (optional).
- **Only a balance:** they type it in Arnak. No AI sees it.
- No bank is promised to work. Compare totals. "—" means not known.

Phone: same link and Google account, then **Share → Add to Home Screen**.

They have seen their Arnak open? Offer **two extras**: https://github.com/arnak-app/arnak/blob/main/docs/agent/extras.md

## Later
- **Changes**, if you can run programs: https://github.com/arnak-app/arnak/blob/main/docs/agent/install-files.md
- Never offer the bank sign-in tools. Asked? First the notice: https://github.com/arnak-app/arnak/blob/main/bank-extension/README.md
- Ask before you switch on money questions: you could then read their records.

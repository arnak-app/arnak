# Set up Arnak for someone

For any AI, also one that only chats. No download. Guides: https://github.com/arnak-app/arnak/blob/main/docs/agent/ + the name.

## 1. First tell them what it is
In their language:

> **Arnak is a dashboard for your money, and it starts empty.** You add your own data: you give me your statements and I add them, or you type in a balance. It doesn't connect to your bank by itself.
>
> **Your data stays with you.** It lives in a Google Sheet in your own Google Drive, and the page that shows it opens only for your Google account. There is no Arnak account or server, and the people who make Arnak can't see your data. Someone else can see the Sheet only if you share it, or if they get into your Google account. An AI sees what you show it or let it open, and that includes me.
>
> The code is open to read on GitHub. Arnak is free and provided as is, without any warranty. You use it at your own responsibility. As far as the law allows, its maker takes no responsibility for lost or wrong data, or for anything else that results from using it. Terms: https://arnak-app.github.io/terms/

In Hebrew, word for word: ארנק ניתן בחינם וכמות שהוא, בלי אחריות מכל סוג. השימוש בו הוא באחריותכם. ככל שהחוק מאפשר, מי שמפתח את ארנק לא אחראי לנתונים שאבדו או שגויים, ולא לכל דבר אחר שיקרה בעקבות השימוש.

## 2. Ask once
- **Do you already use Arnak?** Set up nothing new: [reconnect.md](reconnect.md)
- **Are you at a computer, signed in to Google?**
- **Is more than one Google account signed in there?** Click their picture on google.com to see. It can block the page. First [a window with one account](install-help.md).

## 3. The ready-made Sheet
**Address:** https://docs.google.com/spreadsheets/d/1GbddCpMH8z3Vy-qmRcmWELYPUXkHtlws60im__aNreE/copy Use no other Sheet.

**First:** open the address, check the account picture at the top; they press **Make a copy**. The copy is theirs. Then seven steps, as in its first tabs, with pictures. One at a time, and wait. [Buttons in Hebrew](install-hebrew.md)

1. In the copy: **Extensions → Apps Script**. Change nothing there.
2. **Deploy → New deployment**.
3. It should say Web app, Execute as **Me**, access **Only myself**. If not, choose these (Web app: behind the gear). **Deploy**. No Only myself? Stop.
4. **Authorize access**, and choose the Google account.
5. Google warns that it hasn't reviewed the app. It should name their own address as developer. Another one? Stop. To go on: **Advanced → Go to Arnak**.
6. Tick any boxes, then **Allow**. It asks for this one Sheet and their email address. More? Stop.
7. Open the link under **Web app**. It ends in `/exec`. **They bookmark it now** and open Arnak from there.

**Done only when they see Arnak's first questions there.** Figures, or the name Riley Bennett? A demo: never pass off `demo/`, the website's example or a preview as theirs. Not finished? Say so.

**Stop** means: allow nothing and close the window. Check that copy and account are theirs, try again.

**Can you use their browser?** Offer steps 1, 2, 3 and 7. No? Say that you explain and they click. Never ask for a password or code.

**Stuck or link lost:** [install-help.md](install-help.md)

## 4. Their own data
After Arnak's questions:
- **They give you a statement** or [a Drive folder](add-folder.md), and you add it. You need edit access to their Sheet; you and the company behind you see it: [import-pdf.md](import-pdf.md)
- Say once: more history is better, 2 to 4 years.
- **Only a balance:** they type it in Arnak. No AI sees it.
- No bank is promised to work. "—" means not known.

Phone: same link and Google account, then **Share → Add to Home Screen**. Then offer **two extras**: [extras.md](extras.md)

## Later
- **Changes**, if you can run programs: [install-files.md](install-files.md)
- Never offer the bank sign-in tools. Asked? First the notice: https://github.com/arnak-app/arnak/blob/main/bank-extension/README.md
- Money questions: ask first; you could then read their records.

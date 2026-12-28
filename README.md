<p align="center"><img src="docs/images/logo.svg" alt="" width="84"></p>
<h1 align="center">Arnak · ארנק</h1>
<p align="center"><strong>A skill for your AI that sets up your own private money dashboard.</strong></p>
<p align="center">Free for personal use, with the code on GitHub · English and Hebrew · Computer and phone</p>

<p align="center">
  <a href="#set-it-up"><b>Set it up</b></a> &nbsp;·&nbsp;
  <a href="#your-data-stays-with-you"><b>Your data</b></a> &nbsp;·&nbsp;
  <a href="docs/gallery.md"><b>Pictures</b></a> &nbsp;·&nbsp;
  <a href="#good-to-know-before-you-start"><b>Limits</b></a> &nbsp;·&nbsp;
  <a href="#already-use-arnak"><b>I already use Arnak</b></a>
</p>

[![The Summary page on a computer: net worth, income, spending, cash flow and recent purchases](docs/images/computer-summary.webp)](docs/gallery.md)

<p align="center"><sub>The real app. The person and every amount in the pictures are invented.</sub></p>

**Arnak is a skill for your AI:** it sets up a private money dashboard in your own Google account, helps you bring in your statements, and changes it to your taste.

<div dir="rtl">

**ארנק הוא סקיל לסוכן ה-AI שלכם:** הוא מקים לכם דשבורד פיננסי פרטי בחשבון Google שלכם, עוזר להכניס דפי חשבון, ומשנה אותו לפי הטעם שלכם.

</div>

**The dashboard starts empty, and you add your own data.** It doesn't connect to your bank by itself.

## Your AI adds your data

Give your AI a statement (PDF, photo, Excel or CSV), or a whole Google Drive folder, and say: **Add this data to my Arnak dashboard in Google Sheets.** In Arnak, **Add your data** gives you a message to copy.

- It checks the lines against the statement's own total, and asks about what is unclear. You can undo what was added.
- **More history is better:** the last 2 to 4 years, if you have them. You can start with one statement and add older ones later.
- **It must be able to edit your Google Sheet.** [How to connect it](docs/agent/connect-sheet.md). Without such an AI, you can type balances in Arnak, but not bring in statements.
- Your AI, and the company behind it, see the document. A balance you type in Arnak doesn't pass through an AI.
- **Tried only with Claude and invented statements.** Not every bank or document will work, so compare the totals with the original.

<div dir="rtl">

**ה-AI שלכם מכניס את הנתונים.** נותנים לו דף חשבון (PDF, צילום, אקסל או CSV), או תיקייה שלמה ב-Google Drive, וכותבים: **תוסיף את הנתונים האלה לדשבורד של ארנק ב-Google Sheets.** הוא בודק את השורות מול הסכום שבדף, ושואל על מה שלא ברור. צריכה להיות לו גישת עריכה לגיליון, והוא והחברה שמפעילה אותו רואים את המסמך. אפשר לבטל מה שנוסף. כדאי להוסיף כמה שיותר היסטוריה, 2 עד 4 שנים אחורה אם יש, ואפשר להוסיף מסמכים ישנים גם אחר כך. בלי AI כזה אפשר להקליד בארנק יתרות, אבל לא להכניס דפי חשבון.

</div>

## Your data stays with you

It lives in a Google Sheet in your own Google Drive, and the page that shows it opens only for your Google account. There is no Arnak account and no Arnak server, and the people who make Arnak can't see your data.

- Someone else can see the Sheet only if you share it, or if they get into your Google account.
- An AI sees what you show it or let it open. If you connect it to Google Sheets, it can open your other Sheets too, not only Arnak's. You can switch that off again, and looking at your dashboard needs no AI.

## What you see

| Investments | Bank and cards |
|---|---|
| [![Investments: holdings, value over a year, activity and a watchlist](docs/images/computer-investments.webp)](docs/images/computer-investments.webp) | [![Bank: balance, cards, categories and all purchases of the month](docs/images/computer-bank.webp)](docs/images/computer-bank.webp) |

<p align="center">
  <img src="docs/images/phone-summary.webp" alt="Summary on a phone" width="23%">&nbsp;
  <img src="docs/images/phone-investments.webp" alt="Investments on a phone" width="23%">&nbsp;
  <img src="docs/images/phone-spending.webp" alt="Spending by category on a phone" width="23%">&nbsp;
  <img src="docs/images/phone-hebrew.webp" alt="Summary on a phone, in Hebrew" width="23%">
</p>

## Set it up

You need an AI, a Google account and a computer. Your AI guides you through seven short steps in your own Google account. **The Google Sheet you copy already has the whole dashboard and its calculations inside,** so after those steps you only add your own data. **Never give an AI your passwords or codes.** An AI has done the whole setup once, in a test account, so check each step yourself.

**With an AI that can run programs on your computer,** such as Claude Code, Codex, Cursor or Gemini CLI, install the skill. This needs [Node.js](https://nodejs.org) 22.20 or newer, a free program:

    npx -y skills add arnak-app/arnak -g -a claude-code -y

That is for Claude Code, and it works from any folder. For another AI, write `codex`, `cursor` or `gemini-cli` in place of `claude-code`; `npx skills add arnak-app/arnak -g` shows a list of all.

Then say: **Set up Arnak for me.** In Hebrew: **תקים לי את ארנק.**

**With any other AI that can open a web page,** give it this sentence:

> Help me set up Arnak, step by step. Follow this guide: https://github.com/arnak-app/arnak/blob/main/docs/agent/install.md

<div dir="rtl">

בעברית:

> תעזור לי להקים את ארנק, צעד אחר צעד, לפי המדריך הזה: https://github.com/arnak-app/arnak/blob/main/docs/agent/install.md

</div>

<details>
<summary><b>No AI? You can also do it by hand</b></summary>

Copy the ready-made Google Sheet and follow [the same seven steps](docs/setup.md#copy-the-ready-made-sheet). They are in the Sheet too, with pictures. Without an AI you type your balances in Arnak; bringing in statements needs one.

**[Copy the ready-made Sheet](https://docs.google.com/spreadsheets/d/1GbddCpMH8z3Vy-qmRcmWELYPUXkHtlws60im__aNreE/copy)**

</details>

**Google will ask you two things:**
- **A warning that the app isn't verified.** Google hasn't reviewed Arnak. It is a script in your own account, and anyone can read it here. Continue only if you trust where you got it.
- **Permission for this one Sheet and your email address.** Arnak checks the address so that only you can open the page. It can't open your other files.

### Your responsibility

Arnak is free and provided as is, without any warranty. You use it at your own responsibility. As far as the law allows, its maker takes no responsibility for lost or wrong data, or for anything else that results from using it. [Terms](https://arnak-app.github.io/terms/) · [Privacy](https://arnak-app.github.io/privacy/)

<div dir="rtl">

ארנק ניתן בחינם וכמות שהוא, בלי אחריות מכל סוג. השימוש בו הוא באחריותכם. ככל שהחוק מאפשר, מי שמפתח את ארנק לא אחראי לנתונים שאבדו או שגויים, ולא לכל דבר אחר שיקרה בעקבות השימוש. [תנאי שימוש](https://arnak-app.github.io/he/terms/) · [פרטיות](https://arnak-app.github.io/he/privacy/)

</div>

## Good to know before you start

- **Statements from banks, cards and brokers:** your AI reads them, and it can make mistakes. This was tested with invented statements only, so **no bank, card company or broker is promised to work**. Compare the first totals with your bank.
- **Missing isn't zero.** Arnak shows "—" for what it doesn't know, and marks a total as partial.
- **Tried on** Chrome on Windows and on an iPhone. Not yet on Android, Mac, iPad or Firefox. It needs an internet connection.
- **Asking an AI about your money** is optional and off. If you switch it on, the AI company gets what the AI reads. [Exactly what it can see](docs/ask.md#permissions)
- **Not financial advice**, and not a tax report.

[All limits](docs/compatibility.md) · [Setup reference](docs/setup.md) · [What comes next](docs/roadmap.md) · [Release history](CHANGELOG.md)

### Optional extras

None of these is needed, and none is switched on for you. [What works in your copy, and how](docs/extras.md)

- **Subscriptions, insurance and upcoming payments:** type them in your Sheet, and Arnak shows them.
- **Map of your spending:** on a computer, after your AI adds the places you shop.
- **Apple Pay purchases from your iPhone:** a purchase you tap for in a shop is added by itself. Online payments, the plastic card and cash aren't. [Guide](docs/iphone-shortcut.md) · [עברית](docs/iphone-shortcut.he.md)
- **Stock alerts in Telegram:** your own bot tells you when a stock on your watchlist nears its 150-day average price or crosses above it. Not financial advice, and connecting a bot this way hasn't been tried with a real message yet. [Guide](docs/telegram-alerts.md) · [עברית](docs/telegram-alerts.he.md)
- **Backup:** Arnak makes no copies by itself. Use **File → Make a copy** in your Sheet.

### Optional bank tool

A separate extension can read your transactions from some Israeli bank and card websites, using your own login. It isn't part of the setup, and Arnak works fully without it. Your login details stay in the Claude app's settings on your computer, but your balances and transactions are sent to Claude. The tool is unofficial: no bank or card company has approved it, your agreement with them may not allow it, and they may block your access. The code is here to read. Use it only for your own accounts. If you choose to use it, you do so at your own responsibility, as set out in the [Terms](https://arnak-app.github.io/terms/). [What it is](bank-extension/README.md)

## Make it yours

**Explore**, in Arnak's menu, has four screens you can add with one button: household costs, a goal, a trip and a mortgage. You can remove them again.

For anything else, your own AI can change your Arnak: *hide the pension page*, *add a card for our trip*, *use my colors*. Changes are kept in a folder that an upgrade doesn't replace. [Ideas to start from](docs/ideas.md)

Changes by an AI need [the skill](#set-it-up) and an AI that can write files on your computer. Arnak was built and tested with Claude; the others can install the skill, but haven't changed an Arnak yet.

## Already use Arnak?

Don't set up a new one. Install the skill and say: *I already use Arnak. Take over my copy.* Your Sheet, Drive folder and automations stay as they are. [How](docs/agent/reconnect.md) · [Upgrade a changed copy](docs/upgrading.md#preserve-the-current-layout) · [Troubleshooting](docs/owners.md#troubleshooting)

## For people and AIs who change the code

Start at [AGENTS.md](AGENTS.md): the rules, and one short guide for each task. The app is plain JavaScript and d3, with no build step.

| Path | What it is |
|---|---|
| `SKILL.md` | the first page an AI reads when the skill is used |
| `app/` | the app |
| `app/personal.example/` | template for everything that is yours: settings, words, colors, own cards and pages |
| `apps-script/` | the script in the owner's Sheet, and extra scripts, [most of them for the older setup](docs/extras.md) |
| `starter/` | the tabs of a new Sheet |
| `tools/` | setup, taking over, checking, upgrading |
| `docs/` | [how it fits together](docs/ARCHITECTURE.md), [full guide](docs/guide.md), [where Arnak runs](docs/platform.md) |
| `tests/` | tests with invented data: `node tests/run.mjs`, [which ones to run](docs/agent/test.md) |

**Never put these in Git:** real records, `app/personal/`, passwords, keys, Sheet addresses or account numbers. Search your changes for anything personal before every commit. Tests and pictures use invented data only.

**With every change:** run the tests for that part, look at the computer and the phone, go through the [design checklist](docs/design-checklist.md) when something can be seen, and update the guides and [CHANGELOG.md](CHANGELOG.md).

## License

Copyright © 2026 the maker of Arnak. You can use, change and share Arnak for free for noncommercial purposes under the [PolyForm Noncommercial License 1.0.0](LICENSE). For commercial use, ask first by opening an issue in this repository.

Versions published earlier under the MIT License stay under it. Parts made by others keep [their own licenses](THIRD_PARTY_NOTICES.md).

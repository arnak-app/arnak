# Apple Pay purchases, added by your iPhone

[עברית](iphone-shortcut.he.md)

Optional and free. When you pay in a shop with Apple Pay, your iPhone fills in a small Google Form of your own. The next time Arnak reads your Sheet, the purchase is there. No code, no AI.

You use it at your own responsibility. It is a helper, not a full record: compare it with your card statement.

> **Tested so far:** sending purchases to a Google Form this way is in daily use with real Apple Pay payments. The setup below was tried on an iPhone, and its test answer arrived. The part that adds the answers to Arnak is new, and was tested with invented purchases.

**You need:** your Arnak Sheet, a computer, an iPhone with a card in Wallet, and about 10 minutes.

**The easy way: ask your AI.** Paste this: "Help me add my Apple Pay purchases to Arnak. Follow this guide: https://github.com/arnak-app/arnak/blob/main/docs/agent/extras.md". It makes the Form, or tells you where to click, and gives you the two finished lines to paste on your iPhone. The steps below are the same, without an AI.

## What it catches, and what it doesn't

| Added | Not added |
|---|---|
| Paying in a shop by holding the iPhone to the reader, with a card you chose | Paying online or inside an app, with the plastic card, or in cash |

- A refund, a tip added later or a final hotel bill doesn't correct the row.
- Sometimes the iPhone runs late, not at all, or for a payment that was declined.

## Part 1: on the computer

### 1. Make the Form
1. Open your Arnak Sheet, then **Tools → Create a new form**. It opens in a new tab. If a Gemini window covers it, close it.
2. There is one question. Click **Untitled Question** and write exactly `Apple Pay`.
3. To the right of it, choose **Short answer**, if it isn't chosen already.

One question is all it needs. Don't switch on anything in **Settings**.

### 2. Let your iPhone fill it in
Your iPhone doesn't sign in to Google when it sends a purchase, so the Form has to accept answers without that.

1. Press **Publish** at the top, then **Manage** next to **Responders**.
2. Under **Responder view**, change **Restricted** to **Anyone with the link**. Leave **Editor view** on **Restricted**.
3. Press **Done**, then **Publish**.

No **Anyone with the link**? A work or school account can block it. Then this extra can't be used there.

### 3. Get the link
1. Press the three dots at the top, then **Pre-fill form**.
2. Write `x` as the answer, press **Get link**, then **Copy link**.
3. Get the link to your iPhone privately, for example in a note only you can open. It looks like this:

   `https://docs.google.com/forms/d/e/1FAIp…/viewform?usp=pp_url&entry.123456789=x`

You need two parts of it:

| Part | From the example |
|---|---|
| **The address**: everything before the `?`, with `formResponse` in place of `viewform` | `https://docs.google.com/forms/d/e/1FAIp…/formResponse` |
| **The field**: the word `entry`, the dot and the number | `entry.123456789` |

## Part 2: on the iPhone

The pictures are from an iPhone with iOS 27, in English. Personal things are covered.

### 4. Make the shortcut
1. Open **Shortcuts** and tap **+**. Then tap **Edit** at the top.

![Shortcuts: the plus button, then Edit](images/shortcuts/1.png)

2. Tap **Automation**, scroll down to **Apps**, and tap **Wallet**.

![Automation, then Wallet](images/shortcuts/2.png)

3. **When Any Card is tapped** appears. Tap **Any Card** if you want only some of your cards.
4. Tap the small arrow, and see that **Enabled** is on. **Notify** can stay off.
5. Tap **Search** at the bottom, look for **Get Contents of URL**, and add it.

![The small arrow, Enabled, and Search](images/shortcuts/3.png)

**An older iOS?** Open **Shortcuts → Automation**, and tap **New Automation** or **+**. Choose **Wallet** on iOS 26, or **Transaction** on iOS 17 and 18. Choose your cards, **Run Immediately** and **Next**, then **Create New Shortcut** or **New Blank Automation**. Then add **Get Contents of URL**, and go on with step 5.

### 5. Tell it what to send
1. In **Get contents of URL**, tap **URL** and paste **the address**.
2. Tap the small arrow next to it. **Method: POST**. **Request Body: Form**.

![The address, the small arrow, POST and Form](images/shortcuts/4.png)

3. Tap **Add new field → Text**. It has two sides. On the **left**, where it says **key**, goes **the field**.
4. On the **right**, where it says **Text**, go three things, with a line `|` between them:

   **Amount** `|` **Merchant** `|` **Card or Pass**

   For each one, tap **Select Variable** above the keyboard, then **Transaction** (on an older iOS **Shortcut Input**). Tap it once more where it stands now, and choose the name.

![The field on the left, the value on the right, and Select Variable](images/shortcuts/5.png)

![Transaction, and the finished value](images/shortcuts/6.png)

### 6. Try it
1. Tap play. If the iPhone asks whether it can connect to `docs.google.com`, allow it.
2. Look at your Sheet: the new tab **Form Responses 1** has a row with `| |`. That is right, because there was no purchase. The connection works.
3. The next time you pay in a shop, the purchase appears there within seconds, and in Arnak when you open it.

## How purchases look in Arnak
- Arnak adds them when it opens or refreshes, and writes **added** next to each one in the tab **Form Responses 1**. Don't delete that column.
- The category is the one this shop had last time. For a new shop it is **Other**, and you can change it in the tab **Transactions**.
- An amount in another currency, or one that isn't clear, isn't guessed. The row is written and marked **Check**, and isn't counted until you write the amount yourself in **Transactions**.
- The same purchase twice within two minutes: both stay, and the second is marked **Check**. If it is a mistake, delete its row in **Transactions**.
- **You also import your card's file?** Import holds back a purchase of the same amount up to three days apart, and asks. Look before you press **Add**, especially when the amount changed later.

## Who can see what
- Nobody sees your purchases or your Sheet through the Form's link. It only lets someone fill in the Form.
- So someone who gets the link could add false purchases. Keep it to yourself. If it gets out, unpublish the Form and make a new one.

## Something isn't right?

| What you see | What to do |
|---|---|
| No new row in **Form Responses 1** | The address must end in `formResponse`, the method must be **POST**, and the Form must be published for **Anyone with the link** |
| A new row without an answer | `entry.` and the number belong on the left side of the field, without a space, and the three variables on the right |
| A row with `\| \|` after a real payment | Set the three variables again: **Transaction → Amount**, **Merchant**, **Card or Pass** |
| Nothing after a payment | See that **Enabled** is on (older iOS: **Run Immediately**), and that you paid with a card you chose |
| The row is there, but not in Arnak | The question must be named exactly `Apple Pay`. Then open Arnak again |
| The question is right, and still nothing in Arnak | Your copy is from before this extra existed. Ask your AI to help you [upgrade](agent/upgrade.md) |

## Turn it off
1. Delete the shortcut or the automation on the iPhone.
2. Open the Form (**Tools → Manage form → Edit form** in your Sheet), press the three dots, then **Unpublish form**.

Purchases that were already added stay.

---
Your Arnak was set up long ago with the tab **SMS inbox**? That setup is described in [older setup](older-sms-log.md). Don't connect the same cards to both.

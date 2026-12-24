# Older setup: card texts and Apple Pay through an SMS tab

> **Only for an Arnak that already works this way.** With a Sheet you copied from the ready-made one, use the [Apple Pay guide](iphone-shortcut.md) instead. The two can't run in the same script, and this one needs the scheduled tasks of the older setup.

Two iPhone automations send every card purchase to the sheet the moment it happens. They add a row to the 'SMS inbox' tab, and the "Quick money log" scheduled task (`docs/automations.md`) turns it into a proper Transactions row a few hours later.

- **Apple Pay**: runs when you pay with a card in Wallet.
- **Card SMS**: runs when the card company texts you about a charge. This covers purchases made without Apple Pay.

The duplicates (an Apple Pay row and an SMS for the same purchase) are caught by the quick log, so having both is fine.

> The original owner's Shortcut may be wired slightly differently, but this version needs only the files in this repo.

## Step 1: the receiving web app (once)
1. Open your Money Tracker sheet → **Extensions → Apps Script**.
2. Paste the code from `apps-script/sms-inbox.gs` and save.
3. **Project Settings → Script Properties → Add script property**:
   - Property: `SECRET`
   - Value: a long random string you make up. It works like a password, so only your Shortcut can add rows.
4. **Deploy → New deployment → Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**. The secret is what keeps others out.
5. Click **Deploy**, allow the permissions Google asks for, and copy the **Web app URL**.

Keep the URL and the secret private. Never put them in GitHub.

## Step 2: Apple Pay automation
On the iPhone (menu names as they appear in English):
1. **Shortcuts → Automation → + → Transaction**.
2. Pick your cards, choose **Run Immediately**, then **Next → New Blank Automation**.
3. Add **Text** with:
   `Apple Pay <card issuer> | ` [Amount] ` | ` [Merchant] ` | ` [Card or Pass]
   Insert the bracketed parts from the **Shortcut Input** variable.
4. Add **Get Contents of URL**:
   - URL: your Web app URL
   - Method: **POST**
   - Request Body: **JSON**, with two Text fields:
     - `key` = your secret
     - `text` = the Text from step 3
5. Turn off **Notify When Run** if you don't want a banner each time.

## Step 3: card SMS automation
1. **Shortcuts → Automation → + → Message**.
2. **Sender**: the card company's SMS sender. **Message Contains**: a word that is in every charge text, for example `חיוב` or `בכרטיסך`. Choose **Run Immediately**.
3. Add **Get Contents of URL**, the same as above, but with `text` = the **Message** content (from Shortcut Input).

## Test it
Pay for something small with Apple Pay. A new row should appear in 'SMS inbox' within seconds.

To test without paying, run the automation by hand. Its amount and merchant will be empty, and the quick log marks such rows `skipped: test`.

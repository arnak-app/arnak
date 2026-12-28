# With files of their own

For an AI that can run programs and write files, with Node.js 22.20 or newer. Needed to change Arnak's looks or code, or when the [ready-made Sheet](install.md) can't be used. Tell them first what Arnak is and where their data lives: [step 1](install.md#1-first-tell-them-what-it-is).

Run the commands from the skill's folder. `FOLDER` is the owner's own, for example `~/Arnak`. Stopped halfway? `status FOLDER` names the next step.

## A copy of the ready-made Sheet
They have Arnak and want something changed. Don't make a second Sheet.
1. `node tools/arnak.mjs new FOLDER --name Dana --country US`, with the name, country, currency and language they chose in Arnak.
2. `connect FOLDER --sheet LINK --page LINK`: the addresses of their Sheet and their Arnak.
3. Change what they asked, by `FOLDER/AGENTS.md`. `google FOLDER` makes `Arnak app.txt`.
4. In Arnak: **Settings → Data & upkeep → Update Arnak**, and choose that file. Data and choices stay, and the version before can be put back there.

## A new installation
1. **Ask once:** what to call them, which country, English or Hebrew.
2. **Make it:** `node tools/arnak.mjs new FOLDER --name Dana --country US`. If it asks for a currency or a time zone, ask them that.
3. **Let them look:** `preview FOLDER` makes a page with two invented purchases. No account is needed. Say that it is an example, not their Arnak yet.
4. **Sheet**, after their yes. `begin FOLDER sheet` first: if this stops halfway, `status` says to look for the Sheet and not to make a second one. `FOLDER/Arnak Sheet.xlsx` has every tab, and the app itself, in it. It must become a **Google Sheet**.
   - With a Drive tool that converts files: one upload, called "Arnak".
   - Without one, they do it: drag the file into [Google Drive](https://drive.google.com), open it, **File → Save as Google Sheets**.
   - Then `connect FOLDER --sheet LINK`. Can you read the Sheet? Cell `Arnak!A2` must be "Sheet version".
5. **Page**, on a computer, once. In the Sheet: **Extensions → Apps Script**. Replace what is there with all of `Arnak script.txt`. Save. **Deploy → New deployment**, the gear → **Web app**. Execute as: **Me**. Who has access: **Only myself**. **Deploy**. Then steps 4 to 7 of [the ready-made Sheet](install.md#3-the-ready-made-sheet), and `connect FOLDER --page LINK` with the address that ends in `/exec`.
6. **Check:** `check FOLDER`. They open the address and see an empty Arnak with their name. The first questions don't come here: `new` has their answers. Until they see it, say that it isn't set up yet.

A page inside Claude instead: `begin FOLDER page`, `page FOLDER`, publish the files as one **private** artifact with the permissions it names, `connect FOLDER --artifact LINK`. Is `bytes` over 100,000? Say first that this uses many tokens. That page needs `connect --number "TEXT OF Arnak!B4"` too.

## After that, one at a time
- Accounts and files: [import](import.md). Cards, names, unwanted pages: [personalize](personalize.md).
- Things that run by themselves: only when they ask. [What works in the copied Sheet](../extras.md).
- Tools that sign in to a bank: only when they ask, after [the notice](../../bank-extension/README.md).
- Many accounts: fill in the [financial profile](../upgrading.md#financial-profile) and run `node tools/profile-check.mjs`.

`FOLDER/arnak.json` and `app/personal/` are private. Never publish or commit them. Outside Israel the bank tools, card text messages, the statement reader and Tel Aviv prices don't apply.

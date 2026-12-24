# Answers for Claude (optional)

The owner asks about their money in a normal Claude chat, on a phone or a computer, and Claude looks the figures up in the owner's own Google Sheet. Only in the version that runs in the owner's Google Sheet. **Off until the owner switches it on**; Arnak works the same without it, and needs no AI.

## Turning it on
1. Arnak: Settings → Data & upkeep → **Answers for Claude** → Prepare answers. The first time takes about a minute.
2. Claude: Settings → Connectors → connect Google Sheets.
3. Arnak: **Copy instructions**, paste them into a Claude chat and ask Claude to save them as a skill. They hold the address of the Sheet.

Don't do any of this for an owner without asking: it lets an AI company read financial records.

## How it works
- The open page works the answers out with the app's own calculations, in a hidden second copy, so the owner's screen never moves. `apiAsk` in `Code.gs` only writes eight hidden tabs that start with `Ask`. It never touches a tab of the owner's that has such a name.
- They are renewed when Arnak opens and when records change while it is open. Nothing runs while Arnak is closed: no timer.
- **Never old without saying so:** `Ask!B2` is a formula. After any change, or on another day, it says NOT CURRENT until Arnak was opened again (about 20 to 30 seconds).
- **Missing is never zero:** an unreadable row or an account without a value is named, and its totals say PARTIAL.

| File | What |
|---|---|
| `app/core/answers.js` | lays the app's figures out as short tables |
| `app/ui/settings/answers.js` | the Settings page, and when to renew |
| `apps-script/app/Code.gs`, `apiAsk` | writes and deletes the tabs |
| `apps-script/app/ask-skill.md` | the instructions the owner copies |
| `tests/answers.mjs` | two invented households against answers worked out without the app |

## Permissions
| Who | What it may do |
|---|---|
| Arnak's script | Nothing more than without the assistant: this one Sheet, and the owner's email address |
| Claude's Google Sheets connection | **Every Sheet the Google account can open, to see and to change.** Not only Arnak |

What Claude reads goes to Anthropic and stays in that chat. To narrow it down:

| Way | Only this Sheet? | Only reading? | Who enforces it |
|---|---|---|---|
| A second Google account of the owner's, with the Arnak Sheet shared to it as Viewer, and only that account connected in Claude (Google Drive too, or not at all) | Yes | Yes | Google |
| In Claude, set the connector's tools that change a Sheet to Blocked: `append_values` `batch_clear_values` `copy_sheet_to_another_spreadsheet` `insert_dimension` `update_formulas` `update_spreadsheet` `update_values` | No | Yes | Claude |
| The instructions | No | No | Nobody: a request to the AI |

The second account follows from how sharing works at Google and wasn't tried. It sees the whole Sheet, not only the answers. Blocking those tools also stops an Arnak that runs as a page inside Claude from saving to the Sheet.

## Removing it completely
1. Arnak: switch it off. The eight tabs are deleted, and nothing comes back.
2. Claude: delete the skill, and disconnect Google Sheets if nothing else uses it.
3. Chats keep what Claude already answered until they are deleted.

## Tried, and not
- **Real Google, 2026-12-24**, invented data, desktop Chrome: off by default, on, Hebrew with four currencies, a change made elsewhere, off again. Preparing took about 50 seconds the first time and 20 later. The combined version (integration 22c2022 with 4c129c5) as well, on an invented US household: off, on in under a minute with the same main figures as the Summary, the instructions copied, off, and nothing back after opening again.
- **iPhone:** one question in the Claude app, right. It read the same kind of tabs, made by an earlier script.
- **Questions:** twelve asked by separate Claude helpers (Sonnet), six of them in Hebrew, all right; 7 to 16 seconds each and roughly 700 to 2,500 tokens read from the Sheet (an estimate).
- **Not tried:** live prices, ChatGPT, Gemini. The `Ask` tab explains itself, but from their help pages neither is known to read only a range or to see hidden tabs. Test that before saying they work.
- Trips are what the owner marked as one. Restaurants aren't a category, so the AI picks the lines.
- A change in the middle of a name, with the same length and the same first, middle and last letter, shows only when Arnak is opened again.

# Two extras: ask, then do it with them

After the setup, when they have seen their own Arnak open, ask one question at a time. On a no, move on and don't ask again.

1. **"Do you want your Apple Pay purchases added automatically?"** It needs an iPhone, and works for payments in shops, not online.
2. **"Do you want a Telegram message when a stock on your watchlist comes near its 150-day average price?"** Not financial advice.

On a yes, do all you can and give them only what is theirs, one step at a time. Can you use their browser? Then you do the steps on the computer. If you can only chat, they click and you say where. Say what isn't tried yet: the line "Tested so far" in each guide.

## Apple Pay
Full steps and problems: https://github.com/arnak-app/arnak/blob/main/docs/iphone-shortcut.md

**1. The Form.** It must be made from their Sheet: **Tools → Create a new form**. A Form made by a connector or Google's Forms API isn't tied to the Sheet, and Arnak doesn't see it.
- One question, **Short answer**, named exactly `Apple Pay`.
- **Publish → Manage → Responder view: Anyone with the link → Done → Publish.** Never **Editor view**. Before it, tell them: whoever has the link can add false purchases, but sees nothing. Wait for their yes.
- **⋮ → Pre-fill form**, answer `x`, **Get link → Copy link**. No browser tool: they paste it to you. It isn't a password, but it stays between you.

**2. Your part: two finished lines.** From
`https://docs.google.com/forms/d/e/ID/viewform?usp=pp_url&entry.123=x`
make the address and the field's name. Give each alone in a code block, so they can copy it on the iPhone:
- `https://docs.google.com/forms/d/e/ID/formResponse`
- `entry.123`

**3. Theirs, on the iPhone.** You can't make the shortcut for them. Ask which iOS they have. Pictures of every step on iOS 27, to show or link: https://raw.githubusercontent.com/arnak-app/arnak/main/docs/images/shortcuts/1.png (to `6.png`).
- iOS 27: **Shortcuts → + → Edit → Automation → Wallet**. Small arrow: **Enabled** on.
- iOS 26: **Shortcuts → Automation → New Automation** or **+ → Wallet** (iOS 17 and 18: **Transaction**). Their cards, **Run Immediately**, **Next**, **Create New Shortcut** or **New Blank Automation**.
- Then for all: add the action **Get Contents of URL**, and paste the address as the URL. Its small arrow: **Method POST**, **Request Body Form**, **Add new field → Text**. On the left side (**key**) goes the field, `entry.123`. People often paste it on the right.
- On the right side (**Text**): **Select Variable → Transaction** (older iOS: **Shortcut Input**), tap it where it stands and choose **Amount**. Type `|`. The same for **Merchant**, `|`, **Card or Pass**.
- Press play once. A row with `| |` in the Sheet's newest **Form Responses** tab means connected.

No purchase in Arnak after a real payment? Their Sheet may be older than this extra: [upgrade](upgrade.md).

## Telegram
Full steps: https://github.com/arnak-app/arnak/blob/main/docs/telegram-alerts.md

- **Theirs:** make the bot with @BotFather, approve Google's permissions, paste the token into the window in their Sheet, send the bot the number.
- **Yours, with a browser tool:** the file `alerts` with the text of [alerts.gs](../../apps-script/alerts.gs), and the two permission lines. Tell them first what these allow: to connect to Telegram, and to run every hour.
- The token works like a password. It never comes into the chat, and you never read or type it.
- Done when the test message arrives in Telegram.

Turning off: the end of each guide. Other extras: [the list](../extras.md).

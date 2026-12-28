# When a step of the setup gets stuck

The steps and their numbers are those of [install](install.md). Ask what they see before you explain.

## More than one Google account
Google may open a page with another account than the one that made it: "You need access", "Sorry, unable to open the file", or an empty page. Choose one way, before copying the Sheet:

- **Chrome:** the round picture at the top right of the window → **Add Chrome profile** (or **Add**) → sign in with only the account they want for Arnak. A new window opens; do everything in it, and open Arnak from it later too. An AI's browser extension isn't in it: they add it there, or you explain and they click.
- **Another browser** in which only that account is signed in.
- **Sign out of all**, then in with the one: https://accounts.google.com/Logout. Say first that it signs them out of Gmail and the rest in this browser.

A work or school account may forbid this kind of page. Use a private one.

Copied into the wrong account already? Nothing is lost: they make a new copy in the right one. They delete the other copy themselves, if they want.

## By step
| Stuck at | Do |
|---|---|
| 1, no new tab | The browser blocked it. Usual when an AI controls the browser: ask them to click **Extensions → Apps Script** themselves, or to allow pop-ups for docs.google.com |
| 1, an error page | Nearly always the account. See above |
| 3 | Can't press Deploy: choose **Web app** behind the gear, **Me**, **Only myself** |
| 4, nothing opens | Allow pop-ups for script.google.com, press again |
| 5, no "Advanced" | A work or school account, or Google's extra protection. Don't work around it: another account of theirs, or stop |
| The box with the link is closed | **Deploy → Manage deployments**: the link is under **Web app**. No second deployment is needed |
| 7, an error page | The account again, or a link that doesn't end in `/exec` |

## It shows somebody else, or figures they never added
That is the demo (its person is called Riley Bennett), or sample data they chose themselves. Look at the address: their own Arnak begins with `https://script.google.com/` and ends in `/exec`. A private page in Claude, made for them, is theirs too. Another address: the setup hasn't been done yet. Start at **First** in [install](install.md). The right address with sample data: they press the button there that ends the sample.

## They want to try it with fake data
Set it up as always, with the ready-made Sheet: [files](install-files.md) skip the first questions, so there is no sample there. In those questions they choose the **sample data**: Arnak marks it on every page, writes none of it into their Sheet, and one button ends it. Never write invented rows into their Sheet, and never use the settings or figures of `demo/`: nothing would mark them as invented, and the first questions would not come.

Invented rows are in their Sheet already? Say which ones you know of. Nothing of their own in it yet: the clean way is a new copy of the ready-made Sheet. They delete the old one themselves.

## It still doesn't work
Report it without personal details: https://github.com/arnak-app/arnak/issues

## The link is lost
In the Sheet's menu: **Arnak → Open Arnak**. It shows the address after Arnak was opened once; they copy it into a new tab. It doesn't open, as in copies from before 28 December 2026? Then: **Extensions → Apps Script → Deploy → Manage deployments**, the link under **Web app**.

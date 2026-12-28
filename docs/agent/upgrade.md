# To a newer version

Nothing changes in the live copy until the owner approves a written plan. Details and checklists: [upgrading](../upgrading.md).

## With a folder made by the setup tool
There is an `arnak.json` in it. Not there? [Take the installation over](reconnect.md) first.

1. Get the new version of the skill. Run everything from **its** folder.
2. `node tools/arnak.mjs upgrade FOLDER` prepares the new app in `FOLDER/upgrade/app`. Theirs stays as it is. `EDIT BY HAND` and `ASK THE OWNER` are explained in step 3 below. A page they had taken out: ask, then add `--without PAGE` (still unwanted) or `--keep PAGE`.
3. Test the prepared copy (step 4 below), show the owner what changes, and ask.
4. After their yes: `node tools/arnak.mjs upgrade FOLDER --apply`, with `--resolved` when every open point is done. The version before goes to `FOLDER/backups/`. Back again: `upgrade FOLDER --back`.
5. In their own Google Sheet: `node tools/arnak.mjs google FOLDER` makes `Arnak app.txt`. They open Arnak, **Settings → Data & upkeep → Update Arnak**, and choose it. Same address, no new permission; the version before stays in the Sheet and can be put back there.
   Is the script new too ([updating](../setup.md#updating-an-existing-install) says so)? Then also: **Extensions → Apps Script**, replace what `Code.gs` holds with all of `Arnak script.txt`, save, **Deploy → Manage deployments → Edit → New version → Deploy**. Never a new deployment: that gives another address.
   Inside Claude: `node tools/arnak.mjs page FOLDER` lists only the files that changed. Publish them over the **same** page, so its saved layouts stay, and note it with `connect FOLDER --artifact LINK`.

The Sheet, Drive folder, archive, scripts and timers keep their links and are not touched.

## By hand
1. **Copy** the live files to a private folder. Get the original release they came from, if known: the public one, never a private version with its own logos. Write down what the owner sees now: pages, order, start page, colors, own cards, totals.
2. **Compare:** `node tools/upgrade-check.mjs app ../live/app ../original/app`
3. **Build the new copy** in an empty folder:
   `node tools/upgrade-stage.mjs app ../live/app ../original/app ../staged`
   - `personal/` is copied byte for byte and checked. An older `personal.js` becomes `personal/settings.js`.
   - Logos, pictures and fonts found in changed code become files in `personal/`, named in `pictures.js`. Look at each one on the screen.
   - An edited stock file is merged when the release changed other lines.
   - `BY HAND`: both changed the same lines, or the file was split. The new version is there without the owner's edit. Put it back yourself, better in `personal/` than in the stock file. Where old files went: [moved-files.json](../../tools/moved-files.json).
   - `NOT IN CHANGES.md`: an edit nobody wrote down. Ask about it.
   - `ASK THE OWNER`: a file they had deleted. Its page is back until `removedPages` names it.
   - `NOT IN THE NEW VERSION`: old files to take away with the switch, after the backup. Never `personal.js` without the owner's yes.
   - What can't be carried over: [the list](../upgrading.md#what-an-upgrade-cant-do-by-itself).
4. **Test** the new copy with invented data, then side by side with the same real data. Totals must be equal, except where the [release guide](../../CHANGELOG.md) names a corrected figure. Explain every difference.
5. **Report** before and after for each choice. Ask for approval.
6. **Publish** over the same artifact so its saved layouts stay, and note the previous version for going back.

Never replace a customized copy with a clean release. Never run an installer on an existing Sheet. A deleted page is a decision: keep it in `removedPages`.

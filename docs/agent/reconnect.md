# Taking over an Arnak that already runs

For someone who uses Arnak, when the setup tool doesn't know their copy: it is older than the tool, or was made on another computer. **Everything they have stays where it is:** Sheet, Drive folder, statement archive, scripts, timers, page. Nothing is set up again.

1. **Copy the app they use** into a private folder: all files of the live page, with `personal/settings.js` or the older `personal.js`. Incomplete? Ask for the rest. Never fill gaps from the release.
2. **Find the release it came from**, if that is known: the clean public one. It tells their changes from ours. Not known: leave `--original` out; the copy is taken over, but its upgrade is done [by hand](../upgrading.md).
3. `node tools/arnak.mjs adopt FOLDER --app COPY --original RELEASE_APP`. `FOLDER` is new and empty. Their app comes in unchanged, and the Sheet is the one in their settings. No starter Sheet is made. Don't use `new`.
4. **Write down what is connected**, by asking and looking, not by changing:
   `node tools/arnak.mjs connect FOLDER --artifact LINK --drive-folder LINK --archive LINK --script "statement importer, daily 06:20" --automation "bank check, weekly"`
   One `--script` or `--automation` for each. List them before anything new is switched on: never two timers for one job.
5. **Compare the Sheet**, reading only. Write the first row of each tab to a private file, `{ "Bank": ["Date", "Time"] }`, and run `node tools/arnak.mjs sheet FOLDER FILE`.

| It says | Do |
|---|---|
| `ADD TAB`, `ADD HEADING` | Often a part they don't use. Add it only when a feature needs it, after their yes, at the right end |
| `ASK` | The app reads this tab by position. Ask what the column holds. Never rename or move it |
| `THEIR OWN` | Leave these tabs alone |

6. **Tell them** what was found, what fits and what is missing. Then, if they want the newer version: [upgrade](upgrade.md). It keeps all of these links.

**A page in their own Google Sheet**, if they want one: `node tools/arnak.mjs google FOLDER`, then step 5 of [a new installation](install-files.md#a-new-installation) in the Sheet they use. Is there a script in it already? Add `Arnak script.txt` as a new file beside it, and stop if theirs also has a `doGet` or `onOpen`. The page asks for `Arnak app.txt` and adds only the tabs that are missing.

The Drive folder keeps its own layout, also when it differs from ours. Never move, copy, rename or tidy anything in it. The links are only noted: this version has no Drive archive of its own yet.

# Upgrading Arnak

Start with [the upgrade prompt](owners.md#upgrade-prompt). Keep the installation read-only until the owner approves a specific plan. Use the published release the owner selected, not an unmerged preview. Record the exact source commit. See [release notes](../CHANGELOG.md).

## 1. Identify what is running

- Inventory the deployed artifact revision and complete file list, including images, fonts and custom files. A forgotten checkout can differ from the live app. Read the version string in app/core/version.js (app/version.js up to 2026.12.5) as text if present. Do not execute old files to discover it.
- Record the source commit or clean release archive used to install that version, if known. Version labels, file dates and branch names alone cannot prove an exact match.
- Compare [personal settings and external state](owners.md#what-belongs-where) separately. Record only key names and differences in the report. Map Sheet headers, formulas, ranges and writers before proposing any schema edits.
- If files cannot be exported, request read access or a private export from the owner. Never treat an incomplete export as a list of files to remove.

## 2. Compare private copies

Use distinct folders outside the checkout for the current export and original clean source. With a current Node.js installation, run from the target repository root. Each argument points to the directory containing index.html. The last argument is optional.

```sh
node tools/upgrade-check.mjs app "../current/app" "../original/app"
node tools/upgrade-check.mjs app "../current/app"
```

Run only the applicable command. The tool compares file bytes locally, including nested assets. It skips personal/settings.js contents. Filenames can be sensitive, so keep the output private. It cannot inspect a remote artifact, Sheet, settings, permissions or scripts. Line endings can cause differences. Equal files are omitted. For existing copies exit 2 means manual review is required, even for identical files. Exit 1 means invalid input or a read error. A fresh inventory returns 0. This tool never applies an upgrade.

**Then let the tool build the new copy** in an empty folder. It never writes to the installed one:

```sh
node tools/upgrade-stage.mjs app "../current/app" "../original/app" "../staged"
```

It copies `personal/` byte for byte (an older `personal.js` becomes `personal/settings.js`), moves logos, pictures and fonts out of changed code into `personal/` (`pictures.js`, `style.css`), asks about pages that were taken out by hand, brings the owner's added files, joins the owner's edits with the release's where they are on different lines, and lists what is left: `BY HAND` (both changed the same lines, or the file was split since), decisions, and edits missing from `CHANGES.md`. Exit 2 means something is left. In 2026.12.5 and earlier the files had other names: [where each one went](../tools/moved-files.json). The short version of this guide is [for agents](agent/upgrade.md).

| Result | Action |
|---|---|
| KEEP PRIVATE | Preserve the owner's file. Manually review its keys against the new template. |
| LOCATE PRIVATE SETTINGS | Find the actual configuration or embedded legacy values before continuing. |
| MOVED | The same file has a new place. Nothing of the owner's is in it. |
| MOVED, YOUR EDIT | The owner changed a file that has moved or was split. Bring the edit to its new place, better into `personal/`. |
| UPSTREAM | Only upstream changed this path. Review dependencies and test the candidate. |
| UPSTREAM REMOVAL | Check all references and custom code before considering removal. |
| KEEP REMOVED | Present in the original and target but absent locally. Keep it absent pending explicit approval. |
| VERIFY ABSENCE | No baseline and absent locally. Determine whether new or intentionally removed. |
| LOCAL CHANGE | Preserve the local addition, edit or deliberate deletion. |
| CONFLICT | Both sides changed the path differently. Resolve each change manually. |
| UNKNOWN HISTORY | No proven base. Treat every difference as potentially customized. |

## Preserve the current layout

**Record removals as requirements.** Start with what the owner actually sees. Default screenshots and a clean release describe upstream only. Never restore, unhide, rename or move a feature back without specific owner approval. This includes a replacement feature under a new name.

Before merging, capture this table privately for desktop and phone separately. Inspect the current app, preferences and source. These rows illustrate a customized installation. Do not impose them on other users.

| Owner choice | Preserve through upgrade | Acceptance check |
|---|---|---|
| Map (מפה, globe) removed | Set `removedPages: ['globe']`. Keep it removed, including unused entry points and map-only initialization. Preserve shared utilities needed elsewhere. | No Map in sidebar, More, favorites picker or settings. A stale link cannot reopen it. No missing-script errors. |
| Summary (סיכום, summary) moved | A setting can change its place in the menu and the start page. Content that sits inside another tab, or no separate Summary page, needs the owner's own code: the release always has that page. Record the exact existing destination, position, label and content. Keep it there once. Preserve the owner's actual landing page separately. | Open the chosen tab, verify the content appears once, then cold-start and check the same landing page as before. |
| Other items hidden, disabled, renamed or reordered | Separate saved visibility choices from deleted code. Retain each device's choices. | Compare before and after lists, including favorites, hidden pages and custom widgets. |

1. Record each feature as kept, removed, hidden, moved, replaced or unknown. Include the prior location, desired location, start page and expected behavior after a settings reset. If the destination cannot be verified, ask the owner instead of guessing. Do not re-enable unknown features.
2. Inspect navigation even when files are identical. In Stage D check app/core/modules.js (HOME and globe), app/core/settings.js (start.desk and start.phone), app/index.html (fallback and page markup), app/ui/phone.js (phone rendering) and app/ui/settings/menu-editor.js. Review ui/pages/globe.js and styles/globe.css references. A removed file can be reintroduced through an upstream bundle or a new menu item.
3. Apply the private choices to the staged build before first launch. Preserve internal IDs when only placement changed. Keep a valid fallback for unavailable pages. Never reset live preferences to make a test pass.
4. On a disposable copy check cold start, back navigation, More, favorites editing, stale routes, reload, settings reset and preference sync. Repeat with empty storage to catch upstream defaults that accidentally restore deleted features. Respect the difference between a temporary hidden preference and a permanent removal.
5. Report a before/after row for each choice. Block publication on any unexpected restoration, duplicate, missing custom tab or unverified destination. Keep this checklist privately with the installation record for future upgrades.

### Coming from 2026.12.5 or earlier

The stock app no longer contains the first owner's names, funds or jokes. Before the switch, copy into `personal/settings.js` whatever this owner still wants, and ask about each one:

| Was built in | Setting |
|---|---|
| The assistant joked about spending | `ai: { tone: 'roast' }` (default: neutral) |
| The assistant assumed goals | `ai: { goals: [...], wants: [...], cushion: '...' }` |
| "Cover" named beside pension details | `pensionSource: 'Cover'` |
| ¥ on the map meant one country | `placeSigns` |

Figures don't change. The [investment book](book.md) stays off unless the owner asks for it.

### What an upgrade can't do by itself

Checked on invented installations with `tests/upgrade-sim.mjs`, `tests/upgrade-full.mjs` and `tests/upgrade-own.mjs` (as a page inside Claude and in the owner's Google Sheet). No real installation was opened. The Sheet, its columns, the scripts and the bank tools need no change for this release.

| What you may meet | What to do |
|---|---|
| The owner edited a file that has since been split: `index.html`, `arnak.css`, `perf.css`, `ask.js`, `shim.js`, `globe.js`, `accounts.js` | `BY HAND` names the new places. Prefer `personal/`: colors in `style.css`, an own script in `extra.js`, sentences for the assistant under `ai` in `settings.js` |
| An own script had its tag in `index.html` | The file comes along but nothing loads it. Move its contents to `personal/extra.js` |
| A page was deleted from the files | The tool asks about the page. It **is back** until `removedPages` names it: `arnak.mjs upgrade FOLDER --without globe` writes that down in the prepared copy, `--keep globe` brings the page back |
| Logos in the code: letters on a color, or a drawing made in an unusual way | `BY HAND` names each tile. Save it as a picture in `personal/` and name it in `pictures.js` |
| The installation came from a private version with its own logos, icon or font | Use the **public** release of the same number as the original. Otherwise those extras look like stock parts and are lost without a word. With it, they are found and moved to `personal/pictures.js` |
| The Summary was moved into another page by own code | It keeps working from `personal/extra.js` if the parts it looks for still have their names. Check it on both devices |
| Coming from before 2026.12.5 | A month without enough data shows no savings figure instead of a wrong one, and holdings carry more details. Live prices is read to its last row, not to row 20 |
| Coming from before Stage B (holdings typed by hand) | Investments are counted from the Ledger, so the **total can change a lot**. Reconcile the Ledger with the broker first. Don't switch while they differ |
| Coming from before saved menus and start pages | There is nothing saved to keep. Write down the order the owner sees |
| Settings shows one new choice, Language | Nothing changes until it is used. English shows saved places of cards with their columns counted from the other side |
| The live app still has files of the old version | `NOT IN THE NEW VERSION` lists them. They do no harm, but take them away with the switch. An old `personal.js` stays until its copy in `personal/settings.js` was checked and the owner agrees |
| The investment book was used, then the old version came back | The old balances count again. Accounts that exist only in the new tabs aren't shown, and stay in the Sheet |

**One part at a time.** Language, tone, goals, removed pages, own style and the investment book are separate lines in `personal/settings.js`. Leave a line out and that part stays as it was. The code of a release comes as a whole: a single file of it can't be taken alone.

## Financial profile

A household is not the example owner. Before merging, learn what this owner has, and check how the release will read it. Work read-only.

| Ask or read | Why it matters | Where it is set |
|---|---|---|
| Every bank account, and which of them write to the Bank tab | The Bank tab is one account. A second writer hides a balance | One writer. The others are Investments rows, Type `Bank account` |
| Every broker account | One is detailed, from the Ledger. Others show their value only. A second account at Excellence is named `Excellence 2`, and its trades and statements stay out of the Ledger | Investments rows, Type `Brokerage account` |
| Pension, savings and insurance at any company | Rows are sorted by the words in Type, then Account | `accounts` for a row the words don't explain |
| Cards in use, their order, and cards left out on purpose | A card in the settings but missing from the order is shown now | `cards`, `cardOrder`, `hiddenCards` |
| The words of card bills in the bank account | A bill that isn't recognized is counted twice, with its purchases. A payment wrongly read as a bill disappears from spending. Check both directions with the real lines, privately | `cardBills` |
| Transfers between own accounts | They are not income or spending | `passThrough` |
| Insurance policies at any company | Rows with a monthly price in the Insurance tab. A savings policy with a balance belongs in Investments instead, never its value in both | Nothing |
| Pages removed, added, renamed or moved | An upgrade must not bring one back | `removedPages`; custom code for added pages and a moved Summary |
| Own categories | They keep their name and get a color of their own | Nothing |

Write the answers to a private file outside the repository. `node tools/profile-check.mjs --example` prints the format. Then:

```sh
node tools/profile-check.mjs "../private/profile.json"
```

It prints row numbers only. `STOP` must be solved before the upgrade, `ASK` needs the owner's answer, `READ` is how the release understands the row. It cannot see custom code or saved choices. Continue with the checklists above.

**The assistant** no longer contains sentences about the example owner. In 2026.12.5 and earlier it does, and for another household they are wrong: upgrade before giving it to them. Its facts about this household come from `ai` in `personal/settings.js`. It sends the whole list of purchases with a question, which a very long history will not fit.

**Safe to set without changing code:** everything in the last column of the table. **Needs the owner and a separate plan:** movements of a second bank account, holdings at a second broker, Sheet columns, scripts. See [what it does not do](compatibility.md#what-it-does-not-do) and [the proposal](accounts-proposal.md).

## Custom and legacy copies

With a proven base, compare original → current for owner edits and original → target for release changes. Without a base, compare current → target and reconstruct intended behavior with the owner. If the old app is one HTML file, inspect inline styles, scripts and configuration by feature. A file comparison alone cannot map a split or renamed module.

Build a private checklist with one row per difference.

| Example | Local behavior to preserve | Proposed merge | Proof |
|---|---|---|---|
| Custom card | Extra tile and merchant rules | Keep private image, mapping and order | Sample purchase appears once under that card |
| Edited phone menu | Extra destination | Port registration and navigation to the new menu | Open, reorder, reopen and check the destination |
| Custom Sheet column | Owner formula occupies J | Stop before adding a Ref writer. Agree on a mapping across every reader and writer | Formula and transaction IDs survive a repeat import |

If a custom change has no clear equivalent, leave the affected feature pending. Never resolve conflicts by replacing the entire app or by running a fresh installer on an existing Sheet.

## 3. Plan dependencies in order

- **Map.** The finer coasts, twelve flags and the opening view of 2026.12.5 left the release: they were one owner's. `tools/upgrade-stage.mjs` keeps them in `personal/maps.js` for an installation that had them. By hand: see that file in `app/personal.example/`.
- **Add your data.** Shown when the owner uses the [investment book](book.md#importing-files). It needs four tabs and the Sheets tool `append_values`; ask before adding either.
- **Optional bank tools.** Only when the owner asks, after [the notice](../bank-extension/README.md). Keep existing imports and customizations. Use [Arnak Bank](../bank-extension/standard/README.md) for Hapoalim, Isracard and Amex. Use [Extra Banks](../bank-extension/extra-banks/README.md) only for listed additional providers such as Leumi, Discount, Max or Cal. Ask for provider names only. Get approval before installation or fetching. Leave unsupported providers manual and verify duplicates before changing any automation.


Apply only missing steps. Read historical guides as references. Merge script changes into the owner's versions before running anything. Review each function's effects and permissions.

1. **Before Stage A.** Check Transactions I (formula), J (Ref) and K (Source id), Health and existing automations. Identify duplicate SMS or bank writers. For supported broker imports compare manual Lots and transfers against the Ledger before enabling the [statement importer](automations.md). Do not enter the same trades twice.
2. **Dynamic holdings.** Follow [Stage B](stage-b.md). Inspect holdingsPreview and unitsPreview results on a copy before linkUnits or syncHoldings. Keep unsupported brokers on their working custom path.
3. **Performance.** Check [Stage C](stage-c.md) price history, dates, currencies and deposits. Investigate changes at identical valuation times.
4. **Settings.** Review [Stage D](stage-d.md) and the [Stage D checklist](setup.md#updating-an-existing-install). Preserve storage and device settings. TA-125 is optional and shares the market job. Do not create a second timer.

5. **2026.12.4.** App files only. Read [the list by file](release-2026.12.4.md#for-customized-copies). Some figures on the summary change on purpose; compare them with the reasons given there before treating a difference as a fault.

6. **2026.12.5.** App files only, one of them new: `core/accounts.js`. Do the [financial profile](#financial-profile) first. Investments rows now go to the bank, investments or savings part by their type, so the parts and the pension total can change while the total worth stays the same. The one exception is a second Excellence account whose row used to vanish. Compare all four. [What changed, by file and by figure](compatibility.md).

7. **2026.12.6.** The app's files moved into folders and private choices into `personal/`. Read [coming from 2026.12.5 or earlier](#coming-from-2026125-or-earlier) and let the [upgrade tools](agent/upgrade.md) carry them over.
8. **2026.12.7.** App files only. The map leaves the menu when `places` in the settings has no place.
9. **2026.12.8.** App files only. Add your data takes the place of Import: the owner's AI adds documents. Does the owner choose files in the app today? Tell them, and set `fileImport: true` in `personal/settings.js` if they want to keep it. Earlier imports and their undo stay either way.
10. **2026.12.9.** App files, and a new script in the copied Sheet. Many figures were corrected, so net worth, returns, dividends and monthly totals can change on purpose: bonds and options, card bills without their purchases, subscriptions by how often they are paid, cash and lists of a broker. Write the totals down before, and compare them with the 2026.12.9 rows of the [release guide](../CHANGELOG.md).

Present a proposed file and schema change list, custom decisions, required permissions, expected numeric differences, verification and rollback. Obtain explicit approval for staging and backup. Keep deployment separately gated.

## 4. Back up and rehearse

- Save an accessible previous artifact revision and complete private files including personal/settings.js and assets. Save the clean original if available. Record account and device settings separately.
- Create a private Sheet backup preserving formulas and a named version. Save bound and standalone script sources, deployment revisions, properties and trigger inventory separately. A Sheet copy alone cannot restore every integration.
- Verify recovery in isolation before deployment. Confirm the backup opens, formulas and tab counts match and previous app files load against a safe test source. Disconnect production destinations and external calls before running copied code. Never copy live triggers into a rehearsal.
- Start from clean target files in a private staging directory. Port custom changes one by one. Never commit the merged private package. Use invented transactions first, then an authorized isolated copy for reconciliation if needed.

## 5. Acceptance and rollback

At one fixed cutoff and price set, compare before and after. Keep amounts private.

- Row counts and distinct source IDs, monthly expenses and income, bank balance, cash by currency, units by security, portfolio value and total worth.
- Existing watchlist order, favorites, alerts, privacy mode and each owner-specific test. Verify desktop and phone. Repeat a test import on fixtures and confirm no duplicate rows.
- Run the relevant [regression suites](../tests/README.md) and `node tests/upgrade-check.mjs`. A passing inventory test does not validate a live account.

Stop on unexplained differences, missing backups or unresolved conflicts. After explicit deployment approval, use the existing artifact where possible. Check the deployed file list, verify the actual account and confirm each writer runs once at the next scheduled interval. Update the [private record](owners.md#private-installation-record).

If verification fails, pause affected writers with approval, preserve new rows since the cutoff and revert the affected artifact and scripts to their recorded revisions. Restore Sheet data only if changed and with owner approval. Reconcile later transactions by ID before resuming. Verify settings and balances again, then re-enable each original writer once.

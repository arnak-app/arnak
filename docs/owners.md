# Install Arnak or bring an existing copy up to date

**New to Arnak? Start with [the README](../README.md).** This page is mostly for copies that run as a private Claude artifact, and for upgrades. GitHub distributes the source. Updating a checkout does not change an artifact, a Sheet or an Apps Script project.

| Your situation | First step |
|---|---|
| Never used Arnak | Use the new-owner prompt below and [setup](setup.md). |
| Have an artifact, Sheet or automation already | Use the upgrade prompt, even if you have no Git checkout. |
| Someone edited your copy, or the starting version is unclear | Use the same upgrade prompt. Follow the [custom and legacy path](upgrading.md#custom-and-legacy-copies). |

Use a clean GitHub download or clone of the chosen version. Do not distribute a configured folder. Keep your own working files private. Each owner needs their own accounts and permissions.

## New-owner prompt

> Only for a page inside Claude. For the copied Google Sheet use [the setup](../README.md#set-it-up).

> Help me install Arnak for my own use. Read CLAUDE.md, docs/owners.md and docs/setup.md. I am starting from scratch. Confirm your access to the source, artifact tools and Sheets. Ask together which providers, cards and features I use. Explain any unsupported parts and permission or cost implications. Build a private test with fictional data first and run the acceptance checks in docs/owners.md. Keep real accounts disconnected during testing. Ask before creating live resources or enabling optional services. Leave me a private installation record and explain how to verify my first real purchase.

## Upgrade prompt

> I already use Arnak. Assume my copy has custom code and older data layouts, and that my household differs from the example owner's.
>
> Read CLAUDE.md, docs/owners.md, docs/upgrading.md, docs/compatibility.md and CHANGELOG.md. Use the newest released version, not an unmerged branch, and tell me its commit. Work read-only until I approve a plan.
>
> 1. **Assess** my deployed files, settings, Sheet structure, scripts, scheduled tasks and saved choices. Identify the original version only if you can prove it.
> 2. **Learn my household:** every card and its order, bank and investment accounts, pension and insurance companies, and the words of card bills. Fill in the financial profile in a private file and run tools/profile-check.mjs. Show me every STOP and ASK.
> 3. **Preserve** my customizations and history, including removals, disabled features and moved tabs, by the layout checklist. If Map was removed, keep it absent. If Summary moved, keep its place and start page, once. Ask before restoring anything.
> 4. **Tell me what isn't supported** for my accounts, with options, before changing anything. Don't work around a limit on your own.
> 5. **Back up** files, settings, Sheet and scripts, and prove that each backup opens. Record how to go back.
> 6. **Show me** the differences, conflicts, expected changes in figures and any access you lack. Stop for my approval.
> 7. **Rehearse** on a private test copy. Compare totals before and after at the same moment and prices. Explain every difference by its rows. Ask me again before touching the live app.
>
> Never replace my personal/settings.js with a template, delete Sheet rows, ask for passwords or send my data to GitHub.

## New-owner walkthrough

- **Optional bank tools.** Only when the owner asks, after [the notice](../bank-extension/README.md). Keep existing imports and customizations. Use [Arnak Bank](../bank-extension/standard/README.md) for Hapoalim, Isracard and Amex. Use [Extra Banks](../bank-extension/extra-banks/README.md) only for listed additional providers such as Leumi, Discount, Max or Cal. Ask for provider names only. Get approval before installation or fetching. Leave unsupported providers manual and verify duplicates before changing any automation.


1. Confirm the Claude account supports artifacts and Google Sheets. Check actual account limits and possible charges before enabling optional search, tasks or other providers. No separate app server is required. Start with manual purchases. Leave bank access, SMS, Telegram and broker imports off until needed.
2. In a disposable private Sheet, follow [the tab map](setup.md#1-create-the-google-sheet). Match spelling and column positions. Check the current read ranges in [core/engine.js](../app/core/engine.js). A blank tab does not supply missing formulas. Use real date cells and numeric amounts. Keep computed columns free of manual entries.
3. Prepare a private copy of [the template](../app/personal.example/settings.js). Configure the test Sheet only. Follow [artifact creation](setup.md#3-create-the-artifact). Verify the test artifact cannot write to any production Sheet. If artifact creation or connector access is unavailable, stop at a prepared package and report the missing capability.
4. Use two invented Transactions rows in the current month with different merchants, positive amounts ₪40 and ₪60, category Shopping, a configured fictional card and empty flags. Use dates on or before today. Do not enter a bank debit for the same amounts. Expect two visible purchases and ₪100 in shopping after refresh. Reload again and check for duplicates. Confirm the same total on desktop and phone, and check that a manual change in test settings persists.
5. If any result differs, follow [troubleshooting](#troubleshooting). After approval, repeat with a clean private production Sheet, the owner's settings and no demo rows. Check the first real purchase against its receipt. Enable optional integrations one at a time using the setup guide. Verify each has exactly one writer.

## What belongs where

| Location | What to check |
|---|---|
| Private app/personal/settings.js | Name, Sheet ID, card mapping and order, alerts, location rules, pension note, AI context and exclusions. Merge missing keys individually, including ai.withdrawalNote. For a larger household also check hiddenCards, accounts, bankName, brokerName, cardBills and removedPages in the [financial profile](upgrading.md#financial-profile). |
| Private assets | Preserve referenced card images and their filenames. Use neutral artwork without card numbers. |
| Sheet | Transactions, category spelling, formulas, custom columns, watchlists and Alert settings. Preserve column order and protected ranges. |
| Artifact storage | Saved preferences, device-specific layout and privacy choices. Capture these before changing artifact identity. |
| Apps Script and external services | Properties, deployments, trigger owners, Drive folders, shortcuts and scheduled tasks. Keep credentials in their existing private stores. |
| Custom code | Keep a private patch or a separate private copy, with the affected file, intended behavior and an example test for each change. |

The example passThrough rule includes “tuition”. For an owner who wants every expense counted, set passThrough to the never-matching regex `/(?!)/`. Test a tuition purchase and a legitimate excluded purchase where applicable. Review sample map locations and AI background text before connecting real data. Do not blindly replace symbol names in calculation code. Check legacy price mappings against the owner's actual holdings.

## Private installation record

Keep this outside the repository. Update after every accepted release.

- Installation date, source commit, app version from app/core/version.js and private artifact revision
- Location of clean baseline, private settings, custom patches and backup
- Enabled providers, custom category rules and expected behavior
- Sheet schema differences, Apps Script versions and trigger schedule
- Acceptance checks, outstanding issues and rollback point

## Troubleshooting

| Symptom | First check |
|---|---|
| Claude cannot open GitHub | Confirm authorized access or provide a clean archive at a known commit. |
| Blank app or missing data | Confirm personal/settings.js loads before core/engine.js, the Sheet belongs to this owner and the connector can read it. Check tab names against core/engine.js. |
| Spending is wrong | Check date types, numeric amounts, passThrough, “Not mine”, category spelling, refunds and duplicate writers. |
| Investments look wrong | Compare holdings at the same prices and time. Check statement coverage, duplicates, price currency and stale quotes before any reimport. |
| Preferences disappeared | Confirm the same Claude account, artifact and device. Avoid resetting preferences during diagnosis. |
| Missing updates | Check Health, script execution history and trigger ownership. Do not add a second timer as a quick fix. |

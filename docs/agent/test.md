# Tests

Once: `npm install --prefix tests --no-save --no-package-lock playwright@1.66.1 d3@7.9.0`, then `node tests/node_modules/playwright/cli.js install chromium-headless-shell`. All data is invented; nothing reaches the network.

| Changed | Run | Time |
|---|---|---|
| Words | `node tests/language.mjs texts` | seconds |
| Any figure | `node tests/run.mjs --core` | under a minute |
| Holdings, returns | `node tests/holdings.mjs`, `node tests/performance.mjs logic`, `node tests/statements.mjs` | under a minute |
| A page, a style | `sh tests/guard.sh` (Hebrew, every screen compared with the starting version), `node tests/names.mjs` | 1–2 minutes |
| Ideas and their starting points | `node tests/ideas.mjs` (`text`: the library only) | under a minute |
| Personal folder | `node tests/personal.mjs` | seconds |
| Settings → Profile, the ways there | `node tests/profile.mjs`, `node tests/onboarding.mjs` | a minute |
| Explore and the screens it adds (`app/explore/`; its parts and ideas are made by `tools/ideas.mjs --write`) | `node tests/explore.mjs` | a minute |
| First setup, first dashboard | `node tests/onboarding.mjs` | a minute |
| Optional Telegram and Apple Pay scripts | `node tests/extras.mjs` | seconds |
| Setup tool, starter Sheet, `SKILL.md` | `node tests/setup.mjs` | half a minute |
| Reading files, bank and card files | `node tests/import.mjs`, `excel.mjs`, `importapp.mjs`, `adddata.mjs`, `cash.mjs`, `cashapp.mjs` | under a minute |
| Money assistant | `node tests/answers.mjs` | two minutes |
| Upgrade tools | `node tests/upgrade-check.mjs`, `node tests/upgrade-sim.mjs` | seconds |
| Notifications, assistant, settings, platform | the file of that name in `tests/` | under a minute |
| Before a release | `sh tests/all.sh`, then `sh tests/guard.sh`. Not at the same time | several minutes |

- Success is no `FAIL` line **and** exit code 0.
- `guard.sh` reports a change you meant to make as a difference. Look at both pictures in `tests/.out/guard*/` before allowing it.
- Never loosen a test to make it pass. If it fails now and then, find the cause: slow a page with `SLOW=8` instead of adding waits.
- A new figure needs a test that works it out separately from the app.

More: [tests/README](../../tests/README.md).

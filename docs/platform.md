# Platforms: where Arnak runs

The app never talks to Claude or Google itself. It asks `window.ArnakPlatform`, which one file fills. There are two: `app/platform/claude/connector.js` for a page inside Claude, and `apps-script/app/connector.js` for the owner's own Google Sheet. To run Arnak somewhere else, write another file with the same parts and load it in its place in `index.html`. Nothing else changes: `tests/platform.mjs` and `guard.mjs --platform=script` run the whole app without Claude.

## The contract

Every part is a function that returns a promise. `null` means "not available here": the app then hides that feature.

| Part | Gives | Needed |
|---|---|---|
| `sheets()` | the Google Sheet (below) | yes |
| `choices()` | the saved choices of this person: one record (below) | yes, or choices stay on the device |
| `record(name)` | a shared record. Only `deposits` is asked for, by older installations | no |
| `assistant()` | `{ limits() → { tools, images }, ask(messages, { signal, tools, images, onText }) → { text, truncated } }` | no |
| `web()` | `{ search({ objective, queries, signal }), read({ url, objective, signal }) }` for the assistant's news | no |
| `dictation()` | `{ start(), stop(), onPartial(f), onFinal(f), onState(f) }` | no |
| `desktop()` | installing as a desktop app | no |

Six are not promises: `ask` (only where short answer tabs for the owner's own AI can be kept: `{ on, call(what, data) }`; Settings then shows Money assistant, off until the owner switches it on: [ask](ask.md)), `from()` (when the figures on the screen were read, as long as they are those of an earlier opening; 0 once they are new. Optional), `versions` (only where the app can install its own updates: `{ now, previous, install(file), back() }`; Settings then shows Update Arnak), `has` (what the Sheet part can do besides reading and writing: `['append']`; it must be known before the Sheet answers), `name` (a short word) and `restart()`, which opens the app again after a language change. Inside a Google Apps Script page `location.reload()` shows an empty page, so there it must open the web app's own address.

**`sheets()`**
- `watch(range, { data(rows, at), error(e) })` → a function that stops it. Calls `data` now and again whenever the range changed. Polling is fine.
- `read(range)` → `{ rows, at }`, fresh. `write(range, rows)`. `refresh(range)`: read it again soon. `append(range, rows)`: add rows below the last one, never over an existing one (for imports; without it in `has` importing is hidden).
- `rows` are arrays of cells as the Sheet displays them; `at` is the time in ms.

**A record** has `get()`, `set(value)`, `update(changes, was)`, `onSnapshot(f)`, and `fresh()` where `get()` gives what the page already has: the same, read again now. `was` (optional to use) holds, as JSON text, what the page thinks is stored for some names; if another device was earlier, save nothing, tell the page what is there now and fail with the code `behind`. `get` and `f` give `{ exists, data(), metadata: { fromCache, hasPendingWrites } }`. `update` merges objects, keeps names with dots whole, and fails with the code `invalid_argument` when nothing was saved yet.

**Errors** are `{ code, lost }`. `no_tab` = the Sheet has no such tab; that isn't a failure, the owner simply doesn't have it. Other codes: `not_connected`, `expired`, `permission`, `choose`, `blocked`, `too_large`, `unavailable`, `failed`. `lost: true` when data read before must leave the screen (access was taken away).

## In the owner's own Google Sheet

`apps-script/app/` holds it. Nothing of it is hosted by anyone else, and it needs no AI subscription and no computer that stays on.

| File | Where it runs |
|---|---|
| `Code.gs` | In the script of the Sheet, pasted once. Serves the page, reads ranges, writes only to the tabs an import and the watchlist need, installs versions. Every function first checks that the visitor is the owner |
| `loader.js`, `opening.css` | In the page, first. Starts reading at once, takes the app from the device or the Sheet, runs the first setup for a new owner (below) |
| `connector.js` | In the page. The contract above |
| `ask-skill.md` | Nowhere: the text an owner copies for their AI ([ask](ask.md)) |
| `d3.min.js` | In the page. The chart library, so that nothing is fetched from elsewhere (fonts come from Google) |

`tools/lib/google.mjs` packs the app and the owner's `personal/` folder into one text file, `Arnak app.txt`. The script checks its fingerprint and keeps it in the hidden tab `App code`, with the version before. `App data` holds settings and choices. `Index` knows by formula which tabs hold only headings, so they aren't opened: opening each one costs time.

**The ready-made Sheet.** `node tools/arnak.mjs template FOLDER` makes the files for one Sheet that new owners copy (**File → Make a copy**); the script comes along, so nothing is uploaded or pasted. Its first two tabs show the steps with pictures, in English and in Hebrew: words in `starter/steps.json`, drawings by `tools/step-pictures.mjs`. For a release: turn `Arnak template.xlsx` into a Google Sheet, paste `Arnak script.txt` and `appsscript.json` into its script project, name the project Arnak, and never deploy it or open its page: that would put your own settings in everybody's copy. Sharing it is publishing: only with the maintainer's yes. A copy doesn't depend on the original afterwards.

**The first setup.** `app/setup/setup.js` with its words and look travels in the first page as `setup`, and only until the owner has answered; it saves nothing itself. `loader.js` gives it what to do:

- After each step the answers go to the choice `setup` (`apiPrefs`), so a stopped setup goes on where it was. At the end the choices are saved first and `apiSetup` last: a failure leaves the setup open.
- `track` decides the first menu and which cards are shown. `core/first.js` answers `on()` only for owners with `setup.done`; for everybody else the app is as before.
- A Sheet that already holds money (`used` in `Code.gs`) gets the short version: name, country, currency. No choice is saved, so nothing is hidden or moved.
- Sample data is made in the page and never written. A typed balance is one row in `Accounts` or `Debts` whose ID starts with `typed-`; when a file brings the same kind of account, the owner is asked whether it is the same one.
- `Settings → Profile` changes every answer. The currency only while the Sheet holds no amounts, because amounts are never converted.

**On the device** only the app's own files are kept. Figures, settings and choices come from Google at every opening, and Google tells the browser not to store the page. Without a connection there is an explanation and no old figures.

**A quick opening.** Google needs about a second of its own before any page of a script appears, also an empty one. What Arnak adds is kept small:

- `doGet` doesn't open the Sheet. It uses a packet in the script's own storage (Script Properties, in the owner's Google account): loader, settings and choices. Every opening compares it with the Sheet, so a change made in `App data` by hand shows from the next opening. Any function that writes `App data` ends with `packet_(ss)`.
- The same storage holds the Summary's rows as they were last read, with the time. The page shows them at once under "Figures from 14:02. Updating…" and reads the Sheet at the same moment. If that fails, the time and the reason stay. Every write by the page removes them.
- The app's own files travel packed, from Google's fast memory (`CacheService`, a few hours), the script's two other stores (`apiKeep`, up to 960 KB packed) or the Sheet. From the first two they come inside the page, because an iPhone doesn't keep them between openings from its icon. Otherwise the page asks for them, unless the device has them.
- Coming back after two minutes reads the figures again without rebuilding the page.

**Limits.** No assistant, voice or news. Google shows a line above the page on personal accounts. An iPhone shows a letter as the home screen icon. More than one Google account signed in at once can stop the page from opening. `tests/google.mjs` runs all of it on a pretend Google, `tests/bottom.mjs` checks the space above the phone's menu; a real Google and a real phone have to be checked by a person.

Google's command line tool (clasp) could make the Sheet and put the page online by itself, but its built-in sign-in [ends on March 1, 2027](https://github.com/google/clasp/pull/1188). After that every owner would need a Google Cloud project, so it isn't used.

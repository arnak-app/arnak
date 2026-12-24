# personal/: everything that is only yours

Copy this folder to `app/personal/`. Git ignores it, and an upgrade must never replace or delete it.

| File | For |
|---|---|
| `settings.js` | name, Sheet ID, language and region, cards, accounts, removed pages, facts for the assistant |
| `words.js` | any label of the app in your own words |
| `style.css` | colors, sizes, spacing, a font of your own |
| `pictures.js` | your logo, and logos of shops and holdings. The picture files lie beside it |
| `maps.js` | finer coasts, flags and the opening view of the spending map |
| `extra.js` | your own cards and pages, and other behaviour |
| `CHANGES.md` | the list of stock files you changed anyway, and why |

**For an AI making a change:** use the first of these that can do it: the app's own Settings window → `settings.js` → `words.js` → `style.css` → `extra.js`. Change a stock file only when none of them can, and then add a line to `CHANGES.md` in the same step: at an upgrade that list is what must be carried over by hand. Keep the owner's data out of every other folder.

Moved and resized cards, the menu, the start page and the language are chosen in the app and saved with the person's account, not here.

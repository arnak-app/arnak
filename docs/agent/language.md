# Language, dates and money

- Every visible text is a key in both `text/he.js` and `text/en.js`, used as `$t('area.name', { x })` in code and `{{area.name}}` in `index.html`. Never write a sentence in a page file.
- Write each language on its own, the way a native product would say it. Don't translate word for word, and check the length on a phone.
- Reuse a key only when the meaning is the same.
- Direction: use `inline-start` / `inline-end`, or the variables already in the styles. Not `left` / `right`. In code: `ArnakText.rtl`.
- Dates: `ArnakText.short(iso)`. Money: `M.ils(amount)`. Percent: `M.P1(share)`. Don't build them by hand.
- `region` in `personal/settings.js`: `language`, `currency`, `country`, `timeZone`, `dateFormat`. The currency is the one the Sheet is **kept in**. It never converts.
- Not translated: names from the bank or the Sheet, tab names, category names as stored, `rules/`.

**Another language:** copy `text/en.js` to `text/xx.js` (the first line registers the language), translate the values, and add its `<script>` beside the others. Settings offers it by itself. Then read `core/text.js`: every language except Hebrew runs left to right and writes dates the English way.

Tests: `node tests/language.mjs texts` finds a missing or unused key in seconds. `app` and `screens` open every page in both languages. `node tests/names.mjs` checks long names.

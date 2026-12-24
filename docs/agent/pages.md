# Change or add a stock page

For one owner's wish use [personalize](personalize.md) instead.

**How a page is drawn.** The HTML in `app/index.html` marks places with `data-draw="name"`. A file in `app/ui/pages/` fills them with `dash.draw('name', (box) => { … })`. It runs again whenever data changes, so it must be able to run twice. Numbers come from `dash.data('id')`.

**Change a card:** find its page in the [map](map.md), search for the `dash.draw` name, edit. Its place and size on the grid: `ui/cards-pages.js` (`s-…`, `b-…` ids), or `ui/cards-investments.js`. An owner's saved layout wins over a new default.

**Add a page**
1. One entry in `LIST` in `core/modules.js`: `id`, `icon`, `name`, `group` (`main` or `fixed`), `phone` (`tab`, `more`, `off`), `needs` (data ids), and `optional: true` to keep it off until chosen.
2. `<section class="mn-page" id="…">` in `index.html`, a new file in `ui/pages/`, and its `<script>` beside the others.
3. A phone screen in `ui/phone.js`. See [phone](phone.md).
4. Its calculations: see [data](data.md).

**Add a setting:** one line in `DEFS` in `core/settings.js`, one row in `ui/settings/settings.js`.

**Words** go in both dictionaries, never in the page: [language](language.md).
**Look:** follow the [design checklist](../design-checklist.md). Use the existing colors, spacing and card styles.

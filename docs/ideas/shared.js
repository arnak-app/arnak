/* Data for ideas: an own tab of the Sheet, sums. `node tools/ideas.mjs add ID` puts it in app/personal/extra.js once, above the ideas that use it. It never writes to the Sheet. */
window.My = (function () {
  const M = window.MN, el = M.el, dash = window.dash, FRESH = 10 * 60e3;
  /* An own tab of the Sheet. My.tab('My invoices', { Client: 'text', Amount: 'amount', Due: 'date' }) → a function that gives
     { status: 'loading' | 'ok' | 'none' | 'error', rows, missing }.  none = there is no such tab, or it is empty. missing = columns the tab doesn't have.
     Columns are found by their heading. Kinds: text, date, amount (in the currency of the Sheet), number (anything else, or money with a currency column).
     A row: { row, Client, Amount, Due, text: { as written }, bad: [headings of cells with something written that can't be read] }. An empty or unreadable cell is null, never 0. */
  function tab(name, cols) {
    const s = { status: 'loading', rows: [], missing: [] }; let at = 0, busy = false;
    const read = { text: (v) => v, date: (v) => window.mnDay(v).slice(0, 10) || null, amount: (v) => window.mnMoney(v), number: (v) => window.mnNum(v) };
    function take(values) {
      const head = (values[0] || []).map((h) => String(h).trim().toLowerCase()), at = Object.fromEntries(Object.keys(cols).map((c) => [c, head.indexOf(c.toLowerCase())]));
      s.missing = values.length ? Object.keys(cols).filter((c) => at[c] < 0) : []; s.status = !values.length ? 'none' : s.missing.length ? 'error' : 'ok';
      s.rows = s.status !== 'ok' ? [] : values.slice(1).map((r, i) => {
        const o = { row: i + 2, text: {}, bad: [] }; let any = false;
        for (const c in cols) { const v = String(r[at[c]] ?? '').trim(), empty = !v || /^[-\u2212\u2013\u2014]+$/.test(v), x = empty ? null : read[cols[c]](v); o[c] = x ?? null; o.text[c] = v; if (!empty) { any = true; if (x == null) o.bad.push(c); } }
        return any ? o : null;
      }).filter(Boolean);
    }
    async function load() {
      busy = true;
      try { take(await window.ArnakData.read("'" + name.replace(/'/g, "''") + "'!A:Z")); at = Date.now(); }
      catch (e) {
        if (e.message === 'no_platform' && window.ArnakData.errors.transactions !== 'no_platform') return;          // the Sheet isn't connected yet: tried again when the first tab arrives
        at = Date.now(); if (e.code === 'no_tab') { s.status = 'none'; s.rows = []; } else if (e.lost || s.status !== 'ok') { s.status = 'error'; s.rows = []; }
      } finally { busy = false; }
      dash.setParams({});          // draw again
    }
    dash.onData(() => { if (!busy && Date.now() - at > FRESH) load(); });
    return () => s;
  }
  const cents = (v) => Math.round(v * 100) / 100, sum = (rows) => cents(rows.reduce((s, r) => s + r.amount, 0)), same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  /* payments of imported accounts that no total holds, because their day has no exchange rate: { date, what, category, card }. A total without them is partial, see My.partial */
  const lost = (test) => (window.mnLost ? window.mnLost('spending', test) : []);
  const ready = (...d) => d.every((x) => x.status === 'ok');
  /* words of a page: My.words({ en: {…}, he: {…} }) gives those of the app's language, else English */
  const words = (w) => w[(document.documentElement.lang || 'en').slice(0, 2)] || w.en;
  const say = (x) => (x && typeof x === 'object' ? words(x) : x);
  return { tab, cents, sum, same, lost, ready, words, say };
})();

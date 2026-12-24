/* Arnak · does a price history belong to this security? The prices the owner paid are held against the closing prices around those days. Pure functions.
   A purchase happens during the day, so it may stand a little outside the closing prices: between the lowest and the highest close of the day before, that day and the day after, 5% wider on both sides.
   Nothing is corrected here. A history that doesn't fit is refused, with the likely reason; the owner decides what is true. */
(function (root) {
  'use strict';
  const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5, ROOM = 0.05, NEAR = 7, mid = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  /* the closes around a day: the last one before it, its own, the next one. None further than 7 days away */
  function around(series, day) { let i = series.findIndex(([d]) => d >= day); if (i < 0) i = series.length; const own = series[i] && series[i][0] === day; return [series[i - 1], own ? series[i] : null, series[i + (own ? 1 : 0)]].filter((p) => p && Math.abs(days(p[0], day)) <= NEAR).map((p) => p[1]); }
  function against(series, trades, factor) {
    const seen = [], off = [];
    for (const t of trades) { const c = around(series, t.date); if (!c.length) continue; const p = t.price / factor(t.date), lo = Math.min(...c), hi = Math.max(...c), fits = p >= lo * (1 - ROOM) && p <= hi * (1 + ROOM); seen.push(t); if (!fits) off.push({ ...(t.row ? { row: t.row } : {}), date: t.date, price: t.price, close: p > hi ? hi : lo, ratio: p / (p > hi ? hi : lo) }); }
    return { seen: seen.length, off };
  }
  const unit = (r) => Math.abs(r / 100 - 1) < 0.1 || Math.abs(r * 100 - 1) < 0.1;
  /* the number of new shares for each old one, when a ratio looks like a split: 2, 3, 10, 1.5, or one for several */
  const likeSplit = (r) => { const up = r >= 1 ? r : 1 / r, n = [1.5, 2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 25, 30, 50].find((k) => Math.abs(up / k - 1) <= 0.07); return n ? (r >= 1 ? n : 1 / n) : null; };
  /* series: [[day, price]] in the security's own currency, sorted. trades: [{ date, price }]. splits: [[day, factor]] the owner's own movements show.
     → { fit, why, seen, off, k, series: 'rewritten' | 'as_traded' }
       fit: 'good' = most purchases agree (off names the others) · 'unknown' = no purchase to hold it against · 'bad' = it isn't used
       why: 'unit' = a hundred times too much or too little · 'split' = before some day the prices differ by a whole number (k), and no split is in the movements · 'other' = another security, or wrong prices */
  function check(series, trades, splits = []) {
    const T = trades.filter((t) => t.price > 0 && t.date), ways = [['rewritten', (d) => splits.reduce((f, [s, k]) => (d < s ? f * k : f), 1)], ...(splits.length ? [['as_traded', () => 1]] : [])].map(([name, f]) => weigh(series, T, { series: name, ...against(series, T, f) })), rank = (w) => (w.fit === 'good' ? 0 : w.fit === 'unknown' ? 1 : w.why === 'other' ? 3 : 2); return ways.reduce((a, b) => (rank(b) < rank(a) || (rank(b) === rank(a) && b.off.length < a.off.length) ? b : a));
  }
  function weigh(series, T, w) {
    if (!w.seen) return { ...w, fit: 'unknown', why: '', k: null }; const { off, seen } = w, r = off.length ? mid(off.map((o) => o.ratio)) : 1, same = off.filter((o) => Math.abs(o.ratio / r - 1) <= 0.07).length === off.length;
    if (off.length && same && unit(r)) return { ...w, fit: off.length === seen ? 'bad' : 'good', why: off.length === seen ? 'unit' : '', k: null };
    /* a split nobody wrote down: every purchase before some day is off by the same whole number, and none after it */
    const last = off.reduce((d, o) => (o.date > d ? o.date : d), ''), early = off.length && same && likeSplit(r), clean = early && !T.some((t) => t.date <= last && around(series, t.date).length && !off.some((o) => o.date === t.date && o.price === t.price)); if (clean) return { ...w, fit: 'bad', why: 'split', k: early };
    return { ...w, fit: off.length * 2 < seen ? 'good' : 'bad', why: off.length * 2 < seen ? '' : 'other', k: null };
  }
  /* does a history cover the days it is needed for? from: its first day, when it begins too late; to: its last day, when it ends too early; hole: the longest time without a price, when that is more than 7 days */
  function cover(series, from, to) {
    if (!series || !series.length) return { state: 'none', from: '', to: '', hole: null }; const a = series[0][0], b = series[series.length - 1][0]; let hole = null; for (let i = 1; i < series.length; i++) if (series[i][0] > from && series[i - 1][0] < to) { const n = days(series[i - 1][0], series[i][0]); if (n > NEAR && (!hole || n > hole.n)) hole = { from: series[i - 1][0], to: series[i][0], n }; }
    const late = days(from, a) > NEAR ? a : '', short = days(b, to) > NEAR ? b : ''; return { state: late || short || hole ? 'part' : 'all', from: late, to: short, hole };
  }
  const API = { check, cover, around };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakPriceCheck = API;
})(typeof window !== 'undefined' ? window : globalThis);

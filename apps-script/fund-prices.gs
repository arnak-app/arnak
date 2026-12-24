/**
 * Arnak · daily prices of Tel Aviv index funds, each checked against its index before it is used (Google Apps Script, no AI, free).
 * Google Finance has these prices, but some of them are wrong by a factor of 10 or 100. A wrong price is never stored as good and never repaired:
 * it is written down as "rejected", the app keeps using the last good one, and Health (key fund_prices) says so until a good price arrives.
 * Tab "Fund prices":
 *   A:G  Date | Symbol | Price (agorot) | Index | Status | Source | Note      one row per trading day; the app reads only Status "ok"
 *   I:O  Symbol | Fund on Google | Index on Google | Price now | Last trade | Index now | Index last trade      live cells, one row per fund
 * The check: since the last good price, the fund must have moved like its index, within FP_TOL. Both must have traded on the day being stored.
 * Runs inside marketDaily() (market.gs, ~06:40), so there is no timer of its own. Running it twice changes nothing.
 *   setupFundPrices()   once: creates the tab with the TA-125 fund.
 *   checkFundHistory()  once, after pasting older prices into A:D (and F): fills the empty Status cells by the same check.
 */
var FP_TAB = 'Fund prices', FP_TOL = 0.015, FP_TZ = 'Asia/Jerusalem', FP_OLD = 7;
var FP_HEAD = ['Date', 'Symbol', 'Price (agorot)', 'Index', 'Status', 'Source', 'Note'];
var FP_FUNDS = [['TA125', 'TLV:KSM.F74', 'TLV:137']];

function setupFundPrices() {
  var ss = SpreadsheetApp.getActive(), t = ss.getSheetByName(FP_TAB); if (t) return 'already there';
  t = ss.insertSheet(FP_TAB); t.getRange(1, 1, 1, 7).setValues([FP_HEAD]); t.getRange(1, 9, 1, 7).setValues([['Symbol', 'Fund on Google', 'Index on Google', 'Price now', 'Last trade', 'Index now', 'Index last trade']]);
  t.getRange(1, 1, t.getMaxRows(), 1).setNumberFormat('@'); [13, 15].forEach(function (c) { t.getRange(1, c, t.getMaxRows(), 1).setNumberFormat('yyyy-mm-dd hh:mm'); });
  t.getRange(2, 9, FP_FUNDS.length, 7).setValues(FP_FUNDS.map(function (f, i) { var n = i + 2, g = function (c, what) { return '=IFERROR(GOOGLEFINANCE($' + c + n + ',"' + what + '"),"")'; }; return [f[0], f[1], f[2], g('J', 'price'), g('J', 'tradetime'), g('K', 'price'), g('K', 'tradetime')]; }));
  return 'created';
}

/* pure: may this price be used? last = the newest good row that has an index value. → [status, note] */
function fpJudge(last, price, index) {
  if (!(price > 0)) return ['rejected', 'אין מחיר'];
  if (!last) return ['ok', 'first price: nothing to compare it with'];
  if (!(index > 0)) return ['unverified', 'אין ערך של המדד להשוואה'];
  var gap = (price / last.price) / (index / last.index) - 1;
  return Math.abs(gap) <= FP_TOL ? ['ok', ''] : ['rejected', (gap < 0 ? 'נמוך' : 'גבוה') + ' ב-' + (Math.abs(gap) >= 0.1 ? Math.round(Math.abs(gap) * 100) : (Math.abs(gap) * 100).toFixed(1)) + '% מהמדד'];
}
function fpRows_(t) { var n = t.getRange(1, 1, t.getLastRow(), 1).getDisplayValues(), k = n.length; while (k > 1 && !n[k - 1][0]) k--; if (k < 2) return []; var v = t.getRange(2, 1, k - 1, 7).getValues(), d = n; return v.map(function (r, i) { return { row: i + 2, date: d[i + 1][0].slice(0, 10), symbol: r[1], price: Number(r[2]), index: Number(r[3]) || 0, status: String(r[4]).trim(), note: r[6] }; }); }
/* a trade time: a date, or the sheet's plain number for it when the cell has no date format (days since 30.12.1899, in the sheet's own time) */
function fpDay_(v) { return v && v.getTime ? Utilities.formatDate(v, FP_TZ, 'yyyy-MM-dd') : typeof v === 'number' && v > 40000 ? new Date(Math.floor(v - 25569) * 864e5).toISOString().slice(0, 10) : ''; }
function fpHe_(d) { return Number(d.slice(8, 10)) + '.' + Number(d.slice(5, 7)); }

/* called by market.gs, which holds the script lock. Never throws: another script's work must not stop because of a fund */
function fundPrices_(ss) {
  var t = ss.getSheetByName(FP_TAB); if (!t) return;                                             // not set up: nothing to do and nothing to report
  var now = new Date(), stamp = Utilities.formatDate(now, FP_TZ, 'yyyy-MM-dd HH:mm'), today = stamp.slice(0, 10), bad = [], added = 0;
  try {
    fpHealth_(ss, { attempt: stamp, status: 'running' });
    t.getRange(2, 9, 20, 7).getValues().forEach(function (q) {
      if (!q[0]) return;
      var mine = fpRows_(t).filter(function (r) { return r.symbol === q[0]; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }), good = mine.filter(function (r) { return r.status === 'ok'; }), base = good.filter(function (r) { return r.index > 0; }).pop(), newest = mine[mine.length - 1], day = fpDay_(q[4]), iday = fpDay_(q[6]);
      /* the price of a day is final only after the exchange closed; before that Google shows a price that still moves */
      if (day && (!newest || day > newest.date) && day <= today && !(day === today && stamp.slice(11) < '18:00')) {
        var price = typeof q[3] === 'number' ? q[3] : 0, index = iday === day && typeof q[5] === 'number' ? q[5] : 0, j = good.length && !base ? ['unverified', 'אין ערך של המדד להשוואה'] : fpJudge(base, price, index);
        var row = { date: day, symbol: q[0], price: price, index: index, status: j[0], note: j[1] }; t.getRange(fpLast_(t) + 1, 1, 1, 7).setValues([[day, q[0], price || '', index || '', j[0], 'Google Finance', j[1]]]);
        added++; newest = row; if (j[0] === 'ok') good.push(row);
      }
      /* the report describes the tab, not only this run, so a refused price stays reported over a weekend */
      var use = good.length ? good[good.length - 1].date : '', using = use ? '. בשימוש: ' + fpHe_(use) : '';
      if (newest && newest.status !== 'ok') bad.push('המחיר של ' + fpHe_(newest.date) + (newest.status === 'rejected' ? ' נדחה: ' : ' לא אומת: ') + newest.note + using);
      else if (!day) bad.push('אין מחיר מ-Google' + using);
      else if (iday > day) bad.push('אין מחיר ל-' + fpHe_(iday) + using);
      else if (!use || (Date.parse(today) - Date.parse(use)) / 864e5 > FP_OLD) bad.push('אין מחיר חדש' + using);
    });
    var f = { finished: stamp, status: bad.length ? 'partial' : added ? 'ok' : 'no-change', error: bad.join('; ') }; if (!bad.length) f.success = stamp; fpHealth_(ss, f);
  } catch (e) { try { fpHealth_(ss, { finished: stamp, status: 'failed', error: String(e && e.message || e).slice(0, 200) }); } catch (e2) {} }
}
function fpLast_(t) { var r = fpRows_(t); return r.length ? r[r.length - 1].row : 1; }

/* older prices pasted by hand: every row without a Status gets one, in date order. Rows that already have one are left alone */
function checkFundHistory() {
  var ss = SpreadsheetApp.getActive(), t = ss.getSheetByName(FP_TAB), rows = fpRows_(t), base = {}, n = { ok: 0, rejected: 0, unverified: 0 };
  rows.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.row - b.row; }).forEach(function (r) {
    if (!r.status) { var j = fpJudge(base[r.symbol], r.price, r.index); r.status = j[0]; r.note = j[1]; r.fresh = true; n[j[0]]++; }
    if (r.status === 'ok' && r.index > 0) base[r.symbol] = r;
  });
  if (rows.length) { var e = t.getRange(2, 5, rows.length, 3).getValues(); rows.forEach(function (r, i) { if (r.fresh) { e[i][0] = r.status; e[i][2] = r.note; } }); t.getRange(2, 5, rows.length, 3).setValues(e); }
  return n.ok + ' ok, ' + n.rejected + ' rejected, ' + n.unverified + ' without an index value';
}
function fpHealth_(ss, f) {
  var h = ss.getSheetByName('Health'); if (!h) return;
  var keys = h.getRange(1, 1, Math.max(h.getLastRow(), 1), 1).getDisplayValues().map(function (r) { return r[0]; }), row = keys.indexOf('fund_prices') + 1;
  if (row < 1) { row = h.getLastRow() + 1; h.getRange(row, 1, 1, 2).setValues([['fund_prices', 'Fund prices']]); h.getRange(row, 8).setValue('26'); }
  var col = { attempt: 3, finished: 4, success: 5, status: 6, error: 7 };
  Object.keys(f).forEach(function (k) { h.getRange(row, col[k]).setValue(f[k]); });
}

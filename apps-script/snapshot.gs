/**
 * Arnak · daily net worth snapshot (Google Apps Script, bound to the Money Tracker sheet).
 *
 * Once a day it copies the value of every part of your net worth into the "Net worth history" tab, as plain numbers,
 * so history survives later price changes. Same definitions as the app:
 *   - every row of the Investments tab (column D "Value"), grouped "investments" (Excellence…) or "pension & savings";
 *   - the bank balance = the newest Bank-tab row that has a balance (column F), by date + time.
 * Rules:
 *   - one snapshot per Israel calendar day: running it again the same day changes nothing (idempotent, with a lock);
 *   - a missing value is written as an EMPTY cell with status "missing" — never as 0;
 *   - each part gets a status: verified, estimated (the sheet says so), stale (older than its normal refresh) or missing;
 *   - a TOTAL row adds up the parts that exist and says "complete" or "partial (N missing)".
 * Long format (one row per part per day), so new holdings just appear as new rows — no migration needed.
 * It also reports to the Health tab (row with key nw_snapshot): attempt, finish, success, status, error.
 *
 * Setup: paste this file into the sheet's Apps Script project, then run setupSnapshot() once (creates the daily timer).
 */
var NW_TZ = (typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties().getProperty('ARNAK_TZ')) || 'Asia/Jerusalem';                 // another country: set the script property ARNAK_TZ, e.g. America/New_York
var NW_TAB = 'Net worth history';
var STALE_DAYS = { investments: 4, 'pension & savings': 100, bank: 8 };

function setupSnapshot() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'snapshotNetWorth') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('snapshotNetWorth').timeBased().everyDays(1).atHour(23).nearMinute(30).inTimezone(NW_TZ).create();
}

function snapshotNetWorth() {
  var ss = SpreadsheetApp.getActive();
  var now = new Date(), today = Utilities.formatDate(now, NW_TZ, 'yyyy-MM-dd'), stamp = Utilities.formatDate(now, NW_TZ, 'yyyy-MM-dd HH:mm');
  nwHealth_(ss, { attempt: stamp, status: 'running', error: '' });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { nwHealth_(ss, { finished: stamp, status: 'failed', error: 'another snapshot was still running' }); return; }
  try {
    var out = ss.getSheetByName(NW_TAB);
    if (!out) throw new Error('tab "' + NW_TAB + '" not found');
    var dates = out.getLastRow() > 1 ? out.getRange(2, 1, out.getLastRow() - 1, 1).getDisplayValues() : [];
    if (dates.some(function (r) { return r[0] === today; })) {           // already taken today: change nothing, but keep its warning
      var all = out.getRange(2, 1, out.getLastRow() - 1, 6).getDisplayValues();
      var tot = all.filter(function (r) { return r[0] === today && r[2] === 'TOTAL'; })[0];
      var part = tot && /^partial/.test(tot[5]);
      nwHealth_(ss, { finished: stamp, success: stamp, status: part ? 'partial' : 'no-change', error: part ? 'today\'s snapshot is ' + tot[5] : '' });
      return;
    }
    var rows = nwCollect_(ss, today);
    var present = rows.filter(function (r) { return r.value !== null; });
    var missing = rows.length - present.length;
    var total = present.reduce(function (s, r) { return s + r.value; }, 0);
    var counts = ['estimated', 'stale'].map(function (k) { var n = rows.filter(function (r) { return r.status === k; }).length; return n ? n + ' ' + k : ''; }).filter(String).join(', ');
    var values = rows.map(function (r) { return [today, stamp, r.component, r.group, r.value === null ? '' : r.value, r.status, r.asOf, r.source, r.note]; });
    values.push([today, stamp, 'TOTAL', 'total', present.length ? Math.round(total * 100) / 100 : '', missing ? 'partial (' + missing + ' missing)' : 'complete', '', 'sum of the parts above', counts]);
    out.getRange(out.getLastRow() + 1, 1, values.length, 9).setValues(values);
    nwHealth_(ss, { finished: stamp, success: stamp, status: missing ? 'partial' : 'ok', error: missing ? missing + ' part(s) had no value' : '' });
  } catch (e) {
    nwHealth_(ss, { finished: stamp, status: 'failed', error: String(e && e.message || e).slice(0, 200) });
    throw e;
  } finally {
    lock.releaseLock();
  }
}

/* the parts of net worth, with the app's own definitions; exported for the tests */
function nwCollect_(ss, today) {
  var num = function (s) { if (s === null || s === undefined || s === '') return null; var n = Number(String(s).replace(/[^0-9.\-]/g, '')); return isFinite(n) && String(s).replace(/[^0-9]/g, '') !== '' ? (/\([^()]*\d[^()]*\)/.test(s) ? -Math.abs(n) : n) : null; };      // brackets around a number: below zero
  var age = function (d) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(d || '')); if (!m) return null; return (Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10)) - Date.UTC(+m[1], m[2] - 1, +m[3])) / 864e5; };
  var judge = function (value, group, asOf, text) {
    if (value === null) return 'missing';
    if (/estimat/i.test(text)) return 'estimated';
    var a = age(asOf);
    if (a === null || a > STALE_DAYS[group]) return 'stale';
    return 'verified';
  };
  var rows = [];
  var inv = ss.getSheetByName('Investments').getDataRange().getDisplayValues().slice(1);
  inv.forEach(function (r) {
    if (!r[0]) return;
    var group = /^Excellence/.test(r[0]) ? 'investments' : 'pension & savings', value = num(r[3]);
    rows.push({ component: r[0], group: group, value: value, status: judge(value, group, r[4], r[2] + ' ' + r[5]), asOf: r[4] || '', source: 'Investments', note: value === null ? 'no value in the sheet' : '' });
  });
  var bank = ss.getSheetByName('Bank').getDataRange().getDisplayValues().slice(1)
    .filter(function (r) { return r[0] && num(r[5]) !== null; })
    .sort(function (a, b) { return (a[0] + a[1]) < (b[0] + b[1]) ? -1 : (a[0] + a[1]) > (b[0] + b[1]) ? 1 : 0; });
  var last = bank[bank.length - 1];
  var bv = last ? num(last[5]) : null;
  rows.push({ component: 'Bank balance', group: 'bank', value: bv, status: judge(bv, 'bank', last ? last[0] : '', ''), asOf: last ? last[0] + (last[1] ? ' ' + last[1] : '') : '', source: 'Bank', note: bv === null ? 'no balance row in the Bank tab' : '' });
  return rows;
}

/* updates the nw_snapshot row of the Health tab (only the fields given) */
function nwHealth_(ss, f) {
  var h = ss.getSheetByName('Health'); if (!h) return;
  var keys = h.getRange(1, 1, Math.max(h.getLastRow(), 1), 1).getDisplayValues().map(function (r) { return r[0]; });
  var row = keys.indexOf('nw_snapshot') + 1;
  if (row < 1) { row = h.getLastRow() + 1; h.getRange(row, 1, 1, 2).setValues([['nw_snapshot', 'Net worth snapshot']]); h.getRange(row, 8).setValue('26'); }
  var col = { attempt: 3, finished: 4, success: 5, status: 6, error: 7 };
  Object.keys(f).forEach(function (k) { h.getRange(row, col[k]).setValue(f[k]); });
}

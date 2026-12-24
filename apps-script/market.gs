/**
 * Arnak · daily market data (Google Apps Script, no AI, free sources).
 * Every morning (~06:40) it adds yesterday's closing prices to the 'Market data' tab as plain numbers, so history never
 * depends on GOOGLEFINANCE's history (which Google doesn't support for scripts). Columns A…: Date, USDILS, then one per symbol; symbols added later (holdings.gs) go from column U on.
 *   prices: today's GOOGLEFINANCE cells to the right of the table (P: symbol, Q: Google symbol, R: price, S: time of last trade);
 *   dollar rate: the Bank of Israel's official daily rate (free, public), also used to correct earlier days.
 * Running it twice changes nothing. A symbol without a price stays empty, never 0. Reports to the Health tab (key market).
 * If another script holds the lock, it tries again every 10 minutes, 6 times, and says so in Health; after that the run counts as failed.
 * Setup: run setupMarket() once.
 */
var MK_TZ = 'Asia/Jerusalem', MK_TAB = 'Market data', MK_BOI = 'https://edge.boi.gov.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.STATISTICS/EXR/1.0/RER_USD_ILS?format=csv&startperiod=';

function setupMarket() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'marketDaily') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('marketDaily').timeBased().everyDays(1).atHour(6).nearMinute(40).inTimezone(MK_TZ).create();
}
/* the bank's CSV → { 'YYYY-MM-DD': rate } */
function mkRates_(csv) {
  var lines = String(csv).trim().split(/\r?\n/), h = lines[0].replace(/^\uFEFF/, '').replace(/"/g, '').split(','), d = h.indexOf('TIME_PERIOD'), v = h.indexOf('OBS_VALUE'), out = {};
  if (d < 0 || v < 0) throw new Error('Bank of Israel: unexpected format');
  lines.slice(1).forEach(function (l) { var c = l.replace(/"/g, '').split(','), n = Number(c[v]); if (/^\d{4}-\d\d-\d\d$/.test(c[d]) && n > 1 && n < 10) out[c[d]] = n; });
  return out;
}
function mkFetchRates_(from) { var r = UrlFetchApp.fetch(MK_BOI + from, { muteHttpExceptions: true }); if (r.getResponseCode() !== 200) throw new Error('Bank of Israel: ' + r.getResponseCode()); return mkRates_(r.getContentText()); }

function marketDaily() { PropertiesService.getScriptProperties().deleteProperty('MK_TRIES'); return mkRun_(14, true); }
/* one-time timer set by mkBusy_ */
function marketRetry() { return mkRun_(14, true); }
/* once, after the tab is created: official rates for the whole table */
function marketAllRates() { return mkRun_(3000); }

function mkClear_() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'marketRetry') ScriptApp.deleteTrigger(t); }); }
/* another script is running: nothing was stored yet, so say so and come back */
function mkBusy_(ss, stamp) {
  var P = PropertiesService.getScriptProperties(), n = Number(P.getProperty('MK_TRIES') || 0) + 1;
  mkClear_();
  if (n > 6) { P.deleteProperty('MK_TRIES'); mkHealth_(ss, { attempt: stamp, finished: stamp, status: 'failed', error: 'another script was running for an hour: yesterday\'s prices were not stored. Run marketDaily by hand' }); return 'busy'; }
  mkHealth_(ss, { attempt: stamp, status: 'partial', error: 'another script was running: trying again in 10 minutes (' + n + ' of 6)' });
  P.setProperty('MK_TRIES', String(n)); ScriptApp.newTrigger('marketRetry').timeBased().after(10 * 60 * 1000).create();
  return 'busy';
}
function mkRun_(back, again) {
  var ss = SpreadsheetApp.getActive(), t = ss.getSheetByName(MK_TAB), stamp = Utilities.formatDate(new Date(), MK_TZ, 'yyyy-MM-dd HH:mm'), lock = LockService.getScriptLock();
  if (!t) { mkHealth_(ss, { attempt: stamp, finished: stamp, status: 'failed', error: 'tab "' + MK_TAB + '" not found' }); throw new Error('tab "' + MK_TAB + '" not found'); }
  if (!lock.tryLock(30000)) return again ? mkBusy_(ss, stamp) : 'busy';
  if (again) { mkClear_(); PropertiesService.getScriptProperties().deleteProperty('MK_TRIES'); }
  mkHealth_(ss, { attempt: stamp, status: 'running', error: '' });
  try {
    /* a security the sheet doesn't know yet gets its rows first; if that fails, prices are still stored */
    var note = ''; if (typeof syncHoldings_ === 'function') try { syncHoldings_(ss); } catch (e) { note = 'new holdings: ' + String(e && e.message || e).slice(0, 400); }
    if (typeof fundPrices_ === 'function') fundPrices_(ss);                                               // Tel Aviv funds: their own tab, check and Health row (fund-prices.gs)
    var width = Math.max(t.getLastColumn(), 14), all = t.getRange(1, 1, 1, width).getDisplayValues()[0], head = all.slice(0, 14), more = all.slice(20), last = mkLast_(t), live = t.getRange(2, 16, Math.min(200, t.getMaxRows()) - 1, 4).getValues(), px = {}, day = '';
    live.forEach(function (r) { if (r[0] && typeof r[2] === 'number' && r[2] > 0) px[r[0]] = r[2]; if (r[0] === 'SPY' && r[3] && r[3].getTime) day = Utilities.formatDate(r[3], 'America/New_York', 'yyyy-MM-dd'); });
    var dates = t.getRange(2, 1, last - 1, 1).getDisplayValues().map(function (r) { return r[0].slice(0, 10); }), added = 0;
    if (day && px.SPY && day > dates[dates.length - 1] && !mkOpen_()) {
      var row = function (hs, date) { return [hs.map(function (h, i) { return date && i === 0 ? day : h !== 'USDILS' && px[h] ? px[h] : ''; })]; };
      t.getRange(last + 1, 1, 1, head.length).setValues(row(head, true));
      if (more.length) t.getRange(last + 1, 21, 1, more.length).setValues(row(more, false));                    // P:S are live cells: never written here
      dates.push(day); added = 1;
    } else if (!day) note = note || 'no market time from Google Finance';
    /* the official rate of the day, or the last one before it (US days that are holidays in Israel) */
    var a = Math.max(0, dates.length - back), rates = mkFetchRates_(new Date(Date.parse(dates[a] + 'T00:00:00Z') - 12 * 864e5).toISOString().slice(0, 10)), keys = Object.keys(rates).sort(), k = -1;
    if (!keys.length) throw new Error('Bank of Israel: no rates');
    var now = t.getRange(a + 2, 2, dates.length - a, 1).getValues(), changed = 0, next = dates.slice(a).map(function (d, i) { while (k + 1 < keys.length && keys[k + 1] <= d) k++; var v = k < 0 ? now[i][0] : rates[keys[k]]; if (v !== now[i][0]) changed++; return [v]; });
    if (changed) t.getRange(a + 2, 2, next.length, 1).setValues(next);
    mkHealth_(ss, { finished: stamp, success: stamp, status: note ? 'partial' : added || changed ? 'ok' : 'no-change', error: note });
    return added + ' day added, ' + changed + ' rates updated';
  } catch (e) { mkHealth_(ss, { finished: stamp, status: 'failed', error: String(e && e.message || e).slice(0, 200) }); throw e; } finally { lock.releaseLock(); }
}
/* column A only: the live cells on the right don't count as rows */
function mkLast_(t) { var v = t.getRange(1, 1, t.getLastRow(), 1).getDisplayValues(), n = v.length; while (n > 1 && !v[n - 1][0]) n--; return n; }
/* never store a price while New York is trading */
function mkOpen_() { var d = Utilities.formatDate(new Date(), 'America/New_York', 'HH:mm'), w = Utilities.formatDate(new Date(), 'America/New_York', 'u'); return +w <= 5 && d >= '09:25' && d < '16:25'; }
function mkHealth_(ss, f) {
  var h = ss.getSheetByName('Health'); if (!h) return;
  var keys = h.getRange(1, 1, Math.max(h.getLastRow(), 1), 1).getDisplayValues().map(function (r) { return r[0]; }), row = keys.indexOf('market') + 1;
  if (row < 1) { row = h.getLastRow() + 1; h.getRange(row, 1, 1, 2).setValues([['market', 'Market data']]); h.getRange(row, 8).setValue('26'); }
  var col = { attempt: 3, finished: 4, success: 5, status: 6, error: 7 };
  Object.keys(f).forEach(function (k) { h.getRange(row, col[k]).setValue(f[k]); });
}

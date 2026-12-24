/**
 * Arnak · SMS log (Google Apps Script, bound to the Money Tracker sheet). Replaces the "Quick money log" AI task.
 * Every 10 minutes it turns new 'SMS inbox' rows (Isracard SMS texts, Apple Pay Shortcut rows) into Transactions rows.
 * No AI. Rows it can't read with certainty keep an empty Processed cell, so the nightly review (AI) handles them.
 * Rules:
 *  - purchase SMS / Apple Pay → one Transactions row (A:H), Processed = "done (script, row N)";
 *  - Apple Pay + SMS for the same purchase → the second is "skipped: duplicate of row N" (exact amount, ≤1 day apart,
 *    different source, only when exactly one such row is still unpaired); 2+ candidates → logged with Flag "Check: possible duplicate";
 *  - card bill notices, ads, tests → "skipped: <reason>";
 *  - category and clean merchant name come from your own history (same merchant before), else keyword rules,
 *    else "Other" with Flag "Check category" for the nightly review;
 *  - never deletes rows, never writes Transactions column I, never edits SMS inbox columns A:B.
 *  - crash-safe: each message has a permanent id (hash of its timestamp + text). Before writing a purchase the inbox row is
 *    marked "pending <id> row N"; the purchase row gets the id in Transactions column K ("Source id"). A rerun never logs
 *    an id that is already in column K, and finishes or reopens a pending row after checking row N. Two real identical
 *    purchases arrive as two messages with different timestamps, so they keep different ids and are both logged.
 * Setup: add this file to the sheet's Apps Script project, run setupSmsLog() once. Health row key: quick_log.
 */
var SL_TZ = 'Asia/Jerusalem';

function setupSmsLog() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (/^(smsLog|buildReviewQueue)$/.test(t.getHandlerFunction())) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('smsLog').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('buildReviewQueue').timeBased().everyDays(1).atHour(23).nearMinute(15).inTimezone(SL_TZ).create();
}

/* Nightly: a small 'Review queue' tab so the AI review reads ~30 rows instead of the whole Transactions tab. */
function buildReviewQueue() {
  var ss = SpreadsheetApp.getActive(), tx = ss.getSheetByName('Transactions'), last = slLastRow_(tx);
  var v = tx.getRange(2, 1, Math.max(last - 1, 1), 8).getDisplayValues().map(function (r, k) { return { row: k + 2, v: r }; });
  var inV = ss.getSheetByName('SMS inbox').getDataRange().getDisplayValues();
  var today = Utilities.formatDate(new Date(), SL_TZ, 'yyyy-MM-dd');
  var q = reviewQueue_(v, inV, today);
  // data check: fix only plain formatting, flag the rest (never changes amounts, never deletes or merges)
  var raw = tx.getRange(2, 1, Math.max(last - 1, 1), 11).getValues(), disp = tx.getRange(2, 1, Math.max(last - 1, 1), 11).getDisplayValues();
  var L = lintRows_(raw, disp);
  L.fixes.forEach(function (f) { tx.getRange(f.row, f.col).setValue(f.value); });
  L.issues.forEach(function (x) {
    if (!String(disp[x.row - 2][7]).trim()) tx.getRange(x.row, 8).setValue('Check: ' + x.why);
    q.push(['Transactions', String(x.row)].concat(disp[x.row - 2].slice(0, 8)).concat(['invalid: ' + x.why]));
  });
  var stamp = Utilities.formatDate(new Date(), SL_TZ, 'yyyy-MM-dd HH:mm');
  slHealthKey_(ss, 'data_check', 'Data check', { attempt: stamp, finished: stamp, success: stamp, status: L.issues.length ? 'partial' : 'ok',
    error: L.issues.length ? L.issues.length + ' row(s) need a look' : '' , note: L.fixes.length ? L.fixes.length + ' formatting fix(es) on ' + stamp.slice(0, 10) : '' });
  var sh = ss.getSheetByName('Review queue') || ss.insertSheet('Review queue');
  sh.clearContents();
  var out = [['Built ' + Utilities.formatDate(new Date(), SL_TZ, 'yyyy-MM-dd HH:mm') + ' · Transactions last used row: ' + last, '', '', '', '', '', '', '', '', '', '']]
    .concat([['Tab', 'Row', 'Date', 'Merchant', 'What', 'Amount (₪)', 'Category', 'Source', 'Card', 'Flag', 'Why']]).concat(q);
  sh.getRange(1, 1, out.length, 11).setNumberFormat('@').setValues(out);
}

function reviewQueue_(tx, inbox, today) {
  var age = function (d) { return (Date.parse(today) - Date.parse(String(d).slice(0, 10))) / 864e5; };
  var out = [];
  tx.forEach(function (h) {
    var r = h.v, a = age(r[0]), why = [];
    if (/^OK/i.test(r[7])) return;                                         // confirmed by the owner: never touched
    if (a <= 4) why.push('recent');
    if (/^check|possible duplicate/i.test(r[7])) why.push('flag says check');
    if (!r[4]) why.push('no category');
    if (slAmt_(r[3]) < 0 && a <= 60) why.push('refund');
    if (!String(r[6]).trim() && /Isracard|Apple Pay/.test(r[5]) && a <= 60) why.push('no card');
    if (why.length) out.push(['Transactions', String(h.row)].concat(r).concat([why.join(', ')]));
  });
  for (var i = 1; i < inbox.length; i++) if (inbox[i][1] !== '' && String(inbox[i][2]).trim() === '')
    out.push(['SMS inbox', String(i + 1), inbox[i][0], '', String(inbox[i][1]).slice(0, 300), '', '', '', '', '', 'not processed']);
  return out;
}

var SL_CATS = ['Food & Drinks', 'Shopping', 'Subscriptions', 'Transport', 'Bills', 'Going out', 'Health', 'Studies', 'Travel', 'Hobbies', 'Investing', 'Other'];
/* pure: raw + display rows of Transactions A:K (from row 2) → formatting fixes and issues to flag */
function lintRows_(raw, disp) {
  var fixes = [], issues = [], refs = {}, ids = {};
  disp.forEach(function (d, k) {
    var row = k + 2, r = raw[k];
    if (!d.slice(0, 8).join('').trim()) return;                                   // empty row
    var notMine = /^not mine$/i.test(String(d[6]).trim()), ok = /^OK/i.test(String(d[7]).trim()), why = [];
    if (d[9]) { if (refs[d[9]]) why.push('same Ref as row ' + refs[d[9]]); else refs[d[9]] = row; }
    if (d[10]) { if (ids[d[10]]) why.push('same source id as row ' + ids[d[10]]); else ids[d[10]] = row; }
    if (!notMine && !ok) {
      var cat = String(d[4]), c2 = SL_CATS.filter(function (c) { return c.toLowerCase() === cat.trim().toLowerCase().replace(/\s+/g, ' '); })[0];
      if (c2 && c2 !== cat) fixes.push({ row: row, col: 5, value: c2 });
      else if (cat.trim() && !c2) why.push('category "' + cat.trim().slice(0, 20) + '" not in the list');
      if (typeof r[1] === 'string' && r[1] !== r[1].trim() && r[1].trim()) fixes.push({ row: row, col: 2, value: r[1].trim() });
      if (typeof r[6] === 'number' && /^\d{4}$/.test(String(r[6]))) fixes.push({ row: row, col: 7, value: "'" + r[6] });
      if (!(r[0] instanceof Date) && !/^\d{4}-\d{2}-\d{2}$/.test(String(d[0]).trim())) why.push('date is not a date');
      var amt = String(d[3]).replace(/[₪\s,]/g, '');
      if (amt === '') why.push('no amount');
      else if (typeof r[3] !== 'number' && !/^[-−]?\d+(\.\d+)?$/.test(amt.replace(/^-?₪?/, '').replace(/^([-−])?/, ''))) why.push('amount is not a number');
      if (!String(d[1]).trim()) why.push('no merchant');
    }
    if (why.length) issues.push({ row: row, why: why.join('; ') });
  });
  return { fixes: fixes, issues: issues };
}
function slHealthKey_(ss, key, name, f) {
  var h = ss.getSheetByName('Health'); if (!h) return;
  var keys = h.getRange(1, 1, Math.max(h.getLastRow(), 1), 1).getDisplayValues().map(function (r) { return r[0]; });
  var row = keys.indexOf(key) + 1;
  if (row < 1) { row = h.getLastRow() + 1; h.getRange(row, 1, 1, 2).setValues([[key, name]]); h.getRange(row, 8).setValue('26'); }
  var col = { attempt: 3, finished: 4, success: 5, status: 6, error: 7, note: 9 };
  Object.keys(f).forEach(function (k) { h.getRange(row, col[k]).setValue(f[k]); });
}
function slLastRow_(tx) { var a = tx.getRange('A:A').getValues(); for (var i = a.length - 1; i >= 0; i--) if (a[i][0] !== '' && a[i][0] !== null) return i + 1; return 1; }

function smsLog() {
  var ss = SpreadsheetApp.getActive(), stamp = Utilities.formatDate(new Date(), SL_TZ, 'yyyy-MM-dd HH:mm');
  var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return;
  try {
    var inbox = ss.getSheetByName('SMS inbox'), tx = ss.getSheetByName('Transactions');
    var inV = inbox.getDataRange().getValues();
    var open = [], pend = [];
    for (var i = 1; i < inV.length; i++) {
      if (inV[i][1] === '') continue;
      var c3 = String(inV[i][2]).trim();
      if (c3 === '') open.push(i); else if (/^pending /.test(c3)) pend.push(i);
    }
    if (!open.length && !pend.length) { slHealth_(ss, { attempt: stamp, finished: stamp, success: stamp, status: 'no-change', error: '' }); return; }
    slHealth_(ss, { attempt: stamp, status: 'running', error: '' });
    var last = slLastRow_(tx);
    var from = Math.max(2, last - 399);
    var txV = tx.getRange(from, 1, last - from + 1, 11).getDisplayValues().map(function (r, k) { return { row: from + k, v: r.slice(0, 8), sid: r[10] }; });
    var seen = {}; txV.forEach(function (h) { if (h.sid) seen[h.sid] = h.row; });
    // 1) finish or reopen rows a stopped run left as "pending <id> row N"
    pend.forEach(function (i) {
      var m = /^pending (\S+) row (\d+)/.exec(String(inV[i][2])), id = m && m[1], n = m && +m[2];
      var h = txV.filter(function (x) { return x.row === n; })[0];
      if (id && seen[id]) { inbox.getRange(i + 1, 3).setValue('done (script, row ' + seen[id] + ')'); return; }
      var want = m && slParse_(String(inV[i][1]), slDate_(inV[i][0]), slRate_(ss));
      if (h && want && want.ok && h.v[0] === want.date && Math.abs(slAmt_(h.v[3]) - want.ils) < 0.005 && h.v[5] === want.source && !h.sid) {
        tx.getRange(n, 11).setValue(id); seen[id] = n; inbox.getRange(i + 1, 3).setValue('done (script, row ' + n + ')');
      } else { inbox.getRange(i + 1, 3).setValue(''); open.push(i); }       // the write never happened: process again
    });
    open.sort(function (a, b) { return a - b; });
    last = slLastRow_(tx);
    var usd = slRate_(ss);
    var rows = open.map(function (i) { return { i: i + 1, ts: slDate_(inV[i][0]), text: String(inV[i][1]), id: slId_(inV[i][0], inV[i][1]) }; })
      .filter(function (r) {
        if (seen[r.id]) { inbox.getRange(r.i, 3).setValue('done (script, row ' + seen[r.id] + ')'); return false; }
        if (seen['in:' + r.id]) { inbox.getRange(r.i, 3).setValue('skipped: same message as inbox row ' + seen['in:' + r.id]); return false; }
        seen['in:' + r.id] = r.i; return true;
      });
    var paired = []; for (var j = 1; j < inV.length; j++) { var mm = /duplicate of row (\d+)/.exec(String(inV[j][2])); if (mm) paired.push(+mm[1]); }
    var plan = smsPlan_(rows, txV.filter(function (h) { return h.row <= last; }), { usd: usd, paired: paired, nextRow: last + 1 });
    // 2) apply one message at a time: pending mark → purchase row → its id → done
    plan.steps.forEach(function (s) {
      if (s.write) {
        inbox.getRange(s.i, 3).setValue('pending ' + s.id + ' row ' + s.write.row);
        tx.getRange(s.write.row, 1, 1, 8).setValues([s.write.values]);
        tx.getRange(s.write.row, 11).setValue(s.id);
      }
      if (s.card) tx.getRange(s.card.row, 7).setValue(s.card.card);
      if (s.mark) inbox.getRange(s.i, 3).setValue(s.mark);
    });
    var left = rows.length - plan.marks.length;
    slHealth_(ss, { finished: stamp, success: stamp, status: plan.writes.length || plan.marks.length ? 'ok' : 'no-change', error: left ? left + ' left for the nightly review' : '' });
  } catch (e) {
    slHealth_(ss, { finished: stamp, status: 'failed', error: String(e && e.message || e).slice(0, 200) });
    throw e;
  } finally { lock.releaseLock(); }
}

/* ---------- pure logic (tested in node) ---------- */
var SL_RULES = [
  [/wolt|restaurant|cafe|coffee|caf[eé]|pizza|burger|sushi|bakery|מאפ|קפה|מסעד|פיצה|בורגר|סושי|כביש 90|גלידה|ארומה|לנדוור/i, 'Food & Drinks'],
  [/steam|g2a|playstation|\bea\b|electronic arts|nintendo|xbox|aquascape|perfect reef|padel|פאדל|dji/i, 'Hobbies'],
  [/anthropic|claude|adobe|patreon|mobbin|elevenlabs|openai|chatgpt|higgsfield|netflix|spotify|apple\.com\/bill|google \*|icloud/i, 'Subscriptions'],
  [/\bpaz\b|פז |סונול|sonol|delek|דלק|pango|פנגו|parker|פארקר|חניה|gett|yellow/i, 'Transport'],
  [/aliexpress|amazon|ebay|zara|shein|temu|ksp|באג|bug /i, 'Shopping'],
  [/pharm|פארם|super-pharm|ניתאי מור|barber|ספר/i, 'Health'],
  [/moonpay|binance|coinbase|kraken/i, 'Investing'],
  [/bit\b|העברה ב/i, 'Other'],
  [/yes planet|planet|סינמה|cinema|קולנוע|brew|בירה|\bpub\b/i, 'Going out'],
];
var SL_FOREIGN_ONLINE = /steam|playstation|anthropic|openai|chatgpt|elevenlabs|mobbin|higgsfield|aliexpress|patreon|adobe|google|apple|moonpay|amazon|ebay|temu|shein/i;

function slNorm_(s) {
  return String(s || '').toLowerCase().replace(/ - [a-z ]+$/i, '').replace(/בע["'״]{0,2}מ|בעמ|\bltd\b|\binc\.?|\bllc\b|gmf\*|wl \*|\*/g, ' ')
    .replace(/[0-9"'״׳.,\-()]/g, ' ').replace(/\s+/g, ' ').trim();
}

function smsPlan_(rows, tx, o) {
  var out = { writes: [], cards: [], marks: [], steps: [] }, next = o.nextRow, paired = o.paired.slice();
  var hist = tx.slice();                                                   // grows as we log
  rows.forEach(function (r) {
    var p = slParse_(r.text, r.ts, o.usd);
    if (p.skip) { out.marks.push({ i: r.i, text: 'skipped: ' + p.skip }); out.steps.push({ i: r.i, id: r.id, mark: 'skipped: ' + p.skip }); return; }
    if (!p.ok) return;                                                     // unknown: leave for the nightly review
    // duplicate pairing: Apple Pay ↔ SMS (different source), exact amount, ≤1 day, not already paired
    var cands = hist.filter(function (h) {
      return String(h.v[5]).indexOf(p.source) < 0 && /Isracard SMS|Apple Pay|Told Claude/.test(h.v[5]) && Math.abs(slAmt_(h.v[3]) - p.ils) < 0.005 &&
        Math.abs(slDays_(h.v[0], p.date)) <= 1 && paired.indexOf(h.row) < 0 && h.v[6] !== 'Not mine';
    });
    if (cands.length === 1) {
      var c = cands[0]; paired.push(c.row);
      var cd = null; if (p.card && !String(c.v[6]).trim()) { cd = { row: c.row, card: "'" + p.card }; out.cards.push(cd); c.v[6] = p.card; }
      var dm = 'skipped: duplicate of row ' + c.row + ' (' + c.v[0] + ' ' + c.v[1] + ')';
      out.marks.push({ i: r.i, text: dm }); out.steps.push({ i: r.i, id: r.id, card: cd, mark: dm });
      return;
    }
    var cat = slCategory_(p.merchant, hist), flags = [];
    if (cands.length > 1) flags.push('Check: possible duplicate');
    if (!cat.category) { cat.category = 'Other'; flags.push('Check category'); }
    if (p.estimated) flags.push('Check amount (converted at ' + o.usd + ')');
    var vals = [p.date, cat.name, p.what, p.ils, cat.category, p.source, p.card ? "'" + p.card : '', flags.join('; ')];
    out.writes.push({ row: next, values: vals });
    out.steps.push({ i: r.i, id: r.id, write: { row: next, values: vals }, mark: 'done (script, row ' + next + ')' });
    var h = { row: next, v: [p.date, cat.name, p.what, String(p.ils), cat.category, p.source, p.card, flags.join('; ')] };
    hist.push(h);
    out.marks.push({ i: r.i, text: 'done (script, row ' + next + ')' }); next++;
  });
  return out;
}

function slParse_(text, ts, usd) {
  var t = String(text).replace(/^'/, '').trim();
  if (!t || /^test\b/i.test(t) || /TEST from Claude/i.test(t)) return { skip: 'test' };
  if (/הסכום החודשי לחיוב/.test(t)) return { skip: 'charge-date notice' };
  var m = /בכרטיס(?:ך| שלך)\s*(?:המסתיים ב-?\s*)?(\d{4}),?\s*אושרה עסקה ב-?(\d{1,2})\/(\d{1,2})\s*בסך\s*([\d,]+(?:\.\d+)?)\s*(ש"ח|ש״ח|ILS|USD|EUR)\s*ב(.+?)\.\s*למידע/.exec(t);
  if (m) {
    var cur = /ש/.test(m[5]) ? 'ILS' : m[5], amt = Number(m[4].replace(/,/g, ''));
    if (cur === 'EUR' || (cur === 'USD' && !usd)) return {};
    var d = slYear_(+m[2], +m[3], ts), raw = m[6].trim();
    var foreign = / - ([A-Z ]+)$/.exec(raw), name = raw.replace(/ - [A-Z ]+$/, '').trim();
    var what = cur === 'USD' ? amt.toFixed(2) + ' $' : '';
    return { ok: true, source: 'Isracard SMS', date: d, card: m[1], merchant: name, foreign: foreign && foreign[1] !== 'ISRAEL' ? foreign[1] : '', what: what,
      ils: cur === 'USD' ? Math.round(amt * usd * 100) / 100 : amt, estimated: cur === 'USD' };
  }
  if (/^apple pay/i.test(t)) {
    var parts = t.split('|').map(function (s) { return s.trim(); });
    var amtPart = parts.filter(function (s) { return /₪\s*[\d.,]+|^[\d.,]+$/.test(s); })[0];
    var a = amtPart ? Number(/([\d,]+(?:\.\d+)?)/.exec(amtPart)[1].replace(/,/g, '')) : NaN;
    var idx = amtPart ? parts.indexOf(amtPart) : -1, merch = idx >= 0 ? parts[idx + 1] : '';
    if (!isFinite(a) || !a || !merch) return { skip: 'test' };
    return { ok: true, source: 'Apple Pay', date: slYmd_(ts), card: '', merchant: merch, what: '', ils: a };
  }
  if (/אושרה עסקה|בוטלה|זיכוי|refund/i.test(t)) return {};             // purchase-like but unknown wording: AI
  if (/להסרה|הטבה|מבצע|SALE|https:\/\/f\./i.test(t)) return { skip: 'marketing' };
  return {};
}

function slCategory_(merchant, hist) {
  var n = slNorm_(merchant), best = null;
  if (n.length >= 3) for (var k = hist.length - 1; k >= 0; k--) {
    var h = hist[k], hn = slNorm_(h.v[1]); if (hn.length < 4 || !h.v[4] || /check category/i.test(h.v[7])) continue;
    if (n === hn || n.indexOf(hn) >= 0 || hn.indexOf(n) >= 0) { if (!best || hn.length > slNorm_(best.v[1]).length) best = h; }
  }
  if (best) return { name: best.v[1], category: best.v[4] };
  for (var i = 0; i < SL_RULES.length; i++) if (SL_RULES[i][0].test(merchant)) return { name: slTitle_(merchant), category: SL_RULES[i][1] };
  return { name: slTitle_(merchant), category: '' };
}

function slTitle_(s) { s = String(s).trim(); return /[A-Z]{3}/.test(s) && s === s.toUpperCase() ? s.toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); }) : s; }
function slId_(ts, text) {
  var s = (ts instanceof Date ? ts.toISOString() : String(ts)) + '|' + String(text);
  return 'm' + Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).slice(0, 6).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function slAmt_(s) { var n = Number(String(s).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : NaN; }
function slYmd_(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function slYear_(dd, mm, ts) { var y = ts.getFullYear(); if (mm > ts.getMonth() + 2) y--; return y + '-' + ('0' + mm).slice(-2) + '-' + ('0' + dd).slice(-2); }
function slDays_(a, b) { return (Date.parse(String(a).slice(0, 10)) - Date.parse(String(b).slice(0, 10))) / 864e5; }
function slDate_(v) { if (v instanceof Date) return new Date(Utilities.formatDate(v, SL_TZ, "yyyy-MM-dd'T'HH:mm:ss")); var d = new Date(v); return isNaN(d) ? new Date() : d; }
function slRate_(ss) {
  var v = ss.getSheetByName('Live prices').getRange('A1:B20').getValues();
  for (var i = 0; i < v.length; i++) if (/USD\/ILS/i.test(v[i][0])) return Number(v[i][1]) || null;
  return null;
}
function slHealth_(ss, f) {
  var h = ss.getSheetByName('Health'); if (!h) return;
  var keys = h.getRange(1, 1, Math.max(h.getLastRow(), 1), 1).getDisplayValues().map(function (r) { return r[0]; });
  var row = keys.indexOf('quick_log') + 1; if (row < 1) return;
  var col = { attempt: 3, finished: 4, success: 5, status: 6, error: 7 };
  Object.keys(f).forEach(function (k) { h.getRange(row, col[k]).setValue(f[k]); });
}

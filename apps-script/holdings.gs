/**
 * Arnak · keeps the sheet in step with what the Ledger holds (Google Apps Script, no AI, free).
 * When a statement brings a security the sheet has never seen, it adds what the rest of Arnak needs, once, and only by adding:
 *   Holdings     one row: code, symbol, name, type, currency, price source
 *   Market data  a live price cell (P:S) and an empty history column (from U on), so its closes are stored from now on
 *   Investments  one "Excellence · Name (SYMBOL)" row with formulas, so the widget and the daily net worth snapshot count it too
 * Nothing that exists is changed or removed. A security sold completely keeps its rows; its units are then 0.
 *   holdingsPreview()  says what would be added and changes nothing.
 *   syncHoldings()     adds it. Runs at the start of marketDaily(), so there is no extra timer.
 * Identity: a security is its code. A pending trade without a code joins the one security with its symbol; if two securities share a
 * symbol, each has its own Investments row (the later one is marked "#code") and only the one whose exchange is written gets live prices.
 * Interrupted half-way: every part is checked on its own, so the next run adds exactly what is still missing.
 *   unitsPreview()     lists quantities typed by hand (Live prices, Holdings) next to what the Ledger says, and changes nothing.
 *   linkUnits()        turns those that agree with the Ledger into formulas. Run by hand, never by a timer.
 * An Israeli fund has no live price: its value uses the last statement's price. A type is only a guess ("US stock") until corrected
 * by hand in the Holdings tab, which this script never overwrites.
 */
var HD_MIN = 1;                                                            // leftovers worth less than ₪1 get no row
var HD_LIVE = 200;                                                         // rows for live price cells (P2:S200)
var HD_WIDGET = 40;                                                        // the phone widget reads Investments up to this row
var HD_DEAD = /^(superseded|replaced by statement)$/;

function hdNum_(v) { var n = Number(String(v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? (/\([^()]*\d[^()]*\)/.test(v) ? -Math.abs(n) : n) : 0; }      // brackets around a number: below zero
/* a line without a code belongs to the only security with its symbol. → { SYMBOL: [codes, in the order they were first traded] } */
function hdCodes_(ledger) { var o = {}; ledger.slice(1).forEach(function (r) { if (!r[3] || !r[15] || !hdNum_(r[5]) || HD_DEAD.test(r[12])) return; var a = o[r[3]] = o[r[3]] || []; if (a.indexOf(r[15]) < 0) a.push(r[15]); }); return o; }

/* pure: what is missing. L, R, P, Q, I = the tabs as displayed text, header first */
function hdPlan(T) {
  var num = hdNum_, codes = hdCodes_(T.ledger);
  var symOf = function (s) { s = String(s).replace(/^Excellence\s*·\s*/i, '').trim(); var p = /\(([A-Z0-9][A-Z0-9.\-]{0,11})\)/.exec(s), f = /^([A-Z][A-Z0-9.\-]{0,11})(?=$|[\s·(])/.exec(s); return p && /[A-Z]/.test(p[1]) ? p[1] : f ? f[1] : ''; };
  var out = { registry: [], quotes: [], columns: [], investments: [], skipped: [], needs: [] }, pos = {}, order = [], unclear = {}, rate = 1, seen = {};
  T.ledger.slice(1).forEach(function (r) {
    var u = num(r[5]); if (!r[3] || !u || HD_DEAD.test(r[12])) return;
    var c = codes[r[3]] || []; if (!r[15] && c.length > 1) { unclear[r[3]] = 1; return; }                       // could be either one: never guessed
    var code = r[15] || c[0] || '', k = code || r[3];
    if (!pos[k]) { pos[k] = { code: code, symbol: r[3], units: 0, currency: '', price: null, name: '' }; order.push(k); }
    pos[k].units += u; if (num(r[6])) pos[k].price = num(r[6]);
    if (r[7] && (!pos[k].currency || r[2] === 'buy' || r[2] === 'sell')) pos[k].currency = r[7];
    if (!r[15]) pos[k].name = r[4];
  });
  /* the newest statement's price, whatever the order of the rows */
  T.positions.slice(1).forEach(function (r) { var p = pos[r[1]]; if (p && r[5] !== '' && r[0] >= (seen[r[1]] || '')) { p.price = num(r[5]); seen[r[1]] = r[0]; } if (num(r[9])) rate = num(r[9]); });
  Object.keys(unclear).forEach(function (s) { out.needs.push(s + ': a pending trade could belong to more than one security, write its code in the Ledger'); });
  var reg = T.registry.slice(1), quotes = {}, heads = T.heads, inv = T.investments.slice(1).filter(function (r) { return /^Excellence/i.test(r[0]); }).map(function (r) { return { symbol: symOf(r[0]), code: (/#(\S+)\s*$/.exec(r[0]) || [])[1] || '' }; });
  T.quotes.forEach(function (r) { if (r[0]) quotes[r[0]] = r[1]; });
  var column = function (s) { if (heads.indexOf(s) < 0 && out.columns.indexOf(s) < 0) out.columns.push(s); };
  order.forEach(function (k) {
    var p = pos[k], cur = p.currency || 'USD', ils = cur === 'ILS'; if (!(p.units > 1e-6)) return;
    if (p.price !== null && p.units * p.price * (ils ? 1 : rate) < HD_MIN) { out.skipped.push(p.symbol); return; }      // no known price at all is not the same as worthless
    if (!/^[A-Z0-9][A-Z0-9.\-]{0,11}$/.test(p.symbol)) { out.needs.push(p.symbol + ': unusual symbol, add it by hand'); return; }
    var twins = (codes[p.symbol] || []).length > 1, first = !twins || codes[p.symbol][0] === p.code;
    var r = reg.filter(function (x) { return p.code && x[0] === p.code; })[0] || (twins ? null : reg.filter(function (x) { return x[1] === p.symbol; })[0]);
    if (!r) { r = [p.code, p.symbol, p.name && p.name !== p.symbol ? p.name : p.symbol, ils ? 'Israeli fund' : cur === 'USD' ? 'US stock' : 'Foreign security', cur, ils ? 'Statement only' : cur === 'USD' && !twins ? p.symbol : '']; out.registry.push(r); }
    /* a bare ticker is a US listing, so another currency needs its exchange; so does a symbol two securities share */
    var only = /statement/i.test(r[5]), src = only ? '' : r[5] || (cur === 'USD' && !twins ? p.symbol : '');
    if (src && src.indexOf(':') < 0 && ((cur !== 'USD' && !ils) || twins)) src = '';
    if (src && twins && (quotes[p.symbol] || src) !== src) src = '';                                            // the live price cell is the other security's
    if (!src && !only && !ils) out.needs.push(p.symbol + (twins ? ' (' + p.code + ')' : '') + ': write its exchange in Holdings, Price source (like AMS:ABC), or "Statement only"');
    if (src) { if (!(p.symbol in quotes)) { out.quotes.push([p.symbol, src, cur]); quotes[p.symbol] = src; } column(p.symbol); }
    if (!inv.some(function (x) { return x.code ? x.code === p.code : x.symbol === p.symbol && first; })) { out.investments.push({ symbol: p.symbol, code: p.code, name: r[2] || p.symbol, type: r[3], currency: cur, live: !!src, twins: twins, tag: !first }); inv.push({ symbol: p.symbol, code: first ? '' : p.code }); }
  });
  /* a currency other than ₪ and $ also needs its rate: the live one and its history, each checked on its own */
  out.registry.concat(reg).forEach(function (r) { var c = r[4] === 'GBX' ? 'GBP' : r[4], s = c + 'ILS'; if (!c || c === 'ILS' || c === 'USD' || !/^[A-Z]{3}$/.test(c)) return; if (!(s in quotes)) { out.quotes.push([s, 'CURRENCY:' + s, '']); quotes[s] = 1; } column(s); });
  return out;
}
/* units of one security, counted from the Ledger: its own lines, and pending ones that have no code yet. A replaced pending line never counts */
function hdUnits_(symbol, code, twins) {
  var q = function (s) { return '"' + String(s).replace(/"/g, '""') + '"'; }, live = ',Ledger!$M:$M,"<>superseded",Ledger!$M:$M,"<>replaced by statement")';
  if (!code) return 'SUMIFS(Ledger!$F:$F,Ledger!$D:$D,' + q(symbol) + live;                                      // also right once its code arrives
  return 'SUMIFS(Ledger!$F:$F,Ledger!$P:$P,' + q(code) + live + (twins ? '' : '+SUMIFS(Ledger!$F:$F,Ledger!$D:$D,' + q(symbol) + ',Ledger!$P:$P,"="' + live);
}
/* the formulas of a new Investments row; x is what hdPlan returned */
function hdRow(x) {
  var q = function (s) { return '"' + String(s).replace(/"/g, '""') + '"'; }, units = hdUnits_(x.symbol, x.code, x.twins), S = "'Statement positions'!", mine = x.code ? S + '$B$2:$B&""=' + q(x.code) : S + '$C$2:$C=' + q(x.symbol);
  var quote = function (s) { return "IFERROR(VLOOKUP(" + q(s) + ",'Market data'!$P:$R,3,FALSE),\"\")"; };
  /* without a live price: the newest of the last stored close, the last statement and the last own trade, exactly like the app, so the widget and the snapshot show the same total */
  var newest = function (date, price, cond) { return 'IFERROR(FILTER({TEXT(' + date + ',"yyyy-mm-dd"),' + price + '},ISNUMBER(' + price + '),' + price + '>0,' + cond + '),{"",""})'; }, L = 'Ledger!', col = 'INDEX(' + "'Market data'!$2:$5000,0,MATCH(" + q(x.symbol) + ",'Market data'!$1:$1,0))";
  var known = 'IFERROR(INDEX(SORT(ARRAYFORMULA({' + (x.live ? newest("'Market data'!$A$2:$A$5000", col, 'TRUE').replace(',TRUE)', ')') + ';' : '') + newest(S + '$A$2:$A', S + '$F$2:$F', mine) + ';'
    + newest(L + '$A$2:$A', L + '$G$2:$G', (x.code ? L + '$P$2:$P&""=' + q(x.code) : L + '$D$2:$D=' + q(x.symbol)) + ',REGEXMATCH(' + L + '$C$2:$C&"","^(buy|sell)$"),' + L + '$M$2:$M<>"superseded",' + L + '$M$2:$M<>"replaced by statement"') + '}),1,FALSE),1,2),"")';
  var price = x.live ? 'IF(ISNUMBER(' + quote(x.symbol) + '),' + quote(x.symbol) + ',' + known + ')' : known;
  var rate = x.currency === 'ILS' ? '1' : x.currency === 'USD' ? "IFERROR(INDEX('Live prices'!$B:$B,MATCH(\"USD/ILS now\",'Live prices'!$A:$A,0)),\"\")" : x.currency === 'GBX' ? 'IFERROR(' + quote('GBPILS') + '/100,"")' : quote(x.currency + 'ILS');
  /* an unknown price or rate leaves the value empty (shown as missing), never 0 */
  return ['Excellence · ' + (x.name === x.symbol ? x.symbol : x.name + ' (' + x.symbol + ')') + (x.tag ? ' #' + x.code : ''), x.type, '=ROUND(' + units + ',4)&" units"',
    '=LET(u,' + units + ',p,' + price + ',r,' + rate + ',IF(ABS(u)<0.000001,0,IF(AND(ISNUMBER(p),ISNUMBER(r)),ROUND(u*p*r,2),"")))', '=TEXT(TODAY(),"yyyy-mm-dd")', x.live ? '=IF(ISNUMBER(' + quote(x.symbol) + '),"Live price","Estimated: last known price")&" · added automatically from the Ledger"' : 'Estimated: last known price · added automatically from the Ledger', ''];
}
/* the live price cell in row n: only a price in the security's own currency counts, so a ticker of another exchange can't slip in */
function hdQuote(cur, n) {
  var g = function (a) { return 'GOOGLEFINANCE(Q' + n + ',"' + a + '")'; };
  if (!cur) return '=IFERROR(GOOGLEFINANCE(Q' + n + '),"")';                                                    // an exchange rate: Google answers #N/A when asked for its "price"
  var also = cur === 'GBP' ? ['GBX', '/100'] : cur === 'ILS' ? ['ILA', '/100'] : null;                          // London quotes pence, Tel Aviv agorot
  return '=IFERROR(IF(' + g('currency') + '="' + cur + '",' + g('price') + ',' + (also ? 'IF(' + g('currency') + '="' + also[0] + '",' + g('price') + also[1] + ',"")' : '""') + '),"")';
}
function hdRead_(ss) {
  var g = function (n) { var t = ss.getSheetByName(n); if (!t) throw new Error('tab "' + n + '" not found'); return t.getRange(1, 1, Math.max(t.getLastRow(), 1), Math.max(t.getLastColumn(), 1)).getDisplayValues(); }, m = ss.getSheetByName('Market data');
  if (!m) throw new Error('tab "Market data" not found');
  var q = m.getRange(2, 16, Math.min(HD_LIVE, m.getMaxRows()) - 1, 4).getDisplayValues(), end = 1; q.forEach(function (r, i) { if (r[0]) end = i + 2; });
  return { ledger: g('Ledger'), registry: g('Holdings'), positions: g('Statement positions'), investments: g('Investments'), quotes: q.filter(function (r) { return r[0]; }), quoteEnd: end, heads: m.getRange(1, 1, 1, Math.max(m.getLastColumn(), 20)).getDisplayValues()[0] };
}
function holdingsPreview() { var p = hdPlan(hdRead_(SpreadsheetApp.getActive())); Logger.log(JSON.stringify(p, null, 1)); return p; }
/* the caller holds the script lock. Each part runs even if another one fails; what went wrong is thrown at the end, for data health */
function syncHoldings_(ss) {
  var T = hdRead_(ss), p = hdPlan(T), m = ss.getSheetByName('Market data'), n = 0, bad = [];
  var part = function (name, f) { try { f(); } catch (e) { bad.push(name + ': ' + String(e && e.message || e).slice(0, 80)); } };
  part('Holdings', function () { p.registry.forEach(function (r) { var t = ss.getSheetByName('Holdings'); t.getRange(t.getLastRow() + 1, 1, 1, 6).setValues([r]); n++; }); });
  part('live prices', function () { p.quotes.forEach(function (q, i) { var row = T.quoteEnd + 1 + i; if (row > HD_LIVE) throw new Error('no room for ' + q[0]); m.getRange(row, 16, 1, 4).setValues([[q[0], q[1], hdQuote(q[2], row), '=IFERROR(GOOGLEFINANCE(Q' + row + ',"tradetime"),"")']]); n++; }); });
  part('price history', function () {
    var last = 20; T.heads.forEach(function (h, i) { if (h && i >= 20) last = i + 1; });                        // T stays empty: the gap between the live cells and the extra history
    var room = m.getMaxColumns(), need = last + p.columns.length; if (p.columns.length && need > room) m.insertColumnsAfter(room, need - room);      // empty columns at the right edge: nothing moves
    p.columns.forEach(function (c, i) { m.getRange(1, last + 1 + i).setValue(c); n++; });
  });
  part('Investments', function () { p.investments.forEach(function (x) { var t = ss.getSheetByName('Investments'), r = t.getLastRow() + 1; t.getRange(r, 1, 1, 7).setValues([hdRow(x)]); n++; if (r > HD_WIDGET) bad.push('Investments row ' + r + ' is below what the phone widget reads (' + HD_WIDGET + ')'); }); });
  bad = bad.concat(p.needs); if (bad.length) throw new Error(bad.join('; '));
  return n;
}
function syncHoldings() { var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return 'busy'; try { return syncHoldings_(SpreadsheetApp.getActive()) + ' additions'; } finally { lock.releaseLock(); } }

/* ---- quantities typed by hand ---- */
/* every typed quantity of a Ledger security: { tab, row, col, symbol, now, ledger, formula } */
function hdTyped_(ss) {
  var L = ss.getSheetByName('Ledger').getDataRange().getDisplayValues(), codes = hdCodes_(L), out = [];
  var held = function (s, code) { return L.slice(1).reduce(function (a, r) { return !HD_DEAD.test(r[12]) && (code ? r[15] === code || (!r[15] && r[3] === s && codes[s].length < 2) : r[3] === s) ? a + hdNum_(r[5]) : a; }, 0); };
  var look = function (tab, symCol, codeCol) {
    var t = ss.getSheetByName(tab); if (!t || t.getLastRow() < 2) return; var w = Math.max(t.getLastColumn(), 1), v = t.getRange(1, 1, t.getLastRow(), w).getDisplayValues(), f = t.getRange(1, 1, t.getLastRow(), w).getFormulas(), u = v[0].indexOf('Units');
    if (u < 0) return;
    v.forEach(function (r, i) {
      var s = r[symCol], c = codes[s] || [], code = codeCol == null ? '' : r[codeCol]; if (!i || !s || f[i][u] || !/^-?[\d,]*\.?\d+$/.test(r[u])) return;
      if (!code) code = c.length === 1 ? c[0] : ''; if (c.length > 1 && !code) return;                            // shared symbol without a code: for a human
      if (!L.some(function (x) { return x[3] === s && hdNum_(x[5]); })) return;
      out.push({ tab: tab, row: i + 1, col: u + 1, symbol: s, now: hdNum_(r[u]), ledger: Math.round(held(s, code) * 1e6) / 1e6, formula: '=' + hdUnits_(s, code, c.length > 1) });
    });
  };
  look('Live prices', 1, null); look('Holdings', 1, 0);
  return out;
}
function unitsPreview() { var p = hdTyped_(SpreadsheetApp.getActive()); Logger.log(JSON.stringify(p, null, 1)); return p; }
function linkUnits() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return 'busy';
  try { var ss = SpreadsheetApp.getActive(), n = 0, left = []; hdTyped_(ss).forEach(function (x) { if (Math.abs(x.now - x.ledger) > 1e-6) { left.push(x.tab + ' ' + x.symbol + ': typed ' + x.now + ', Ledger ' + x.ledger); return; } ss.getSheetByName(x.tab).getRange(x.row, x.col).setValue(x.formula); n++; }); return n + ' linked' + (left.length ? '; left alone: ' + left.join('; ') : ''); } finally { lock.releaseLock(); }
}

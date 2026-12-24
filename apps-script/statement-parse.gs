/**
 * Arnak · Excellence statement parser and checker (plain JavaScript, no services, no AI).
 *   stParse(cells)  → the statement as data: period, positions, movements. Strict: any row it can't fully read is an error.
 *   stEvents(st)    → the movements as ledger events (buy, sell, dividend, fee, tax, deposit…), cash effect per currency.
 *   stCheck(open, st) → rolls the opening position forward and compares units, ₪ cash, $ cash and the statement's own total.
 * Nothing here guesses: an unknown movement type, a missing column or a sum that doesn't match makes the import fail.
 */
var ST_DATE = /^\d\d\/\d\d\/\d\d$/, ST_NUM = /^-?[\d,]*\.\d+-?$/;

function stNum_(t) { t = String(t).trim(); if (!ST_NUM.test(t)) throw new Error('not a number: ' + t); var neg = /-$/.test(t) || /^-/.test(t), n = Number(t.replace(/[,\-]/g, '')); return neg ? -n : n; }
function stDay_(t) { return '20' + t.slice(6, 8) + '-' + t.slice(3, 5) + '-' + t.slice(0, 2); }
function stR2_(n) { var r = Math.round(n * 100) / 100; return r === 0 ? 0 : r; }
/* the PDF stores Hebrew back to front; Latin words and numbers are already right */
function stHeb_(t) {
  t = String(t).replace(/\s+/g, ' ').trim(); if (!/[\u0590-\u05ff]/.test(t)) return t;
  var mir = { '(': ')', ')': '(' };
  return t.split('').reverse().map(function (c) { return mir[c] || c; }).join('').replace(/[A-Za-z0-9&][A-Za-z0-9&.,:\/%]*(?: [A-Za-z0-9&][A-Za-z0-9&.,:\/%]*)*/g, function (w) { return w.split('').reverse().join(''); });
}

function stParse(cells) {
  var rows = [], cur = null;
  cells.slice().sort(function (a, b) { return a.page - b.page || b.y - a.y || a.x - b.x; }).forEach(function (c) {
    if (!cur || c.page !== cur.page || Math.abs(c.y - cur.y) > 1.5) rows.push(cur = { page: c.page, y: c.y, c: [] });
    cur.c.push({ x: c.x, t: c.text.replace(/\s+/g, ' ').trim() });
  });
  rows.forEach(function (r) { r.c.sort(function (a, b) { return a.x - b.x; }); r.t = r.c.map(function (c) { return c.t; }); r.s = r.t.join(' '); });
  var all = rows.map(function (r) { return r.s; }).join('\n');
  var acc = /(\d{5,8}) ?:? ?: ?רפסמ ןובשח/.exec(all) || /# ?(\d{5,8})/.exec(all), asOf = /(\d\d)\/(\d\d)\/(\d{4}) ?: ?ךיראתל/.exec(all);
  if (!asOf) throw new Error('statement date not found');
  if (!acc) throw new Error('account number not found');
  var st = { account: acc[1], asOf: asOf[3] + '-' + asOf[2] + '-' + asOf[1], positions: [], moves: [], total: null, cash: null };
  var part = '', hasBal = false;
  rows.forEach(function (r) {
    if (/תורתי טוריפ/.test(r.s)) { part = 'pos'; return; }
    if (/תועונת טוריפ/.test(r.s)) { part = 'mov'; return; }
    if (!part) return;
    if (/תומכ תרתי/.test(r.s)) hasBal = true;
    var t = r.t, nums = t.filter(function (x) { return ST_NUM.test(x); }).length;
    if (part === 'pos') {
      if (nums === 2 && /כ"הס/.test(r.s)) { st.total = stNum_(t[1]); part = ''; return; }
      if (nums < 2) return;                                                     // headings
      if (nums !== 5) throw new Error('unreadable holding row: ' + r.s);
      var name = t.slice(5), code = /^\d+$/.test(name[name.length - 1]) ? name.pop() : null;
      if (!code && !/תיפסכ הרתי/.test(name.join(' '))) throw new Error('holding without a number: ' + r.s);
      if (!code) { st.cash = stNum_(t[1]); return; }
      st.positions.push({ code: code, name: stHeb_(name.join(' ')), units: stNum_(t[4]), price: stNum_(t[3]), cost: stNum_(t[2]), value: stNum_(t[1]) });
      return;
    }
    if (nums < 5) { if (nums && ST_DATE.test(t[t.length - 1])) throw new Error('unreadable movement row: ' + r.s); return; }   // headings and legal text
    var q = t.slice(), m = {};
    if (ST_DATE.test(q[q.length - 1])) m.date = stDay_(q.pop());
    if (hasBal) m.unitsAfter = stNum_(q.shift());
    if (ST_DATE.test(q[0])) m.settle = stDay_(q.shift());
    if (q.length < 7) throw new Error('unreadable movement row: ' + r.s);
    m.cashAfter = stNum_(q[0]); m.tax = stNum_(q[1]); m.fee = stNum_(q[2]); m.amount = stNum_(q[3]); m.price = stNum_(q[4]); m.units = stNum_(q[5]);
    q = q.slice(6); m.code = /^\d+$/.test(q[q.length - 1]) ? q.pop() : null; m.type = stHeb_(q.shift()); m.name = stHeb_(q.join(' '));
    st.moves.push(m);
  });
  if (st.total === null) throw new Error('total not found');
  if (st.cash === null) throw new Error('cash line not found');
  return st;
}

/* ---------- movements → ledger events ---------- */
var ST_USD = { '99028': 1, '99218': 1, '99226': 1 };                            // dollars, dollars owed, dollars on the way
function stIsTax_(code) { return /^999(29|39)\d\d$/.test(code || ''); }
function stSecurity_(code) { return !!code && code !== '0' && code !== '900' && !ST_USD[code] && !/^9999/.test(code) && !stIsTax_(code); }
/* ticker from the statement's own name, unless the Holdings tab names it */
function stSymbol_(code, name, map) {
  if (map && map[code]) return map[code];
  var n = String(name).replace(/ US$/, '').replace(/[()]+$/, ''), m = /^דיבדנד ([A-Z.]{1,6})\)/.exec(n) || /\(([A-Z.]{1,6})$/.exec(n) || /(?:^|[^A-Z.])([A-Z]{1,8}(?:\.[A-Z]+)?)$/.exec(n);
  return m ? m[1] : code;
}
function stEvents(st, map) {
  var out = [], memo = 0, mv = st.moves, bySym = {};
  /* symbol → code, for lines that name only a ticker: this statement's own trades and the Holdings tab. Two codes for one symbol: left empty, never guessed */
  var pair = function (sym, code) { bySym[sym] = bySym[sym] === undefined || bySym[sym] === code ? code : ''; };
  mv.forEach(function (m) { if (stSecurity_(m.code)) pair(stSymbol_(m.code, m.name, map), m.code); });
  Object.keys(map || {}).forEach(function (c) { pair(map[c], c); });
  for (var i = 0; i < mv.length; i++) {
    var m = mv[i], e = { date: m.date, settle: m.settle || '', kind: '', code: m.code || '', symbol: '', name: m.name, units: 0, price: null, cur: '', ils: m.amount, usd: 0, fee: m.fee, tax: m.tax, fx: null, note: '', raw: m.code || '' };
    var bad = function (w) { throw new Error('unknown movement (' + w + '): ' + [m.date, m.type, m.name, m.code].join(' ')); };
    if (m.code === '0') bad('dollar line without its trade');
    if (stSecurity_(m.code)) {
      e.symbol = stSymbol_(m.code, m.name, map); e.units = m.units; e.price = m.price / 100;
      if (/^[קמ]\/(חו"ל|ערבז)$/.test(m.type)) {
        var u = mv[i + 1]; e.kind = m.type.charAt(0) === 'ק' ? 'buy' : 'sell'; e.cur = 'USD';
        if (!u || u.code !== '0' || u.type !== 'USD' || !/^(חיוב|זיכוי) במט"ח$/.test(u.name)) bad('no dollar line after a trade');
        e.usd = /^זיכוי/.test(u.name) ? u.units : -u.units; i++;
        if ((e.kind === 'buy') !== (e.units > 0) || (e.kind === 'buy') !== (e.usd <= 0) && e.usd !== 0) bad('direction');
        if (Math.abs(Math.abs(e.units * e.price) - Math.abs(e.usd)) > Math.abs(e.units) * 0.0001 + 0.02) bad('units × price ≠ amount');
      } else if (m.type === 'קניה' || m.type === 'מכירה') {
        e.kind = m.type === 'קניה' ? 'buy' : 'sell'; e.cur = 'ILS';
        if ((e.kind === 'buy') !== (e.units > 0) || (e.kind === 'buy') !== (e.ils < 0)) bad('direction');
        if (Math.abs(-e.units * e.price - e.fee - e.ils) > Math.abs(e.units) * 0.0001 + 0.02) bad('units × price ≠ amount');
      } else if (m.type === 'הפקדה' || m.type === 'הפ/חוץ') { e.kind = 'transfer_in'; e.cur = 'ILS'; }
      else if (m.type === 'זכויות') { e.kind = 'rights'; e.price = 0; e.cur = 'USD'; }
      /* taken off the account for nothing, like warrants that expired. With any money in it, it is something else and stops the import */
      else if (m.type === 'מ/מחיק') { if (!(m.units < 0) || m.amount || m.price || m.fee || m.tax) bad('removal that isn\'t at zero value'); e.kind = 'expired'; e.price = 0; e.cur = 'USD'; }
      else bad('type');
    } else if (m.code === '99028') {
      e.usd = m.units; e.cur = 'USD'; e.fx = m.price / 100;
      var who = /^([A-Z.]+) US\b/.exec(m.name) || /\b([A-Z.]+) US$/.exec(m.name) || /([A-Z.]+) US/.exec(m.name);
      if (m.type === 'קניה' || m.type === 'מכירה') { e.kind = 'fx'; if (Math.abs(e.usd * e.fx + e.ils) > Math.abs(e.usd) * 0.0001 + 0.02) bad('dollars × rate ≠ amount'); }
      else {
        if (m.type === 'הפ/דיב') e.kind = 'dividend'; else if (m.type === 'מש/מסח') e.kind = 'dividend_tax';
        else if (/^(מש\/עמל|מ\/ערבז|מ\/ע\/סכ)$/.test(m.type)) e.kind = 'fee'; else bad('type');
        if ((e.kind === 'dividend') !== (e.usd > 0)) bad('direction');
        if (who) { e.symbol = who[1]; e.code = bySym[who[1]] || ''; }
        else if (/זמן אמת/.test(m.name)) e.note = 'live quotes'; else bad('fee without a stock');
      }
    } else if (stIsTax_(m.code)) {
      if (m.amount === 0) { memo++; continue; }                                  // tax counters, no money moved
      e.cur = 'ILS'; e.kind = m.amount < 0 ? 'tax' : 'tax_refund'; if (m.type !== (m.amount < 0 ? 'קניה' : 'מכירה')) bad('type');
    } else if (m.code === '900' || m.code === '9999905') {
      e.cur = 'ILS';
      if (m.type === 'ריבית') e.kind = 'interest';
      else if (m.type === 'עמלה') { e.kind = 'fee'; e.note = 'live quotes'; }
      else if (m.type === 'העברה') {
        if (/^הטבת/.test(m.name)) e.kind = 'bonus';
        else if (/הפקדה/.test(m.name) && m.amount > 0) e.kind = 'deposit';
        else if (/העברה ל/.test(m.name) && m.amount < 0) e.kind = 'withdrawal';
        else bad('transfer');
      } else bad('type');
    } else bad('code');
    if (!e.date) throw new Error('movement without a date: ' + m.name);
    if (!e.kind) bad('kind');
    out.push(e);
  }
  /* a stable id: same statement line → same id, also when a half-year statement repeats it; identical lines get 1, 2, 3… */
  var seen = {};
  out.forEach(function (e) { var k = [e.date, e.settle, e.kind, e.raw, e.name, e.units, e.price, e.ils, e.usd, e.fee].join('|'); seen[k] = (seen[k] || 0) + 1; e.id = stHash_(k + '|' + seen[k]); });
  out.memo = memo;
  return out;
}
function stHash_(s) {                                                           // 53-bit, enough for a few thousand lines
  var a = 0xdeadbeef, b = 0x41c6ce57, i, c;
  for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 'e' + (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/* ---------- checks ---------- */
function stClose(st) {                                                          // what the statement says is there at the end
  var c = { units: {}, ils: st.cash, usd: 0 };
  st.positions.forEach(function (p) { if (ST_USD[p.code]) c.usd += p.units; else if (stSecurity_(p.code)) c.units[p.code] = (c.units[p.code] || 0) + p.units; });
  c.usd = stR2_(c.usd); return c;
}
function stRoll(open, events) {
  var c = { units: {}, ils: open.ils, usd: open.usd }, k; for (k in open.units) c.units[k] = open.units[k];
  events.forEach(function (e) { c.ils += e.ils; c.usd += e.usd; if (e.units) c.units[e.code] = (c.units[e.code] || 0) + e.units; });
  c.ils = stR2_(c.ils); c.usd = stR2_(c.usd); return c;
}
function stDiff(got, want) {
  var d = [], k, all = {};
  if (Math.abs(got.ils - want.ils) > 0.011) d.push({ what: '₪ cash', got: got.ils, want: want.ils });
  if (Math.abs(got.usd - want.usd) > 0.011) d.push({ what: '$ cash', got: got.usd, want: want.usd });
  for (k in got.units) all[k] = 1; for (k in want.units) all[k] = 1;
  for (k in all) if (Math.abs((got.units[k] || 0) - (want.units[k] || 0)) > 0.0011) d.push({ what: 'units ' + k, got: stR2_(got.units[k] || 0), want: want.units[k] || 0 });
  return d;
}
/* checks a statement on its own: parts add up to the total, value = units × price, running ₪ balance follows every line */
function stSelfCheck(st) {
  var d = [], sum = st.cash, usd = st.positions.filter(function (p) { return p.code === '99028'; })[0];
  st.positions.forEach(function (p) {
    sum += p.value;
    if (stIsTax_(p.code) || (p.units === 0 && /^דיבדנד/.test(p.name))) return;            // tax counters, dividends on the way: a value without units
    var ils = p.units * p.price / 100, r = usd ? usd.price / 100 : null, okIls = Math.abs(ils - p.value) <= 0.02 + Math.abs(p.units) * 0.0001, okUsd = r !== null ? Math.abs(ils * r - p.value) <= 0.03 + Math.abs(p.units) * 0.0002 : p.value > ils * 2 && p.value < ils * 6;
    if (!okIls && !okUsd) d.push({ what: 'value of ' + p.name, got: stR2_(ils), want: p.value });
  });
  if (Math.abs(sum - st.total) > 0.02) d.push({ what: 'total', got: stR2_(sum), want: st.total });
  for (var i = 1; i < st.moves.length; i++) if (Math.abs(st.moves[i - 1].cashAfter + st.moves[i].amount - st.moves[i].cashAfter) > 0.011) { d.push({ what: 'running ₪ balance at line ' + (i + 1), got: stR2_(st.moves[i - 1].cashAfter + st.moves[i].amount), want: st.moves[i].cashAfter }); break; }
  return d;
}
/* the balance just before the first line, from the statement's own running balances (used only after a missing month) */
function stOpening(st, events) {
  var close = stClose(st), neg = { units: {}, ils: close.ils, usd: close.usd }, k;
  for (k in close.units) neg.units[k] = close.units[k];
  events.forEach(function (e) { neg.ils -= e.ils; neg.usd -= e.usd; if (e.units) neg.units[e.code] = (neg.units[e.code] || 0) - e.units; });
  neg.ils = stR2_(neg.ils); neg.usd = stR2_(neg.usd); for (k in neg.units) { neg.units[k] = Math.round(neg.units[k] * 1e4) / 1e4; if (!neg.units[k]) delete neg.units[k]; }
  return neg;
}

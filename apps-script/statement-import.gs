/**
 * Arnak · statement importer (Google Apps Script, no AI, free).
 * Looks at one private Drive folder, reads every new Excellence PDF and adds its lines to the 'Ledger' tab — only if the
 * statement fully reconciles (units, ₪ cash, $ cash, its own total, its running balances) with the statement before it.
 *   Tabs: Ledger (one row per money or share movement) · Statements (one row per PDF, also the commit mark)
 *         · Statement positions (what the statement showed at month end).
 *   Same file or same content again → skipped. A changed version of a month → quarantined with the differences; writing
 *   "approve" in its Action cell accepts it, and lines that disappeared are marked superseded, never deleted.
 *   Anything unreadable or not adding up → quarantined with the reason, nothing written to the Ledger.
 *   A line typed before its statement ("awaiting statement") is replaced by the statement line that confirms it (stMatch_); one that
 *   can't be matched keeps waiting, and gets a "check: …" note if someone should look. Its status is then changed by hand.
 *   The PDFs are only read: never moved, renamed or deleted.
 *   REVIEW MODE (default): a new statement that reconciles is only marked "ready for approval"; its lines enter the Ledger after
 *   "approve" is written in its Action cell. Script Property ST_MODE = auto turns that off; anything else keeps review on.
 * Safe to stop at any point: the Statements row is written last, and lines already added are recognised by their id.
 * Setup: run setupStatements() once. Settings live in Script Properties: ST_FOLDER_ID, ST_ACCOUNT, ST_MODE.
 */
var ST_TZ = 'Asia/Jerusalem', ST_VERSION = 1;
var LG = ['Date', 'Settled', 'Event', 'Symbol', 'Name', 'Units', 'Price', 'Currency', 'Cash ₪', 'Cash $', 'Fee ₪', 'USD/ILS', 'Status', 'Source', 'Note', 'Code', 'Id'];
var SH = ['Period end', 'Status', 'Reason', 'Action', 'Total ₪', 'Cash ₪', 'Cash $', 'Lines', 'New lines', 'Imported at', 'File', 'File id', 'File hash', 'Content key', 'Parser', 'Covers from'];
var PS = ['Period end', 'Code', 'Symbol', 'Name', 'Units', 'Price', 'Currency', 'Value ₪', 'Cost ₪', 'USD/ILS', 'Id'];

/* once: finds the statements folder by name, remembers its id and the account number of the statements in it, turns review mode on, sets the timer */
var ST_FOLDER_NAME = 'דוחות Excellence';
function setupStatements() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('ST_FOLDER_ID');
  if (!id) { var it = DriveApp.getFoldersByName(ST_FOLDER_NAME), f = it.hasNext() ? it.next() : null; if (!f || it.hasNext()) throw new Error('need exactly one Drive folder named ' + ST_FOLDER_NAME); id = f.getId(); props.setProperty('ST_FOLDER_ID', id); }
  if (!props.getProperty('ST_ACCOUNT')) {
    var files = DriveApp.getFolderById(id).getFilesByType('application/pdf'), acc = {}, n = 0;
    while (files.hasNext() && n < 3) { try { acc[stParse(pdfCells(files.next().getBlob().getBytes())).account] = 1; n++; } catch (e) {} }
    if (Object.keys(acc).length !== 1) throw new Error('could not tell which account the statements belong to');
    props.setProperty('ST_ACCOUNT', Object.keys(acc)[0]);
  }
  if (!props.getProperty('ST_MODE')) props.setProperty('ST_MODE', 'review');
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'importStatements') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('importStatements').timeBased().everyDays(1).atHour(6).nearMinute(20).inTimezone(ST_TZ).create();
}

/* ---------- pure planning: no services ---------- */
function stMonthEnd_(d) { var x = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)); return x.toISOString().slice(0, 10); }
function stNextMonthEnd_(d) { return stMonthEnd_(d.slice(0, 7) === d.slice(0, 5) + '12' ? (+d.slice(0, 4) + 1) + '-01-01' : d.slice(0, 5) + ('0' + (+d.slice(5, 7) + 1)).slice(-2) + '-01'); }
/* the statement's content without layout: used to tell a duplicate from a revision */
function stKey_(st, ev) {
  return stHash_(JSON.stringify([st.account, st.asOf, st.total, st.cash, st.positions.map(function (p) { return [p.code, p.units, p.price, p.value, p.cost]; }).sort(), ev.map(function (e) { return e.id; }).sort()]));
}
/**
 * state: { account, map, statements: [{ asOf, status, action, key, hash, total, close, from }], ledger: [the Ledger's lines, see stState_] }
 * → { status: 'imported' | 'skipped' | 'quarantined', reason, add: [events], supersede: [ids], replace: [{ id, by }], check: [{ id, why }], gaps: [month ends], open, close … }
 */
function stPlan(state, cells, hash) {
  var r = { status: 'quarantined', reason: '', add: [], supersede: [], replace: [], check: [], gaps: [], notes: [] };
  var no = function (w) { r.reason = w; return r; }, say = function (d) { return d.slice(0, 4).map(function (x) { return x.what + ': ' + x.got + ' vs ' + x.want; }).join('; '); };
  var st, ev;
  try { st = stParse(cells); r.asOf = st.asOf; ev = stEvents(st, state.map); } catch (e) { return no('could not read: ' + (e && e.message || e)); }
  r.st = st; r.events = ev; r.key = stKey_(st, ev); r.close = stClose(st);
  if (state.account && st.account !== state.account) return no('another account');
  if (st.asOf !== stMonthEnd_(st.asOf)) return no('not a month-end statement');
  var self = stSelfCheck(st); if (self.length) return no('does not add up: ' + say(self));
  var done = state.statements.filter(function (s) { return s.status === 'imported'; }).sort(function (a, b) { return a.asOf < b.asOf ? -1 : 1; });
  var same = done.filter(function (s) { return s.asOf === st.asOf; })[0], revised = false;
  if (same) {
    if (same.key === r.key) { r.status = 'skipped'; r.reason = 'same content as the statement already imported'; return r; }
    revised = true;
  }
  /* what period this statement covers: its month, or the half-year when it lists it */
  var month = st.asOf.slice(0, 8) + '01', d0 = ev.map(function (e) { return e.date; }).concat(st.asOf).sort()[0], half = st.asOf.slice(0, 5) + (st.asOf.slice(5, 7) === '06' ? '01-01' : '07-01');
  r.from = d0 < month && /-(06|12)-/.test(st.asOf) ? half : month;
  if (d0 < r.from) return no('has lines from before its period: ' + d0);
  /* opening = the last imported statement before the period */
  var before = done.filter(function (s) { return s.asOf < r.from; }).pop(), open, m;
  var others = done.filter(function (s) { return s.asOf !== st.asOf; }), have = {}; others.forEach(function (s) { for (var a = s.from; a <= s.asOf; a = stNextMonthEnd_(stMonthEnd_(a)).slice(0, 8) + '01') have[stMonthEnd_(a)] = 1; });
  if (before) for (m = stNextMonthEnd_(before.asOf); m < r.from; m = stNextMonthEnd_(m)) if (!have[m]) r.gaps.push(m);
  r.first = !before;
  if (!before) open = { units: {}, ils: 0, usd: 0 };
  else open = before.close;
  var pend = st.positions.some(function (p) { return p.code === '99218' || p.code === '99226'; }), diff = stDiff(stRoll(open, ev), r.close);
  /* the statement prints dollar trades rounded, so its own dollar balance can drift by up to a cent per trade (5 cents when some
     are still settling, never more than 5). Allowed only for dollars, and always written in the reason */
  var trades = ev.filter(function (e) { return (e.kind === 'buy' || e.kind === 'sell') && e.usd; }).length, slack = pend ? 0.05 : Math.min(0.05, trades * 0.01);
  diff = diff.filter(function (x) { if (x.what === '$ cash' && Math.abs(x.got - x.want) <= slack + 1e-9) { r.notes.push('$' + Math.abs(stR2_(x.got - x.want)) + ' rounding on dollar trades'); return false; } return true; });
  if (diff.length) {
    if (!r.gaps.length) return no((r.first ? 'first statement, opening balance is not zero: ' : 'does not continue from ' + before.asOf + ': ') + say(diff));
    var od = stOpening(st, ev), bad = stOpeningCheck_(st, od); if (bad) return no('missing month before it, and its own opening is unclear: ' + bad);
    /* shares changed hands in the missing month: don't build on that without a human yes */
    if (diff.some(function (x) { return /^units/.test(x.what); }) && !/^approve/i.test(state.approve && state.approve[st.asOf + '|' + r.key] || '')) return no('waiting for ' + r.gaps.map(function (g) { return g.slice(0, 7); }).join(', ') + ' (holdings changed there: ' + say(diff) + ')');
    r.notes.push('missing ' + r.gaps.map(function (g) { return g.slice(0, 7); }).join(', ') + '; net change there, not explained: ' + diff.map(function (x) { return x.what + ' ' + (x.want - x.got > 0 ? '+' : '') + stR2_(x.want - x.got); }).join(', '));
  }
  /* compare with what the ledger already has for the same period */
  var ids = {}; ev.forEach(function (e) { ids[e.id] = e; });
  var known = {}; state.ledger.forEach(function (l) { known[l.id] = l; });
  var committed = {}; done.forEach(function (s) { committed[s.asOf] = 1; });
  var gone = state.ledger.filter(function (l) { return l.status === 'verified' && l.date >= r.from && l.date <= st.asOf && !ids[l.id] && committed[l.source]; });
  var late = ev.filter(function (e) { return (!known[e.id] || known[e.id].status === 'superseded') && e.date < month && have[stMonthEnd_(e.date)]; });
  if (revised) {
    var fresh = ev.filter(function (e) { return !known[e.id]; }).length;
    if (!/^approve/i.test(state.approve && state.approve[st.asOf + '|' + r.key] || '')) return no('revised statement: ' + fresh + ' new and ' + gone.length + ' missing lines, total ' + same.total + ' → ' + st.total + '. Write "approve" in Action to accept');
    r.supersede = gone.map(function (l) { return l.id; });
  } else if (gone.length || late.length) return no('disagrees with months already imported: ' + gone.length + ' lines missing, ' + late.length + ' new');
  /* the month after must still open where this one ends */
  var next = done.filter(function (s) { return s.asOf > st.asOf; })[0];
  if (next && next.from === stNextMonthEnd_(st.asOf).slice(0, 8) + '01' && next.open) { var nd = stDiff(r.close, next.open).filter(function (x) { return !(x.what === '$ cash' && Math.abs(x.got - x.want) <= 0.05); }); if (nd.length) return no('the next statement (' + next.asOf + ') does not start where this one ends: ' + say(nd)); }
  r.revive = ev.filter(function (e) { return known[e.id] && known[e.id].status === 'superseded'; }).map(function (e) { return e.id; });
  r.add = ev.filter(function (e) { return !known[e.id]; });
  /* something bought that leaves for nothing is unusual: only rights that were received for free may go without a yes */
  var free = {}; state.ledger.concat(ev).forEach(function (l) { if (l.kind === 'rights' && l.code && l.status !== 'superseded') free[l.code] = 1; });
  var lost = ev.filter(function (e) { return e.kind === 'expired' && !free[e.code]; });
  if (lost.length && !/^approve/i.test(state.approve && state.approve[st.asOf + '|' + r.key] || '')) return no('removed from the account at zero value: ' + lost.map(function (e) { return e.symbol + ' ' + -e.units; }).join(', ') + '. Write "approve" in Action to accept');
  var used = {}; state.ledger.forEach(function (l) { var m = l.status === 'replaced by statement' && /confirmed by (\S+)$/.exec(l.note || ''); if (m) m[1].split('+').forEach(function (id) { used[id] = 1; }); });
  var wait = state.ledger.filter(function (l) { return l.status === 'awaiting statement'; }), match = stMatch_(wait, ev, r.from, st.asOf, used, function (d) { return !!have[stMonthEnd_(d)]; });
  r.replace = match.hits; r.check = match.checks;
  /* the statement knows only the day the broker removed them: the day they expired is kept beside it */
  match.hits.forEach(function (h) { var l = known[h.id], e = ids[h.by[0]]; if (l.kind === 'expired' && l.date !== e.date) e.note = 'Expired ' + l.date + ', removed by the broker ' + e.date; });
  if (r.check.length) r.notes.push(r.check.length + (r.check.length === 1 ? ' waiting line' : ' waiting lines') + ' to check (see their notes in the Ledger)');
  r.open = diff.length ? stOpening(st, ev) : open;
  if (state.mode === 'review' && !/^approve/i.test(state.approve && state.approve[st.asOf + '|' + r.key] || '')) {
    r.status = 'ready for approval'; r.reason = ['everything adds up, ' + r.add.length + ' new lines. Write "approve" in Action to add them'].concat(r.notes).join(' · '); return r;
  }
  r.status = 'imported'; r.reason = r.notes.join(' · ');
  return r;
}
/* the opening worked out backwards must equal the running balances printed on the first lines */
function stOpeningCheck_(st, od) {
  var m = st.moves[0]; if (!m) return '';
  if (Math.abs(m.cashAfter - m.amount - od.ils) > 0.011) return '₪ cash';
  var seen = {}, bad = '';
  st.moves.forEach(function (x) {
    if (!stSecurity_(x.code) || x.unitsAfter === undefined || seen[x.code]) return; seen[x.code] = 1;
    if (Math.abs(x.unitsAfter - x.units - (od.units[x.code] || 0)) > 0.0011) bad = 'units of ' + x.name;
  });
  return bad;
}

/* ---------- the sheet ---------- */
function stTab_(ss, name, head) { var t = ss.getSheetByName(name); if (!t) { t = ss.insertSheet(name); stFormat_(t, head); } if (!t.getLastRow()) t.getRange(1, 1, 1, head.length).setValues([head]); return t; }
/* dates stay dates and numbers stay numbers (so formulas can add them up); names, codes and ids stay text */
function stFormat_(t, head) {
  head.forEach(function (h, i) {
    var c = String.fromCharCode(65 + i), f = /^(Date|Settled|Period end|Covers from)$/.test(h) ? 'yyyy-mm-dd' : /^(Symbol|Name|Code|Id|File|File id|File hash|Content key|Action|Reason|Note)$/.test(h) ? '@' : '';
    if (f) t.getRange(c + ':' + c).setNumberFormat(f);
  });
}
/**
 * Waiting lines (typed before their statement) and the statement lines that confirm them. One statement line confirms one waiting line:
 *   same type, same security, same currency, a date within a week (the trade or the settlement date of either), and
 *   trades: the same units, and a total within 2% · conversions: the dollar amount, estimates up to 5% off · everything else: the exact amount.
 *   One typed trade or transfer may be listed in parts: that day's lines, when together they are exactly its units or amount.
 *   A commission typed with its trade goes with the trade. A tax_due line (tax owed, no money moved) is closed by a tax charge of its amount.
 * What isn't matched is never dropped: it keeps waiting. It gets a "check: …" note when the statement should have had it, or when more than
 * one line could be the match. used = statement lines that already confirmed something. imported(day) = that day's month is in the Ledger.
 * → { hits: [{ id, by: [statement line ids] }], checks: [{ id, why }] }
 */
var ST_NEAR = 7, ST_LATE = 5;
function stMatch_(wait, ev, from, to, used, imported) {
  var day = function (d) { return Date.parse(d + 'T00:00:00Z') / 864e5; }, days = function (x) { return [day(x.date), day(x.settle || x.date)]; };
  var gap = function (l, e) { var a = days(l), b = days(e); return Math.min(Math.abs(a[0] - b[0]), Math.abs(a[0] - b[1]), Math.abs(a[1] - b[0]), Math.abs(a[1] - b[1])); };
  var money = function (x) { return x.usd ? ['USD', x.usd] : x.ils ? ['ILS', x.ils] : ['', 0]; };
  var security = function (l, e) { return !l.symbol && !e.symbol ? true : !l.symbol || !e.symbol ? false : l.code && e.code ? l.code === e.code : l.symbol === e.symbol; };
  var total = function (x) { return Math.abs((x.cur === 'USD' ? x.usd : 0) || x.units * (x.price || 0) || x.ils || 0); }, close = function (a, b) { return !a || !b || Math.abs(a - b) <= 0.02 * b; };
  var alike = function (l, e) { return e.kind === l.kind && security(l, e) && gap(l, e) <= ST_NEAR && (l.units ? !!e.units && (!l.cur || !e.cur || l.cur === e.cur) : !e.units && money(l)[0] !== '' && money(l)[0] === money(e)[0]); }, may = function (l, e) { return !taken[e.id] && alike(l, e); };
  var exact = function (l, e) { return l.units ? Math.abs(l.units - e.units) < 1e-6 && close(total(l), total(e)) : Math.abs(money(l)[1] - money(e)[1]) < 0.011; };
  var taken = {}, by = {}, why = {}, hits = []; Object.keys(used || {}).forEach(function (k) { taken[k] = 1; });
  var hit = function (l, es) { by[l.id] = es.map(function (e) { return e.id; }); es.forEach(function (e) { taken[e.id] = 1; }); };
  var open = function (l) { return !by[l.id]; };
  /* one typed trade or transfer that the statement lists in parts */
  var parts = function (list) {
    list.filter(open).forEach(function (l) {
      if (!/^(buy|sell|deposit|withdrawal)$/.test(l.kind)) return; var d = {}; ev.forEach(function (e) { if (may(l, e)) (d[e.date] = d[e.date] || []).push(e); });
      var sum = function (es, f) { return es.reduce(function (a, e) { return a + f(e); }, 0); }, cash = function (e) { return money(e)[1]; };
      var fit = Object.keys(d).filter(function (k) { var es = d[k]; return es.length > 1 && (l.units ? Math.abs(sum(es, function (e) { return e.units; }) - l.units) < 1e-6 && close(total(l), sum(es, total)) : Math.abs(sum(es, cash) - cash(l)) < 0.011); });
      if (fit.length === 1) hit(l, d[fit[0]]); else if (fit.length) why[l.id] = 'more than one set of lines could be it';
    });
  };
  /* the closest dates first; a line whose only match went to another one is marked */
  var pair = function (list) {
    var p = []; list.forEach(function (l, i) { ev.forEach(function (e, j) { if (may(l, e) && exact(l, e)) p.push([gap(l, e), i, j]); }); });
    p.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; }).forEach(function (x) { var l = list[x[1]], e = ev[x[2]]; if (open(l) && !taken[e.id]) hit(l, [e]); });
    parts(list);
    list.filter(open).forEach(function (l) { if (!why[l.id] && ev.some(function (e) { return alike(l, e) && exact(l, e); })) why[l.id] = 'the statement has fewer lines like this than were typed'; });
  };
  var tradesOf = function (l) { return l.kind === 'fee' && l.symbol ? wait.filter(function (x) { return (x.kind === 'buy' || x.kind === 'sell') && x.symbol === l.symbol && x.date === l.date; }) : []; };
  var moves = wait.filter(function (l) { return l.units; }), fees = wait.filter(function (l) { return !l.units && tradesOf(l).length; }), owed = wait.filter(function (l) { return l.kind === 'tax_due'; });
  var rest = wait.filter(function (l) { return !l.units && l.kind !== 'tax_due' && fees.indexOf(l) < 0; });
  pair(moves);
  fees.forEach(function (l) {
    if (!tradesOf(l).every(function (x) { return !open(x); })) return;
    var near = ev.filter(function (e) { return may(l, e) || (!money(l)[1] && !taken[e.id] && e.kind === 'fee' && security(l, e) && gap(l, e) <= ST_NEAR); }).sort(function (a, b) { return Math.abs(money(l)[1] - money(a)[1]) - Math.abs(money(l)[1] - money(b)[1]) || gap(l, a) - gap(l, b); });
    if (near.length) hit(l, near.slice(0, 1)); else why[l.id] = 'its trade is there without this commission';
  });
  pair(rest);
  var guess = rest.filter(function (l) { return l.kind === 'fx' && open(l); }), like = function (l, e) { return may(l, e) && Math.abs(money(l)[1] - money(e)[1]) <= 0.05 * Math.abs(money(e)[1]); };
  guess.map(function (l) { var es = ev.filter(function (e) { return like(l, e); }); return { l: l, es: es, alone: es.length === 1 && guess.filter(function (x) { return like(x, es[0]); }).length === 1 }; })
    .forEach(function (x) { if (x.alone) { hit(x.l, x.es); delete why[x.l.id]; } else if (x.es.length) why[x.l.id] = 'more than one conversion could be it'; });
  owed.forEach(function (l) {
    var tax = ev.filter(function (e) { return e.kind === 'tax' && !taken[e.id] && (e.settle || e.date) >= l.date; }), same = tax.filter(function (e) { return Math.abs(-e.ils - l.price) < 0.011; })[0];
    if (same) hit(l, [same]); else if (tax.length) why[l.id] = 'tax was charged, but not this amount';
  });
  var statement = ' the ' + to + ' statement', checks = [];
  wait.forEach(function (l) {
    if (!open(l)) return; var last = l.settle > l.date ? l.settle : l.date;
    if (!why[l.id] && l.kind !== 'tax_due' && day(to) - day(last) > ST_LATE && (last >= from || imported(last))) why[l.id] = 'not in' + statement;
    if (why[l.id]) checks.push({ id: l.id, why: why[l.id] + (/statement$/.test(why[l.id]) ? '' : ',' + statement) });
  });
  /* commissions first: if a run stops midway, a commission never waits without its trade */
  fees.concat(moves, rest, owed).forEach(function (l) { if (!open(l)) hits.push({ id: l.id, by: by[l.id] }); });
  return { hits: hits, checks: checks };
}
/* a line's note without what an earlier statement wrote, plus the new text */
function stNote_(note, add) { var n = String(note || '').replace(/(^| · )(check: |confirmed by ).*$/, ''); return add ? (n ? n + ' · ' : '') + add : n; }
function stToCheck_(l) { return l.status === 'awaiting statement' && /(^| · )check: /.test(l.note); }
function stRows_(t, n) { var l = t.getLastRow(); return l > 1 ? t.getRange(2, 1, l - 1, n).getDisplayValues() : []; }
function stN_(v) { if (v === '') return null; var n = Number(String(v).replace(/[^0-9.\-]/g, '')); return /\([^()]*\d[^()]*\)/.test(v) ? -Math.abs(n) : n; }      // brackets around a number: below zero
function stState_(ss, T) {
  var s = { account: '', map: {}, statements: [], ledger: [], approve: {}, hashes: {}, posIds: {}, rows: {} };
  var h = ss.getSheetByName('Holdings');
  if (h) stRows_(h, 2).forEach(function (r) { if (r[0] && r[1]) s.map[r[0]] = r[1]; });
  var pos = {}; stRows_(T.pos, PS.length).forEach(function (r) { s.posIds[r[10]] = 1; var q = pos[r[0]] = pos[r[0]] || {}; q[r[1]] = (q[r[1]] || 0) + (stN_(r[4]) || 0); });
  stRows_(T.st, SH.length).forEach(function (r, i) {
    var x = { asOf: r[0], status: r[1], action: r[3], reason: r[2], total: r[4], hash: r[12], key: r[13], parser: r[14], from: r[15], row: i + 2 };
    if (x.status === 'imported') {
      x.close = { units: {}, ils: stN_(r[5]), usd: stN_(r[6]) }; for (var k in pos[x.asOf] || {}) if (stSecurity_(k)) x.close.units[k] = pos[x.asOf][k];
    }
    if (x.action) s.approve[x.asOf + '|' + x.key] = x.action;
    s.statements.push(x); if (x.hash) s.hashes[x.hash] = x;
  });
  s.ledger = stRows_(T.lg, LG.length).map(function (r, i) { return { date: r[0], settle: r[1], kind: r[2], symbol: r[3], status: r[12], source: r[13], note: r[14], id: r[16], row: i + 2, code: r[15], units: stN_(r[5]) || 0, price: stN_(r[6]) || 0, cur: r[7], ils: stN_(r[8]) || 0, usd: stN_(r[9]) || 0 }; });
  /* where each imported statement started = where it ended minus its own lines */
  s.statements.forEach(function (x) {
    if (!x.close) return; var o = { units: {}, ils: x.close.ils, usd: x.close.usd }, k; for (k in x.close.units) o.units[k] = x.close.units[k];
    s.ledger.forEach(function (l) { if (l.status !== 'verified' || l.date < x.from || l.date > x.asOf) return; o.ils -= l.ils; o.usd -= l.usd; if (l.units) o.units[l.code] = (o.units[l.code] || 0) - l.units; });
    o.ils = stR2_(o.ils); o.usd = stR2_(o.usd); x.open = o;
  });
  return s;
}
function stLedgerRow_(e, status, source) {
  return [e.date, e.settle, e.kind, e.symbol, e.name, e.units || '', e.price === null ? '' : e.price, e.cur, stR2_(e.ils) || '', stR2_(e.usd) || '', e.fee || '', e.fx || '', status, source, e.note, e.code, e.id];
}
/* one PDF: plan, write lines, then the Statements row (the commit) */
function stImportOne_(ss, T, name, fileId, hash, bytes, stamp) {
  var state = stState_(ss, T), p; state.account = T.account;
  var cells; try { cells = pdfCells(bytes); } catch (e) { p = { status: 'quarantined', reason: 'could not read the PDF: ' + (e && e.message || e), asOf: '' }; }
  state.mode = T.mode; p = p || stPlan(state, cells, hash);
  if (p.status === 'imported') {
    var byId = {}; state.ledger.forEach(function (l) { byId[l.id] = l.row; });
    var mark = function (ids, w) { ids.forEach(function (id) { T.lg.getRange(byId[id], 13).setValue(w); }); };
    if (p.add.length) { var rows = p.add.map(function (e) { return stLedgerRow_(e, 'verified', p.asOf); }), at = T.lg.getRange(T.lg.getLastRow() + 1, 1, rows.length, LG.length); at.setValues(rows); }
    var notes = {}; state.ledger.forEach(function (l) { notes[l.id] = l.note; });
    var write = function (id, add) { var n = stNote_(notes[id], add); if (n !== notes[id]) T.lg.getRange(byId[id], 15).setValue(n); };
    mark(p.supersede, 'superseded'); mark(p.revive || [], 'verified');
    p.replace.forEach(function (h) { write(h.id, 'confirmed by ' + h.by.join('+')); mark([h.id], 'replaced by statement'); });
    p.check.forEach(function (c) { write(c.id, 'check: ' + c.why); });
    var usd = p.st.positions.filter(function (x) { return x.code === '99028'; })[0];
    var pr = p.st.positions.filter(function (x) { return !stIsTax_(x.code); }).map(function (x) {
      var ils = Math.abs(x.units * x.price / 100 - x.value) <= 0.02 + Math.abs(x.units) * 0.0001;
      return [p.asOf, x.code, stSecurity_(x.code) ? stSymbol_(x.code, x.name, state.map) : 'USD', x.name, x.units, x.price / 100, ST_USD[x.code] || ils ? 'ILS' : 'USD', x.value, x.cost, usd ? usd.price / 100 : '', stHash_([p.key, x.code, x.name, x.units, x.value].join('|'))];
    }).filter(function (x) { return !state.posIds[x[10]]; });
    var old = state.statements.filter(function (s) { return s.asOf === p.asOf && s.status === 'imported'; });
    if (old.length) { var po = stRows_(T.pos, PS.length); po.forEach(function (x, i) { if (x[0] === p.asOf) T.pos.getRange(i + 2, 1).setValue('superseded ' + p.asOf); }); }
    if (pr.length) { var pa = T.pos.getRange(T.pos.getLastRow() + 1, 1, pr.length, PS.length); pa.setValues(pr); }
    old.forEach(function (s) { T.st.getRange(s.row, 2).setValue('superseded'); });
  }
  var prev = state.hashes[hash] || state.statements.filter(function (x) { return x.status === 'missing' && x.asOf === p.asOf; })[0], row = [p.asOf || '', p.status, p.reason, prev ? prev.action : '', p.st ? p.st.total : '', p.close ? p.close.ils : '', p.close ? p.close.usd : '', p.events ? p.events.length : '', p.status === 'imported' ? p.add.length : 0, stamp, name, fileId, hash, p.key || '', ST_VERSION, p.from || ''];
  if (prev && prev.status === p.status && prev.reason === p.reason) return p;     // still the same answer: nothing to write
  T.st.getRange(prev ? prev.row : T.st.getLastRow() + 1, 1, 1, SH.length).setValues([row]);
  return p;
}
function stHex_(bytes) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 32); }

function importStatements() {
  var ss = SpreadsheetApp.getActive(), stamp = Utilities.formatDate(new Date(), ST_TZ, 'yyyy-MM-dd HH:mm'), lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return 'busy';
  stHealth_(ss, { attempt: stamp, status: 'running', error: '' });
  try {
    var props = PropertiesService.getScriptProperties(), T = { lg: stTab_(ss, 'Ledger', LG), st: stTab_(ss, 'Statements', SH), pos: stTab_(ss, 'Statement positions', PS), account: props.getProperty('ST_ACCOUNT') || '', mode: props.getProperty('ST_MODE') === 'auto' ? 'auto' : 'review' };
    var state = stState_(ss, T), it = DriveApp.getFolderById(props.getProperty('ST_FOLDER_ID')).getFilesByType('application/pdf'), todo = [], count = { imported: 0, skipped: 0, quarantined: 0, 'ready for approval': 0 };
    var known = {}; state.statements.forEach(function (s) { known[s.hash] = s; });
    while (it.hasNext()) {
      var f = it.next(), bytes = f.getBlob().getBytes(), h = stHex_(bytes), k = known[h];
      if (k && k.status !== 'quarantined' && k.status !== 'ready for approval') continue;   // already decided; the others are looked at again (approved, or a missing month arrived)
      if (todo.some(function (x) { return x.hash === h; })) continue;                                                                         // the same file twice in the folder
      var asOf = ''; try { asOf = stParse(pdfCells(bytes)).asOf; } catch (e) {}
      todo.push({ name: f.getName(), id: f.getId(), hash: h, bytes: bytes, asOf: asOf });
    }
    todo.sort(function (a, b) { return a.asOf < b.asOf ? -1 : a.asOf > b.asOf ? 1 : 0; });
    var t0 = Date.now(), left = 0;
    todo.forEach(function (x) { if (Date.now() - t0 > 240000) { left++; return; } count[stImportOne_(ss, T, x.name, x.id, x.hash, x.bytes, stamp).status]++; });     // the rest continues tomorrow
    var all = stRows_(T.st, 3), q = all.filter(function (r) { return r[1] === 'quarantined'; }), rd = all.filter(function (r) { return r[1] === 'ready for approval'; });
    var look = stState_(ss, T).ledger.filter(stToCheck_).length;
    stHealth_(ss, { finished: stamp, success: stamp, status: q.length || rd.length || look ? 'partial' : todo.length ? 'ok' : 'no-change', error: rd.length ? 'waiting for approval: ' + rd.map(function (r) { return r[0].slice(0, 7); }).join(', ') : q.length ? q.length + ' statement(s) waiting for a look: ' + q[0][2].slice(0, 120) : look ? look + ' waiting line' + (look > 1 ? 's' : '') + ' to check (see the notes in the Ledger)' : left ? left + ' left for the next run' : '' });
    return JSON.stringify(count);
  } catch (e) {
    stHealth_(ss, { finished: stamp, status: 'failed', error: String(e && e.message || e).slice(0, 200) }); throw e;
  } finally { lock.releaseLock(); }
}
function stHealth_(ss, f) {
  var h = ss.getSheetByName('Health'); if (!h) return;
  var keys = h.getRange(1, 1, Math.max(h.getLastRow(), 1), 1).getDisplayValues().map(function (r) { return r[0]; }), row = keys.indexOf('statements') + 1;
  if (row < 1) { row = h.getLastRow() + 1; h.getRange(row, 1, 1, 2).setValues([['statements', 'Statement import']]); h.getRange(row, 8).setValue('26'); }
  var col = { attempt: 3, finished: 4, success: 5, status: 6, error: 7 };
  Object.keys(f).forEach(function (k) { h.getRange(row, col[k]).setValue(f[k]); });
}

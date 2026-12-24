/* Arnak · import, step 2: which column is what. Pure functions.
   The result is a "map", plain data: { kind, format, header, columns: { field: [names of columns] }, order, decimal, types: { word: type }, amountIs, account, accounts, date }.
   A remembered format is such a map with a name. A broker added by an agent (add, below) is one too, with a match function and, for odd files, a rows function. docs/agent/import.md */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, R = node ? require('../core/read.js') : root.ArnakRead, F = node ? require('./file.js') : root.ArnakImportFile, { KINDS, WORDS, CANCEL } = node ? require('../rules/import-words.js') : root.ArnakImportWords;
  for (const k in KINDS) for (const f in KINDS[k]) KINDS[k][f] = KINDS[k][f].split('|');
  const FIELDS = Object.fromEntries(Object.keys(KINDS).map((k) => [k, Object.keys(KINDS[k])])), MANY = ['fee', 'tax'];
  const plain = (h) => String(h).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s*[([][^)\]]*[)\]]\s*/g, ' ').replace(/[*#:"]/g, '').replace(/\s+/g, ' ').trim();
  /* names of the columns, each one once */
  const names = (cells) => { const seen = {}; return cells.map((c, i) => { const n = c || '(' + (i + 1) + ')'; seen[n] = (seen[n] || 0) + 1; return seen[n] > 1 ? n + ' (' + seen[n] + ')' : n; }); };
  function guess(header, kind) {
    const p = header.map(plain), used = new Set(), out = {}; for (const f of FIELDS[kind]) { const hits = []; for (const w of KINDS[kind][f]) p.forEach((h, i) => { if (h === w && !used.has(i) && !hits.includes(i)) hits.push(i); }); const take = MANY.includes(f) ? hits : hits.slice(0, 1); take.forEach((i) => used.add(i)); if (take.length) out[f] = take.map((i) => header[i]); }
    return out;
  }
  const money = (c) => c.amount || c.in || c.out || c.price;
  /* want: 'cash' or 'activity', when the owner said what the file is for. A bank or card file has a description and money, and nothing about securities */
  function kindOf(header, want) {
    const a = guess(header, 'activity'), p = guess(header, 'positions'), c = guess(header, 'cash'); if (c.date && (c.amount || c.in || c.out) && (c.name || c.memo) && !a.symbol && !a.isin && !a.quantity && !a.price && !p.symbol && !(want === 'activity' && a.type)) return ['cash', c]; if (a.date && a.type && money(a)) return ['activity', a];
    if (p.symbol && p.quantity && (p.value || p.cost || p.average || (p.price && !p.date)) && !a.type) return ['positions', p]; if (a.date && a.symbol && a.quantity && money(a)) return ['activity', a]; return ['', {}];
  }

  /* ---------- the words of the file → the types of the Activity tab. What isn't certain is '' and the owner is asked ---------- */
  const wordOf = (v) => String(v).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const typeOf = (w, types) => { const k = wordOf(w); if (types && types[k]) return types[k]; for (const [t, re] of WORDS) if (re.test(k)) return t; return ''; };

  /* what a cancelled movement was: 'Cancel Buy' → buy. '' when the words don't say */
  const baseOf = (w, types) => { const t = typeOf(wordOf(w).replace(new RegExp(CANCEL.source, 'g'), ' '), types); return t === 'cancel' || t === 'none' ? '' : t; };

  /* ---------- formats a person or an agent added ---------- */
  const ADDED = []; function add(f) { if (!f || !f.id || !f.columns || typeof f.match !== 'function') throw new Error('a format needs id, match and columns: docs/agent/import.md'); const i = ADDED.findIndex((x) => x.id === f.id); if (i >= 0) ADDED[i] = f; else ADDED.push(f); }
  const byId = (id) => ADDED.find((f) => f.id === id), linesOf = (file, map) => { const f = map.format && byId(map.format); return f && f.rows ? f.rows(file.lines) : file.lines; };

  /* evidence in the file itself comes first; what was remembered fills only what the file can't show */
  function detect(file, o) {
    const saved = (o && o.saved) || [], own = ADDED.find((f) => { try { return f.match(file.lines); } catch (e) { return false; } }), m = { kind: '', format: own ? own.id : '', name: own ? own.name : '', head: -1, header: [], columns: {}, order: '', decimal: '', types: {}, amountIs: '', account: '', accounts: {}, fresh: {}, date: '' };
    const lines = linesOf(file, m), good = lines.map((l, i) => [l, i]).filter(([l]) => !l.broken && !l.other), use = (i, columns, kind) => { m.head = i; m.header = names(lines[i].cells); m.columns = columns; m.kind = kind; };
    if (own) { const want = Object.values(own.columns).flat(), hit = good.find(([l]) => { const n = names(l.cells); return want.every((c) => n.includes(c)); }); if (hit) use(hit[1], own.columns, own.kind || 'activity'); Object.assign(m, { types: { ...(own.types || {}) }, amountIs: own.amountIs || '' }); }
    /* two accounts at one broker have the same columns: then the format is known and the account is asked, unless the owner started from one of them (prefer) */
    const known = (head) => { const l = saved.filter((s) => s.header && s.header.join('\n') === head.join('\n')), hit = l.find((s) => s === (o && o.prefer)) || l[0]; return hit && (hit === (o && o.prefer) || new Set(l.map((s) => s.account)).size < 2 ? hit : { ...hit, account: '' }); };
    const seen = !own && good.slice(0, 80).map(([l, i]) => [i, known(names(l.cells))]).find((x) => x[1]); if (own && m.head >= 0) { const s = known(m.header); if (s) Object.assign(m, { account: s.account || '', accounts: { ...s.accounts } }); }
    if (seen) { const s = seen[1]; use(seen[0], s.columns, s.kind); Object.assign(m, { name: s.name, types: { ...s.types }, amountIs: s.amountIs || '', account: s.account || '', accounts: { ...s.accounts } }); }
    else if (!m.kind) { let top = 0; for (const [l, i] of good.slice(0, 80)) { const [k, c] = kindOf(names(l.cells), o && o.want), n = Object.keys(c).length; if (k && n > top) { top = n; use(i, c, k); } } }
    if (!m.kind) { const first = good.find(([l]) => l.cells.length === file.width); if (first && file.width > 1) { const text = !first[0].cells.some((c) => /\d/.test(c)); if (text) { m.head = first[1]; m.header = names(first[0].cells); } else m.header = first[0].cells.map((c, i) => String(i + 1)); } return m; }
    look(lines, m); const back = seen ? seen[1] : own; if (back) { m.order ||= m.mixed ? '' : back.order || ''; m.decimal ||= back.decimal || ''; } delete m.mixed; return m;
  }
  const at = (m, f) => (m.columns[f] || []).map((n) => m.header.indexOf(n)).filter((i) => i >= 0), cellsOf = (lines, m, fs) => { const l = fs.flatMap((f) => at(m, f)); return lines.slice(m.head + 1).filter((x) => !x.broken && !x.other).flatMap((x) => l.map((i) => x.cells[i] || '')).filter(Boolean); };
  const NUM = ['quantity', 'price', 'amount', 'in', 'out', 'fee', 'tax', 'value', 'cost', 'average', 'balance'], day = (v) => String(v).replace(/,?\s+\d{1,2}:\d\d.*$/, '');
  /* the order of the date and the decimal mark, when the column itself settles them */
  function look(lines, m) { const d = cellsOf(lines, m, ['date']).map(day); m.order = R.order(d); m.mixed = !m.order && d.some((v) => /^\d{1,2}[/.\-]\d{1,2}[/.\-]\d/.test(v)) && ['DMY', 'MDY'].every((x) => d.some((v) => R.date(v) && R.date(v, x) !== R.date(v))); if (m.order === 'YMD') m.order = ''; m.decimal = R.decimal(cellsOf(lines, m, NUM)); return m; }
  /* is this a statement at all? 'yes': its columns are known and hold days and amounts. 'maybe': nothing is known, but one column holds days and another amounts, so the owner may name them. '' = something else: a list of people, a timetable */
  function statement(file, m) {
    const rows = linesOf(file, m).filter((l, i) => i > m.head && !l.broken && !l.other && l.cells.filter(Boolean).length > 1), isDay = (v) => ['', 'DMY', 'MDY'].some((o) => R.date(day(v), o || undefined)), isSum = (v) => /\d/.test(v) && !isDay(v) && !/[:@]|\d-\d/.test(v) && (String(v).match(/\p{L}/gu) || []).length < 4 && ['.', ','].some((d) => R.number(v, { decimal: d }) != null);
    if (m.kind) { const has = (fs, ok) => { const l = cellsOf(linesOf(file, m), m, fs); return !l.length || l.some(ok); }; return !rows.length || ((m.kind === 'positions' || has(['date'], isDay)) && has(m.kind === 'positions' ? ['quantity'] : ['amount', 'in', 'out', 'price', 'quantity'], isSum)) ? 'yes' : ''; }
    const most = (i, ok) => { const l = rows.map((r) => r.cells[i]).filter(Boolean); return l.length > 0 && l.length >= rows.length / 3 && l.filter(ok).length >= l.length * 0.6; }, cols = [...Array(file.width).keys()]; return rows.length && cols.some((i) => most(i, isDay)) && cols.some((i) => most(i, isSum)) ? 'maybe' : '';
  }
  const HASH = (s) => '#' + F.hash(String(s)), coded = (t) => Object.fromEntries(Object.entries(t || {}).map(([k, v]) => [k[0] === '#' ? k : HASH(k), v]));          // a bank's descriptions can hold names of people
  /* what is worth keeping for the next file. Account numbers of the file are kept only as a code */
  const remember = (m, name) => ({ name, kind: m.kind, header: m.header, columns: m.columns, order: m.order, decimal: m.decimal, types: m.kind === 'cash' ? coded(m.types) : { ...m.types }, amountIs: m.amountIs, account: m.account === '+' ? '' : m.account, accounts: Object.fromEntries(Object.entries(m.accounts || {}).filter(([, v]) => v !== '+').map(([k, v]) => [k[0] === '#' ? k : HASH(k), v])) });
  const API = { FIELDS, MANY, NUM, add, list: () => ADDED.slice(), detect, statement, guess, look, linesOf, at, cellsOf, day, typeOf, baseOf, wordOf, remember, code: HASH };
  if (node) module.exports = API; else root.ArnakImportFormats = API;
})(typeof window !== 'undefined' ? window : globalThis);

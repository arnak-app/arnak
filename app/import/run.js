/* Arnak · import, step 4: the Sheet's side. The only file of the import that reads or writes.
   · Rows are only added, never changed or deleted. Undo writes 'cancelled' in Status, and the book stops counting them.
   · First one line in Imports (what is about to be written), then the rows, a few hundred at a time. So a stop in the middle can always be seen and finished: what is written is counted in the Sheet itself.
   · Before writing, the Sheet is read again: another device may have added something. Afterwards it is read once more, and every row must be there with its own values. */
(function () {
  'use strict';
  const F = window.ArnakImportFile, D = window.ArnakImportFormats, P = window.ArnakImportPlan, C = window.ArnakImportCash, B = window.ArnakRecords, A = window.ArnakData, ST = window.ArnakState, SIZE = 500;
  const S = { step: 'home', name: '', file: null, map: null, decide: {}, plan: null, tabs: null, id: '', done: 0, total: 0, error: null, moved: false, keep: true, saved: null, last: '', sheets: [], purpose: '', prefer: null }, subs = [], tell = () => subs.forEach((f) => f());
  const read = () => ({ decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }), low = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const problem = (id, x) => Object.assign(new Error(id), { problem: { id, ...x } }), letter = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
  const formats = () => ST.get('importFormats', []);

  /* a tab the Sheet doesn't have is null */
  const tab = async (t) => { try { return await A.read(t + '!A:Z'); } catch (e) { if (e.code === 'no_tab') return null; throw e; } };
  const CASHTABS = ['Debts', 'Transactions', 'Bank', 'Income'];          // for a bank or card file: what the owner has recorded of it already
  const tabs = async () => { const names = [...Object.keys(P.TABS), 'Investments', ...(S.map && S.map.kind === 'cash' ? CASHTABS : [])], l = await Promise.all(names.map(tab)); const t = Object.fromEntries(names.map((n, i) => [n, l[i]])); if (t.Accounts) t.Accounts = B.awake(t.Accounts, t.Activity, t.Positions); return t; };
  /* the accounts the owner already has in the Investments tab. ledger: one more, that the Ledger follows */
  const existing = (t) => { const l = window.ArnakAccounts.describe(window.mnInvestments(t.Investments || []), window.ARNAK_ME), out = []; for (const r of l) if (r.kind !== 'main' && !out.some((e) => B.key(e.name) === B.key(r.account))) out.push({ name: String(r.account).trim(), group: { bank: 'bank', pension: 'retirement' }[r.kind] || 'investments' }); return { existing: out, ledger: l.some((r) => r.kind === 'main') }; };
  const orders = (map) => { map.name = map.name || ''; return map; };

  /* ---------- the file ---------- */
  async function open(got, name) {
    Object.assign(S, { error: null, held: null, moved: false, decide: {}, plan: null, file: null, map: null, name: name || '', id: 'imp-' + window.$today().replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 7) });
    if (got.error) { S.error = { id: got.error }; S.step = 'home'; tell(); return; } S.step = 'reading'; tell();
    S.file = F.parse(got.text); if (S.file.width < 2) { S.error = { id: 'table' }; S.step = 'home'; S.file = null; tell(); return; } S.map = orders(D.detect(S.file, { saved: formats(), prefer: S.prefer, want: { bank: 'cash', investments: 'activity', retirement: 'activity' }[S.purpose] }));
    /* a file that is something else stops here, before the Sheet is even read. Only one that could be a statement offers to name its columns */
    if (S.purpose !== 'custom') { const is = D.statement(S.file, S.map); if (is !== 'yes') { Object.assign(S, { error: { id: 'unknown' }, step: 'home', file: null, map: null, held: is ? [got, name] : null }); tell(); return; } }
    try { S.tabs = await tabs(); } catch (e) { S.error = { id: 'read' }; S.step = 'home'; S.file = S.map = null; tell(); return; }
    const cash = S.map.kind === 'cash'; const own = B.accounts(S.tabs.Accounts || [], read()).rows.filter((a) => a.open && a.detail === (S.map.kind === 'positions' ? 'positions' : 'movements') && (a.group === 'bank') === cash); if (!own.some((a) => a.id === S.map.account)) { const g = own.filter((a) => a.group === S.purpose), e = existing(S.tabs), wait = P.waiting(B.accounts(S.tabs.Accounts || [], read()).rows, e.existing), more = cash ? own.length || wait.some((x) => x.group === 'bank') : e.ledger || wait.length; S.map.account = more ? '' : own.length === 1 ? own[0].id : g.length === 1 ? g[0].id : own.length ? '' : '+'; S.fresh = !more && !own.length; } else S.fresh = false;
    S.map.fresh[''] = { name: '', currency: '', group: cash ? 'bank' : S.purpose === 'retirement' ? 'retirement' : 'investments', method: 'average' }; S.step = 'review'; again();
  }
  const byHand = () => { if (S.held) { S.purpose = 'custom'; return open(...S.held); } };
  /* an Excel file with several tables: the owner says which one. S.sheets: [{ name, rows, text }] */
  const sheet = (i) => { const s = S.sheets[i]; if (S.step === 'sheets' && s) return open({ text: s.text }, S.name + ' · ' + s.name); };
  const bytes = async (file) => { let b; try { b = new Uint8Array(await file.arrayBuffer()); } catch (e) { S.error = { id: 'open' }; tell(); return; } const X = window.ArnakImportExcel;
    if (X.is(b)) { Object.assign(S, { error: null, step: 'reading' }); tell(); const got = await X.read(b); if (got.sheets && got.sheets.length > 1) { Object.assign(S, { step: 'sheets', sheets: got.sheets, name: file.name, file: null, map: null, plan: null }); tell(); return; } await open(got.error ? got : got.sheets[0], file.name); return; }
    await open(F.decode(b, { hebrew: window.ArnakText.country === 'IL' }), file.name); };
  const paste = (text) => open(F.check(text), '');
  /* a card's bill in the owner's own words, or in Hebrew ones: the rule of the Bank tab */
  const bill = (w) => { const own = window.ARNAK_ME.cardBills; return (own ? new RegExp(own.source, own.flags.replace(/[gy]/g, '')).test(w) : false) || (/[א-ת]/.test(w) && window.ArnakAccounts.cardBill(w, window.ARNAK_ME)); };
  const make = (t) => P.make({ file: S.file, map: S.map, tabs: t, read: read(), today: window.$today(), id: S.id, decide: S.decide, base: window.ArnakText.currency, bill, ...existing(t) });
  /* what the file itself shows about a new account is filled in, so that nobody has to type it: bank or card, a name, the currency. What the owner wrote stays. What the file doesn't settle stays empty and is asked; the review shows all of it before anything is added */
  function fill() {
    const m = S.map, t = S.tabs; if (!m || !t || !m.kind) return; const M = window.ArnakMoney, cash = m.kind === 'cash', lines = D.linesOf(S.file, m).slice(m.head + 1).filter((l) => !l.broken && !l.other), at = (f) => D.at(m, f), labels = [...new Set(lines.map((l) => at('account').map((i) => l.cells[i]).find(Boolean)).filter(Boolean))], several = labels.length > 1;
    const accs = B.accounts(t.Accounts || [], read()).rows.filter((a) => a.open), names = new Set([...accs.map((a) => a.name), ...existing(t).existing.map((e) => e.name)].map(B.key));
    if (several && S.fresh) for (const k of labels) if (!m.accounts[k] && !m.accounts[D.code(k)]) m.accounts[k] = '+';          // S.fresh: the Sheet has no account of this kind to choose from
    for (const k of several ? labels : ['']) {
      const to = several ? m.accounts[k] || m.accounts[D.code(k)] || '' : m.account; if (to !== '+' && !to.startsWith('tab:')) continue; const f = (m.fresh[k] ??= { name: '', currency: '', group: cash ? 'bank' : S.purpose === 'retirement' ? 'retirement' : 'investments', method: 'average' }); if (f.filled === m.kind) continue; const mine = several ? lines.filter((l) => at('account').some((i) => l.cells[i] === k)) : lines; f.filled = m.kind;
      if (cash && !f.type) f.type = C.which(m, mine, S.name.replace(/ · [^·]*$/, '') + ' ' + k);
      const said = [...new Set([...D.cellsOf([...Array(m.head + 1).fill({ cells: [], other: true }), ...mine], m, ['currency', 'amount', 'in', 'out', 'balance', 'value', 'cost']), ...['amount', 'in', 'out', 'balance', 'value'].flatMap((x) => m.columns[x] || [])].flatMap((c) => M.written(c)).map((c) => M.code(c)))]; if (said.length === 1 && M.isCode(said[0])) f.currency = said[0]; else { f.currency ||= window.ArnakText.currency; f.assumed = !said.length; }
      if (!f.name || f.name === k) f.name = '';
    }
    /* the name last: it waits for bank or card. Two accounts never get the same one */
    for (const k of several ? labels : ['']) { const f = m.fresh[k]; if (!f || f.name || (several ? m.accounts[k] : m.account) !== '+' || (cash && !f.type)) continue; const no = (/(\d{4})\D*$/.exec(k) || [])[1] || '', word = $t(cash ? (f.type === 'card' ? 'import.creditCard' : 'import.bankAccount') : f.group === 'retirement' ? 'import.retireAccount' : 'import.investAccount'), base = /\p{L}{3}/u.test(k) ? k : !cash && m.name ? m.name : word + (no ? ' ' + no : ''); let n = base, i = 2; while (names.has(B.key(n))) n = base + ' ' + i++; names.add(B.key(n)); f.name = n; }
  }
  const again = () => { fill(); S.plan = make(S.tabs); tell(); };
  /* the columns changed: what the file shows is worked out again */
  const remap = () => { S.map.order = S.map.decimal = S.map.amountIs = ''; D.look(D.linesOf(S.file, S.map), S.map); delete S.map.mixed; if (S.map.kind === 'cash' && !S.tabs.Transactions && !('Transactions' in S.tabs)) { S.step = 'reading'; tell(); tabs().then((t) => { S.tabs = t; S.step = 'review'; again(); }, () => { S.error = { id: 'read' }; S.step = 'home'; tell(); }); } else again(); };

  /* ---------- adding rows ---------- */
  const where = (head, name) => B.column(head, name), kindTab = (k) => (k === 'positions' ? 'Positions' : 'Activity');
  /* a tab ready for new rows: the headings are there, and no empty row that would make Google put them in the middle */
  async function ready(t, rows, must) {
    if (!rows || !rows.length || !rows[0].some((c) => low(c))) throw problem('tab', { tab: t }); if (!low(rows[0][0])) throw problem('heading', { tab: t }); let end = rows.length; while (end > 1 && !rows[end - 1].some((c) => low(c))) end--; const gap = rows.slice(1, end).findIndex((r) => !r.some((c) => low(c))); if (gap >= 0) throw problem('gap', { tab: t, row: gap + 2 }); if (end < rows.length) throw problem('gap', { tab: t, row: end + 1 });
    const gone = must.filter((n) => where(rows[0], n) < 0); if (gone.length) { const at = rows.reduce((m, r) => Math.max(m, r.length), 0); if (at + gone.length > 26) throw problem('heading', { tab: t }); await A.write(`${t}!${letter(at)}1:${letter(at + gone.length - 1)}1`, [gone]); rows[0] = [...rows[0], ...Array(at - rows[0].length).fill(''), ...gone]; }
    return rows[0];
  }
  const fit = (head, t, r) => { const out = Array(head.length).fill(''); P.heads(t, S.map.kind).forEach((n, i) => { const k = where(head, n); if (k >= 0) out[k] = r[i] ?? ''; }); return out; };
  /* list of [key, row]. here(): the keys the Sheet has now. An answer that was lost doesn't mean the rows were: they are looked for before anything is sent again */
  async function add(t, head, list, here, step) {
    for (let i = 0; i < list.length; i += SIZE) {
      let part = list.slice(i, i + SIZE); for (let tries = 0; part.length; tries++) { try { await A.append(t + '!A:' + letter(head.length - 1), part.map(([, r]) => fit(head, t, r))); break; } catch (e) { if (tries >= 2 || e.lost || e.message === 'unavailable') throw e; await wait(window.ArnakImport.pause * (tries + 1)); const k = await here(); part = part.filter(([q]) => !k.has(q)); } }
      if (step) step(Math.min(i + SIZE, list.length));
    }
  }
  /* A Date column in number or text format shows 46379 instead of the day. The rows did arrive, so they must not be sent again: the owner formats the column, and Continue goes on */
  const daysShown = (t, rows, id) => { const [row0, ...l] = rows || [[]], d = where(row0, 'Date'), m = where(row0, 'Import'), n = l.map((r, i) => (m >= 0 && low(r[m]) === low(id) && /^\d{5}(\.\d+)?$/.test(low(r[d])) ? i + 2 : 0)).filter(Boolean); if (n.length) throw problem('dates', { tab: t, n: n.length, rows: n }); };
  const column = (rows, head, n) => { const i = where(head, n); return new Set(rows.slice(1).map((r) => low(r[i]))); };
  const keyOf = (k, r) => low(k === 'positions' ? [r.account, r.date, r.symbol, r.currency, r.part || 1].join('|') : r.account + '|' + r.print);
  const written = (k, rows, id) => { const accs = B.accounts(S.tabs.Accounts || [], read()).rows, o = { ...read(), all: true }, got = k === 'positions' ? B.positions(rows, accs, o) : B.activity(rows, accs, o); const n = {}, mine = got.rows.filter((r) => r.import === id); if (k === 'positions') for (const r of mine) { const q = [r.account, r.date, r.symbol, r.currency].join('|'); r.part = n[q] = (n[q] || 0) + 1; } return new Map(mine.map((r) => [keyOf(k, r), r])); };
  const cents = (a, b) => (a == null || a === 0 ? 0 : a) === (b == null || b === 0 ? 0 : b) || Math.abs((a || 0) - (b || 0)) < 0.006, equal = (k, a, b) => a.date === b.date && a.symbol === b.symbol && a.currency === b.currency && Math.abs((a.quantity || 0) - (b.quantity || 0)) < 1e-4 && (k === 'positions' ? cents(a.value, b.value) && cents(a.cost, b.cost) : a.type === b.type && cents(a.amount, b.amount) && cents(a.fee, b.fee) && (a.balance ?? null) === null === ((b.balance ?? null) === null) && cents(a.balance, b.balance));

  async function commit() {
    if (S.step === 'writing' || !S.plan || S.plan.ask.length || !S.plan.add.length) return; const was = S.plan; Object.assign(S, { step: 'writing', error: null, done: 0, total: was.add.length }); tell();
    try {
      const t = await tabs(), old = history(t).find((h) => h.state === 'part' && h.signature === S.file.signature && h.account === was.accounts.map((a) => a.id).join(', ')); if (old) S.id = old.id;          // the same file stopped halfway: finish that import instead of beginning another
      S.tabs = t; const p = make(t), k = p.kind, T = kindTab(k); daysShown(T, t[T], S.id); const sig = (q) => [q.add.map((r) => r.line), q.ask.map((a) => a.id), (q.write.Accounts || []).map((r) => r[1])].map((l) => l.join()).join('|'); S.plan = p; if (sig(p) !== sig(was)) { S.step = 'review'; S.moved = true; tell(); return; }
      const heads = {}; for (const n of ['Imports', 'Accounts', T]) heads[n] = await ready(n, t[n], P.heads(n, k).filter((c) => !/^(Tax|Link|Institution|Value|As of)$/.test(c) || (n === 'Activity' && c === 'Tax'))); const seen = async (n, c) => column((await tab(n)) || [[]], heads[n], c), have = old ? old.live + old.cancelled : 0, lines = [['bad', p.bad], ['differs', p.differs], ['skipped', p.skipped]].filter(([, l]) => l.length).map(([w, l]) => w + ' ' + l.map((r) => r.line).join(' ')).join(' · ');
      if (old) { if (old.rows !== have + p.add.length) await A.write('Imports!' + letter(where(heads.Imports, 'Rows')) + old.row, [[have + p.add.length]]); }
      else await add('Imports', heads.Imports, [[low(S.id), ["'" + S.id, window.$today(), "'" + (S.name || '—'), k, "'" + p.accounts.map((a) => a.id).join(', '), p.add.length, p.from, p.to, p.bad.length + p.differs.length, "'" + lines.slice(0, 4000), "'" + S.file.signature]]], () => seen('Imports', 'Import'));
      const clean = (r) => low(String(r[0]).replace(/^'/, '')); if (p.write.Accounts.length) await add('Accounts', heads.Accounts, p.write.Accounts.map((r) => [clean(r), r]), () => seen('Accounts', 'Account ID'));
      for (const a of p.accounts) if (a.fresh) { if (p.labels.length) { for (const k of p.labels) if (p.target(k) === a.id) S.map.accounts[k] = a.id; } else S.map.account = a.id; }      // from here on it is an account like any other, also when the rest stops
      if (p.write.Securities.length && t.Securities && t.Securities.length) { const h = await ready('Securities', t.Securities, ['Symbol', 'Name', 'Currency', ...['Ticker', 'Exchange', 'ISIN'].filter((c) => (c !== 'Ticker' || t.Securities[0].some((x) => low(x) === 'symbol')) && p.write.Securities.some((r) => r[P.TABS.Securities.indexOf(c)]))]); await add('Securities', h, p.write.Securities.map((r) => [clean(r), r]), async () => column((await tab('Securities')) || [[]], h, 'Symbol')); }
      S.tabs.Accounts = await tab('Accounts'); const now = async () => new Set(written(k, await tab(T), S.id).keys()); await add(T, heads[T], p.add.map((r, i) => [keyOf(k, r), p.write[T][i]]), now, (n) => { S.done = n; tell(); });
      const rows = await tab(T); daysShown(T, rows, S.id); const got = written(k, rows, S.id), lost = p.add.filter((r) => !got.has(keyOf(k, r))), wrong = p.add.filter((r) => got.has(keyOf(k, r)) && !equal(k, r, got.get(keyOf(k, r)))); if (lost.length) throw problem('lost', { n: lost.length }); if (wrong.length) throw problem('changed', { tab: T, n: wrong.length, rows: wrong.map((r) => got.get(keyOf(k, r)).row) });
      if (S.keep) remember(p); S.last = S.id; S.step = 'done';
    } catch (e) { console.warn('[arnak] import', e); S.step = 'stopped'; S.error = e.problem || { id: e.code === 'permission' || e.code === 'expired' || e.code === 'not_connected' ? 'permission' : 'write' }; if (!e.problem) try { S.tabs = await tabs(); const h = history(S.tabs).find((x) => x.id === S.id); S.done = h ? h.live : 0; S.total = h ? h.rows : S.total; } catch (x) { S.done = null; } }
    refresh(); tell();
  }
  const refresh = () => ['b_accounts', 'b_activity', 'b_positions', 'b_securities', 'b_imports', 'investments'].forEach((x) => A.refresh(x));
  /* after a stop: what is written stays and is recognized, the rest follows under the same number */
  const resume = async () => { if (S.step !== 'stopped') return; S.step = 'reading'; S.error = null; tell(); try { S.tabs = await tabs(); } catch (e) { S.step = 'stopped'; S.error = { id: 'read' }; tell(); return; } S.plan = make(S.tabs); S.step = 'review'; if (!S.plan.add.length) { S.step = history(S.tabs).some((h) => h.id === S.id && h.state === 'done') ? 'done' : 'review'; S.last = S.id; refresh(); tell(); return; } await commit(); };
  function remember(p) { const m = S.map, name = m.name || (p.accounts[0] && (p.accounts[0].institution || p.accounts[0].name)) || S.name, f = D.remember(m, name); if (m.account === '+' && p.accounts.length === 1) f.account = p.accounts[0].id; f.added = m.format || ''; f.used = window.$today(); ST.set('importFormats', [f, ...formats().filter((x) => x.header.join('\n') !== f.header.join('\n') || (x.account || '') !== (f.account || ''))].slice(0, 30)); S.saved = name; }
  /* what this import does to the net worth. Worked out once for each plan */
  let seen = null; const impact = () => { const p = S.plan; if (!p || p.ask.length || !p.add.length) return null; if (!seen || seen[0] !== p || !seen[1]) { let v = null; try { v = window.mnBookImpact(p, S.tabs); } catch (e) { console.warn('[arnak] impact', e); } seen = [p, v]; } return seen[1]; };
  const forget = (i) => ST.set('importFormats', formats().filter((x, k) => k !== i));

  /* ---------- earlier imports, worked out from the rows themselves ---------- */
  const history = (t) => P.history(t, read());
  async function undo(id) {
    const t = await tabs(), h = history(t).find((x) => x.id === id); if (!h) throw problem('gone', {}); const T = kindTab(h.kind), rows = t[T] || [[]], imp = where(rows[0], 'Import'), st = where(rows[0], 'Status'); if (imp < 0 || st < 0) throw problem('heading', { tab: T });
    const hit = rows.map((r, i) => (i && String(r[imp] || '').trim() === id && !/^cancell?ed$/.test(low(r[st])) ? i + 1 : 0)).filter(Boolean); for (let i = 0; i < hit.length;) { let j = i; while (j + 1 < hit.length && hit[j + 1] === hit[j] + 1) j++; await A.write(T + '!' + letter(st) + hit[i] + ':' + letter(st) + hit[j], hit.slice(i, j + 1).map(() => ['cancelled'])); i = j + 1; }
    /* an account that this import opened, or that had its rows and was opened by one undone earlier, and that holds nothing else, is closed: Undone, so that it opens by itself when the corrected statement comes (core/records.js). One of an import that never arrived is left alone */
    const a = t.Accounts || [[]], note = where(a[0], 'Note'), aid = where(a[0], 'Account ID'), as = where(a[0], 'Status'), own = where(a[0], 'Value'), now = await tab(T), past = history({ ...t, [T]: now }); if (past.find((x) => x.id === id).live) throw problem('undo', {});
    if (note >= 0 && as >= 0) { const other = { ...t, [T]: now }, live = new Set(['Activity', 'Positions'].flatMap((n) => { const r = other[n] || [[]], ac = where(r[0], 'Account'), s = where(r[0], 'Status'); return r.slice(1).filter((x) => !/^cancell?ed$/.test(low(x[s]))).map((x) => low(x[ac])); })); const gone = new Set(past.filter((x) => x.state === 'undone').map((x) => x.id)), col = where(rows[0], 'Account'), had = new Set(rows.slice(1).filter((r) => String(r[imp] || '').trim() === id).map((r) => low(r[col]))), mine = (r) => { const n = String(r[note] || '').trim(); return n === id || (gone.has(n) && had.has(low(r[aid]))); }; const lent = new Set(a.slice(1).filter((r) => low(r[as]) === 'closed').map((r) => (/^same as (.+)$/i.exec(String(r[note] ?? '').trim()) || [])[1]).filter(Boolean).map(low));          // its balance was typed for another row, which counts again
      for (let i = 1; i < a.length; i++) if (mine(a[i]) && !/^(closed|undone)$/.test(low(a[i][as])) && (!String(own < 0 ? '' : a[i][own] ?? '').trim() || lent.has(low(a[i][aid]))) && !live.has(low(a[i][aid]))) await A.write('Accounts!' + letter(as) + (i + 1), [['Undone']]); }
    if (S.last === id) S.last = ''; refresh();
  }
  const reset = () => { if (S.step === 'writing') return; Object.assign(S, { step: 'home', file: null, sheets: [], map: null, plan: null, error: null, saved: null, moved: false, prefer: null, detail: false }); tell(); };
  addEventListener('beforeunload', (e) => { if (S.step === 'writing') e.preventDefault(); });
  window.ArnakImport = { S, impact, existing: () => existing(S.tabs || {}), pause: 1500, add: D.add, open: bytes, sheet, byHand, paste, again, remap, commit, resume, undo, reset, forget, formats, history, onChange: (f) => subs.push(f), can: () => !!window.ARNAK_ME.book && A.can('append') };
})();

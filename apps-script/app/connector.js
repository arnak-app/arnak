/* Arnak on the owner's own Google Sheet: the contract of docs/platform.md over google.script.run. Takes the place of app/platform/claude/connector.js when tools/lib/google.mjs packs the app.
   Figures are never kept on the device: each opening reads them, the Summary's first. Until they are here the page may show those of the last opening, which came with it from the script, and says from when they are. */
(function () {
  'use strict';
  const BOOT = window.__BOOT, call = window.__CALL, PRE = window.__PRE, LAST = window.__LAST, G1 = BOOT.groups[0], FIRST = new Set(BOOT.groups[0].map((r) => r.split('!')[0])), live = new Set(), copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const fail = (e) => { const m = (e && e.message) || String(e), code = /no such tab/.test(m) ? 'no_tab' : /private|authoriz|permission/i.test(m) ? 'permission' : 'failed'; return Object.assign(new Error(m), { code, lost: code === 'permission' }); };

  /* ---------- reading: everything asked for at one moment goes out together, a tab never in two parts ---------- */
  let queue = null; const tab = (r) => r.split('!')[0];
  const read = (range) => new Promise((ok, no) => {
    if (!queue) { queue = []; setTimeout(async () => { const q = queue; queue = null; const tabs = [...new Set(q.map((x) => tab(x.range)))], sets = [tabs.filter((t) => FIRST.has(t)), tabs.filter((t) => !FIRST.has(t))].filter((x) => x.length);
      await Promise.all(sets.map(async (part, i) => { const mine = q.filter((x) => part.includes(tab(x.range))), names = [...new Set(mine.map((x) => x.range))];
        try { const r = await call('apiRead', names, !i, G1.every((x) => names.includes(x))), at = Date.now(); if (r.prefs) heard(r.prefs); mine.forEach((x) => { const v = r.values[names.indexOf(x.range)]; v.error ? x.no(fail(v.error)) : x.ok({ rows: v.rows, at }); }); } catch (e) { mine.forEach((x) => x.no(fail(e))); } })); }, 0); }
    queue.push({ range, ok, no });
  });
  /* until the Summary's figures are here: its shape in grey, never a zero */
  const wait = document.createElement('div'); wait.id = 'opening'; wait.setAttribute('role', 'status'); wait.setAttribute('aria-label', 'Opening Arnak'); wait.innerHTML = '<i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><i class="d"></i>'; let shown = false;
  const settle = (w) => { if (!w.first) return; w.first = false; if (!shown && ![...live].some((x) => x.first && FIRST.has(tab(x.range)))) { shown = true; requestAnimationFrame(() => requestAnimationFrame(() => wait.remove())); } };
  const fresh = (range) => { const p = PRE[range]; if (!p) return read(range); delete PRE[range]; return p.catch((e) => { throw fail(e); }); };
  const old = new Set(LAST ? G1 : []), stamp = LAST ? LAST.at : 0; delete window.__LAST;
  const pull = (w) => { w.at = Date.now(); const had = LAST && LAST.rows[w.range]; if (had) { delete LAST.rows[w.range]; w.on.data(had, stamp); settle(w); } return fresh(w.range).then((r) => { old.delete(w.range); if (live.has(w)) w.on.data(r.rows, r.at); }, (e) => { if (live.has(w)) w.on.error(e); }).finally(() => settle(w)); };
  const stale = (ms) => { if (!document.hidden) [...live].filter((w) => Date.now() - w.at >= ms).forEach(pull); };
  setInterval(() => stale(600000), 30000); document.addEventListener('visibilitychange', () => stale(120000));
  const send = async (...a) => { try { return await call(...a); } catch (e) { throw fail(e); } };
  /* writing takes away what the script keeps for the next opening: a moment after the last change everything is read again */
  let again = 0; const change = async (...a) => { const r = await send(...a); clearTimeout(again); again = setTimeout(() => [...live].filter((w) => FIRST.has(tab(w.range))).forEach(pull), 4000); return r; };
  /* null in a row: that cell stays as it is. A script older than 2026.12.9 empties it instead, so only the other cells are sent, in blocks, whatever script the Sheet has */
  const num = (t) => [...t].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0), letter = (n) => (n > 26 ? letter(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));
  const blocks = (range, rows) => {
    const m = /^(.*!)([A-Z]+)(\d+)(?::[A-Z]+\d+)?$/.exec(range); if (!m || !rows.some((r) => r.some((x) => x == null))) return [[range, rows]];
    const kept = rows.map((r) => r.map((x) => (x == null ? '-' : 'x')).join('')), c = num(m[2]), out = [];
    for (let i = 0, j; i < rows.length; i = j) { for (j = i + 1; kept[j] === kept[i]; ) j++; for (const k of kept[i].matchAll(/x+/g)) { const a = c + k.index, z = a + k[0].length - 1; out.push([`${m[1]}${letter(a)}${+m[3] + i}:${letter(z)}${+m[3] + j - 1}`, rows.slice(i, j).map((r) => r.slice(k.index, k.index + k[0].length))]); } }
    return out;
  };
  const write = async (range, rows) => { for (const b of blocks(range, rows)) await change('apiWrite', ...b); return true; };
  const sheets = { watch(range, on) { const w = { range, on, at: 0, first: true }; live.add(w); if (!shown && !wait.isConnected && document.body) document.body.append(wait); pull(w); return () => live.delete(w); },
    read, refresh(range) { live.forEach((w) => w.range === range && pull(w)); }, write, append: (range, rows) => change('apiAppend', range, rows) };

  /* ---------- saved choices: the hidden App data tab ---------- */
  let prefs = BOOT.prefs || null; const subs = new Set(), snap = () => ({ exists: prefs != null, data: () => copy(prefs === null ? undefined : prefs), metadata: { fromCache: false, hasPendingWrites: false } });
  const heard = (p) => { if (JSON.stringify(p) === JSON.stringify(prefs)) return; prefs = p; subs.forEach((f) => f(snap())); };
  /* fresh: read again now. Before saving, because another device may have saved since */
  const choices = { get: async () => snap(), fresh: async () => { heard((await call('apiRead', [], true)).prefs); return snap(); }, set: async (v) => { prefs = await call('apiPrefs', copy(v), true); }, onSnapshot: (f) => { subs.add(f); return () => subs.delete(f); }, update: async (v, was) => { if (!prefs) throw Object.assign(new Error('no record'), { code: 'invalid_argument' }); const r = await call('apiPrefs', copy(v), false, was || null); if (r && r.behind) { heard(r.prefs); throw Object.assign(new Error('another device saved first'), { code: 'behind' }); } heard(r); } };

  /* a page here can't reload itself: the owner taps once */
  const restart = () => { const b = document.createElement('a'); b.id = 'reopen'; b.textContent = window.$t('settings.tapToOpenAgain'); b.href = BOOT.url || '#'; b.target = '_top'; b.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:#0B0B0D;color:#fff;font:600 20px sans-serif;text-decoration:none'; document.body.append(b); b.focus(); };

  const none = async () => null;
  window.ArnakPlatform = { name: 'apps-script', has: ['append'], sheets: async () => sheets, choices: async () => choices, record: none, assistant: none, web: none, dictation: none, desktop: none, restart, from: () => (old.size ? stamp : 0),
    ask: { on: !!BOOT.ask, call: (what, o) => send('apiAsk', what, o) },
    versions: { now: BOOT.version, previous: BOOT.previous, install: async (file) => (await send('apiInstall', await file.text())).version, back: async () => (await send('apiBack')).version } };
})();

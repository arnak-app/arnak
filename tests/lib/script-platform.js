/* A second home for the app, for tests: no Claude anywhere. It has the shape of the archived Google Apps Script prototype: the page can only call
   named functions on a server (google.script.run), asks for many ranges at once, and polls instead of being told about changes.
   If every screen is the same on this as on Claude, the contract (docs/platform.md) is enough for a standalone Arnak. */
(function () {
  delete window.claude; window.claude = undefined;
  /* ---------- the "server": made-up tabs, and choices kept in one record ---------- */
  const FIX = window.__FIX, copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v))), plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v); let prefs = FIX.prefs ? copy(FIX.prefs) : null;
  const merge = (a, b) => { const o = plain(a) ? { ...a } : {}; for (const k in b) o[k] = plain(b[k]) ? merge(o[k], b[k]) : b[k]; return o; }, col = (c) => [...c].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1;
  const SERVER = {
    apiRead: (ranges) => ranges.map((range) => { const tab = range.split('!')[0].replace(/^'|'$/g, ''), m = /!([A-Z]+)\d*:([A-Z]+)(\d*)/.exec(range) || []; if ((FIX.failTabs || []).includes(tab)) return { error: 'no such tab' }; return { rows: (FIX.tabs[tab] || []).slice(0, m[3] ? Number(m[3]) : undefined).map((r) => (m[1] ? r.slice(col(m[1]), col(m[2]) + 1) : r.slice())) }; }),
    apiWrite: (range, values) => { window.__WRITES.push({ server: 'script', tool: 'write', input: { range, values } }); return true; },
    apiPrefs: (v, all) => copy((prefs = all ? v : merge(prefs, v))),
  };
  const call = (fn, ...a) => new Promise((ok, no) => setTimeout(() => { try { ok(SERVER[fn](...copy(a))); } catch (e) { no(e); } }, 15));

  /* ---------- the connector: what a real standalone version would have ---------- */
  let queue = null; const live = new Set(), fail = (m) => Object.assign(new Error(m), { code: 'failed', lost: false });
  const read = (range) => new Promise((ok, no) => { if (!queue) { queue = []; setTimeout(async () => { const q = queue; queue = null; try { const r = await call('apiRead', q.map((x) => x.range)); q.forEach((x, i) => (r[i].error ? x.no(fail(r[i].error)) : x.ok({ rows: r[i].rows, at: Date.now() }))); } catch (e) { q.forEach((x) => x.no(fail(e.message))); } }, 0); } queue.push({ range, ok, no }); });
  const pull = (w) => read(w.range).then((r) => live.has(w) && w.on.data(r.rows, r.at), (e) => live.has(w) && w.on.error(e)); setInterval(() => live.forEach(pull), 600000);
  const snap = () => ({ exists: prefs != null, data: () => copy(prefs === null ? undefined : prefs), metadata: { fromCache: false, hasPendingWrites: false } });
  const none = async () => null;
  window.ArnakPlatform = { name: 'script',
    sheets: async () => ({ watch(range, on) { const w = { range, on }; live.add(w); pull(w); return () => live.delete(w); }, read, write: (range, values) => call('apiWrite', range, values), refresh(range) { if (window.__SHEET && window.__SHEET.keep) live.forEach((w) => w.range === range && pull(w)); } }),
    choices: async () => ({ get: async () => snap(), set: (v) => call('apiPrefs', v, true), update: async (v) => { if (!prefs) throw Object.assign(new Error('no record'), { code: 'invalid_argument' }); await call('apiPrefs', v, false); }, onSnapshot: () => () => {} }),
    record: async (name) => (name === 'deposits' ? { get: async () => ({ exists: true, data: () => ({ list: FIX.deposits || [] }) }) } : null),
    assistant: none, web: none, dictation: none, desktop: none, restart: () => { window.__RESTARTED = (window.__RESTARTED || 0) + 1; } };
})();

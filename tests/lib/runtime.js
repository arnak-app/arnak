/* Arnak test runtime: a sealed stand-in for Claude's connectors.
   It serves the synthetic fixture (window.__FIX) to the app and records every write in window.__WRITES.
   It has no network code and no real credentials, so a test can never read or change real data. */
(function () {
  const FIX = window.__FIX;
  window.__WRITES = [];
  const tabOf = (range) => String(range || '').split('!')[0].replace(/^'|'$/g, '');
  const answer = (range) => {
    const tab = tabOf(range);
    if ((FIX.failTabs || []).includes(tab)) { const e = new Error('upstream_error'); e.code = 'upstream_error'; throw e; }
    if (!(tab in FIX.tabs) && FIX.files) { const e = new Error('Unable to parse range: ' + range); e.code = 'tool_error'; throw e; }
    const m = /!([A-Z]+)\d*:([A-Z]+)(\d*)/.exec(range) || [], col = (c) => [...c].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1;
    const values = (FIX.tabs[tab] || []).slice(0, m[3] ? Number(m[3]) : undefined).map((r) => (m[1] ? r.slice(col(m[1]), col(m[2]) + 1) : r.slice()));
    return { payload: { range, values } };
  };
  const store = { 'data/deposits': { list: FIX.deposits || [] } }, PREFS = 'data/users/test-user/prefs'; if (FIX.prefs) store[PREFS] = FIX.prefs;
  const live = [], sheet = window.__SHEET = { fail: false, keep: false };      // keep: writes reach the invented tabs, and a refresh reads them again
  const put = ({ range, values }) => { const m = /!([A-Z]+)(\d+)/.exec(range), t = FIX.tabs[tabOf(range)]; if (m && t) values.forEach((r, i) => r.forEach((v, j) => { if (v === null) return; const c = [...m[1]].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1 + j; if (sheet.spill && sheet.spill(t, c, v)) return; (t[m[2] - 1 + i] = t[m[2] - 1 + i] || [])[c] = sheet.formula && /^=/.test(v) ? sheet.formula(v, t[m[2] - 1 + i]) : shown(v); })); };
  const shown = (v) => (v == null ? '' : String(v).replace(/^'/, ''));                 // a leading ' marks text and isn't part of it
  /* rows below the last one. sheet.append(n): a test's say about the n-th call: 'before' fails with nothing written, 'after' writes and loses the answer */
  let calls = 0; const append = ({ range, values }) => { const t = FIX.tabs[tabOf(range)], what = sheet.append ? sheet.append(++calls) : ''; if (what !== 'before' && sheet.keep && t) values.forEach((r) => t.push(r.map(shown))); if (what) { const e = new Error('timeout'); e.code = 'upstream_error'; throw e; } };
  const mcp = {
    watchTool(server, tool, input, handler) {
      live.push([input, handler]);
      setTimeout(() => { try { handler({ type: 'data', result: answer(input.range) }); } catch (e) { handler({ type: 'error', error: { code: e.code || 'tool_error', message: e.message } }); } }, 20 + (FIX.spread || 0) * live.length);          // spread: the tabs arrive one after another, as they do from Google
      return () => {};
    },
    async callTool(server, tool, input) {
      if (server === 'Parallel Search') return { payload: { results: [{ title: 'Example news', url: 'https://example.com/a', publish_date: '2026-12-20', excerpts: ['one', 'two'] }] } };
      if (tool === 'get_values') return answer(input.range);
      if (sheet.fail) { const e = new Error('unavailable'); e.code = 'unavailable'; throw e; }
      window.__WRITES.push({ server, tool, input }); if (tool === 'append_values') append(input); else if (sheet.keep) put(input);
      return { payload: { ok: true } };
    },
    async invalidate(server, tool, input) { if (sheet.keep) live.filter(([i]) => i.range === input.range).forEach(([i, h]) => setTimeout(() => h({ type: 'data', result: answer(i.range) }), 30)); },
  };
  const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v), copy = (v) => JSON.parse(JSON.stringify(v)), subs = [], ctl = { offline: false, slow: FIX.dbDelay || 0 };
  const merge = (a, b) => { const o = plain(a) ? { ...a } : {}; for (const k in b) o[k] = plain(b[k]) ? merge(o[k], b[k]) : b[k]; return o; };
  const snap = (p) => ({ exists: p in store, data: () => (p in store ? copy(store[p]) : undefined), metadata: { fromCache: false, hasPendingWrites: false } });
  const tell = (p) => subs.filter((s) => s.p === p).forEach((s) => setTimeout(() => s.f(snap(p)), 5)), net = async () => { if (ctl.slow) await new Promise((r) => setTimeout(r, ctl.slow)); if (ctl.offline) { const e = new Error('unavailable'); e.code = 'unavailable'; throw e; } };
  const db = { doc: (p) => ({ get: async () => { await net(); return snap(p); }, set: async (v) => { await net(); store[p] = copy(v); tell(p); },
    update: async (v) => { await net(); if (!(p in store)) { const e = new Error('no document'); e.code = 'invalid_argument'; throw e; } store[p] = merge(store[p], copy(v)); tell(p); }, onSnapshot: (f) => { const s = { p, f }; subs.push(s); if (!ctl.offline) tell(p); return () => subs.splice(subs.indexOf(s), 1); } }) };
  /* for tests: what is stored, and a change made by another device */
  window.__DB = { ctl, prefs: () => store[PREFS], other: (v) => { store[PREFS] = merge(store[PREFS], v); if (!ctl.offline) tell(PREFS); }, online: () => { ctl.offline = false; tell(PREFS); } };
  /* a pretend AI, only when a test asks for it (window.__AI): it answers from a script and can call the app's own tools */
  const sample = async (messages, o) => { const q = messages.at(-1).content, step = window.__AI.answers.shift() || { text: 'ok' }; window.__AI.asked.push({ q, first: messages[0].content, opts: { model: o.model, tier: o.modelTier, tools: (o.tools || []).map((t) => t.name) } }); if (step.error) { const e = new Error(step.error); e.code = step.error; throw e; }
    for (const [name, input] of step.tools || []) { const t = o.tools.find((x) => x.name === name); let r; try { r = await t.execute(input, {}); } catch (e) { r = 'ERROR ' + e.message; } window.__AI.results.push([name, typeof r === 'string' ? r : JSON.stringify(r)]); } o.onText({ text: step.text }); return { text: step.text, truncated: !!step.cut }; };
  sample.limits = async () => ({ tools: true, images: { mediaTypes: ['image/png'], maxCount: 4, maxBytes: 1e6 } });
  window.claude = { use: async (n) => (FIX.useDelay && (await new Promise((r) => setTimeout(r, FIX.useDelay))), n === 'sample' && window.__AI ? sample : n === 'mcp' ? mcp : n === 'db' ? db : n === 'user' ? { id: async () => 'test-user' } : null) };
})();

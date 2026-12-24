/* ---------- the Claude side of Arnak ----------
   The only file of the app that knows Claude. It fills window.ArnakPlatform, the contract in docs/platform.md: another home for Arnak
   (Google Apps Script, a local server) is another file like this one, loaded in its place. Every part is optional except sheets and choices. */
(function () {
  'use strict';
  const SHEETS = 'Google Sheets', NEWS = 'Parallel Search', KEEP = { staleTime: 120000, gcTime: 604800000 };
  const use = async (part) => { const c = window.claude; return c && c.use ? await c.use(part).catch(() => null) : null; };

  /* Claude's error codes → the contract's. lost: what was read before must not stay on the screen */
  const CODES = { server_not_connected: 'not_connected', needs_reauth: 'expired', not_in_manifest: 'permission', approval_required: 'permission', consent_required: 'permission', selection_required: 'choose', blocked_by_policy: 'blocked', response_too_large: 'too_large', not_granted: 'unavailable', capability_disabled: 'unavailable', capability_removed: 'unavailable' };
  const LOST = ['not_connected', 'expired', 'permission', 'choose', 'blocked', 'unavailable'];
  const error = (e) => { const code = CODES[e && e.code] || (/Unable to parse range/i.test((e && e.message) || '') ? 'no_tab' : 'failed'); return Object.assign(new Error((e && e.message) || code), { code, lost: LOST.includes(code) }); };

  /* the answer of the Sheets connector comes in several wrappings → rows of cells */
  function rows(result) {
    let p = result && result.payload;
    if (p && typeof p === 'object' && Array.isArray(p.values)) return p.values;
    if (typeof p === 'string') { try { const j = JSON.parse(p); if (j && j.values) return j.values; } catch (e) {} }
    const t = result && Array.isArray(result.content) && result.content.find((b) => b && b.type === 'text');
    if (t) { try { const j = JSON.parse(t.text); if (j && (j.values || j.range)) return j.values || []; } catch (e) {} }
    if (p && p.error) throw new Error(p.error.message || String(p.error));
    return [];                                                                  // an empty tab
  }

  async function sheets() {
    const mcp = await use('mcp'); if (!mcp) return null;
    const id = window.ARNAK_ME.sheetId, input = (range) => ({ spreadsheetId: id, range });
    const at = (r) => (r && r.cache && r.cache.storedAt) || Date.now();
    return {
      watch(range, on) {
        return mcp.watchTool(SHEETS, 'get_values', input(range), (ev) => { if (ev.type !== 'data') { on.error(error(ev.error)); return; } let v; try { v = rows(ev.result); } catch (e) { on.error(error(e)); return; } on.data(v, at(ev.result)); }, { cache: KEEP, refetchInterval: 600000 });
      },
      async read(range, o) {
        const cache = o && o.keep ? { refresh: true, ...KEEP } : { refresh: true, staleTime: 0 };
        try { const r = await mcp.callTool(SHEETS, 'get_values', input(range), { cache }); return { rows: rows(r), at: at(r) }; } catch (e) { throw error(e); }
      },
      async write(range, values) { try { return await mcp.callTool(SHEETS, 'update_values', { ...input(range), values }); } catch (e) { throw error(e); } },
      async append(range, values) { try { return await mcp.callTool(SHEETS, 'append_values', { ...input(range), values }); } catch (e) { throw error(e); } },
      refresh(range) { mcp.invalidate(SHEETS, 'get_values', input(range)).catch(() => {}); },
    };
  }

  /* saved choices: one document per person in the app's own database */
  async function choices() {
    const [db, user] = await Promise.all([use('db'), use('user')]); if (!db || !user) return null;
    const id = await user.id().catch(() => null); return id ? db.doc('data/users/' + id + '/prefs') : null;
  }
  const record = async (name) => { const db = await use('db'); return db ? db.doc('data/' + name) : null; };

  async function assistant() {
    const s = await use('sample'); if (!s) return null;
    return {
      limits: async () => (typeof s.limits === 'function' ? await s.limits().catch(() => null) : null) || {},
      ask: (messages, o) => s(messages, { cache: false, signal: o.signal, model: 'claude-opus-5-5', modelTier: 'complex', tools: o.tools, images: o.images, onText: o.onText }),      // always the strongest tier; Opus is asked for by name
    };
  }

  /* news and articles, through the Parallel Search connector */
  async function web() {
    const mcp = await use('mcp'); if (!mcp) return null;
    const open = (r) => {
      let p = r && r.payload !== undefined ? r.payload : r;
      if (p && Array.isArray(p.content)) { const t = p.content.find((c) => c && c.type === 'text'); if (t) p = t.text; }
      if (p && p.structuredContent) p = p.structuredContent;
      if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) {} }
      return p;
    };
    return {
      search: async ({ objective, queries, signal }) => open(await mcp.callTool(NEWS, 'web_search', { objective, search_queries: queries }, { signal })),
      read: async ({ url, objective, signal }) => open(await mcp.callTool(NEWS, 'web_fetch', { urls: [url], objective }, { signal })),
    };
  }

  window.ArnakPlatform = { name: 'claude', has: ['append'], sheets, choices, record, assistant, web, dictation: () => use('dictation'), desktop: () => use('desktop'), restart: () => location.reload() };
})();

(async function () {
  const B = window.__BOOT, sent = window.__APP, wait = document.getElementById('wait');
  delete window.__APP;
  /* what the app would write to this device's own storage stays in memory: the choices live in the Sheet. Only the app's own files are kept below, and they hold no personal details */
  const mem = new Map(B.prefs ? [['arnak.state', JSON.stringify(B.prefs)]] : []), store = { getItem: (k) => (mem.has(String(k)) ? mem.get(String(k)) : null), setItem: (k, v) => { mem.set(String(k), String(v)); }, removeItem: (k) => { mem.delete(String(k)); }, clear: () => mem.clear(), key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
  for (const s of ['localStorage', 'sessionStorage']) Object.defineProperty(window, s, { configurable: true, value: store });
  const call = window.__CALL = (fn, ...a) => new Promise((ok, no) => { google.script.run.withSuccessHandler(ok).withFailureHandler((e) => no(new Error((e && e.message) || 'no answer')))[fn](...a); });
  /* two requests at the same time: what the Summary needs, and everything else. The first is the shorter one, so it isn't held up. Its answer is also what the next opening begins with */
  const PRE = window.__PRE = {};
  B.groups.forEach((g, n) => { const p = call('apiRead', g, n > 0, !n).then((r) => ({ r, at: Date.now() })); p.catch(() => {}); g.forEach((x, i) => { PRE[x] = p.then(({ r, at }) => { const v = r.values[i]; if (v.error) throw new Error(v.error); return { rows: v.rows, at }; }); PRE[x].catch(() => {}); }); });
  /* the figures of the last opening came with the page. In memory only; the app shows their time until the new ones are here */
  const gunzip = window.DecompressionStream && (async (t) => JSON.parse(await new Response(new Blob([Uint8Array.from(atob(t), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text()));
  const last = (async () => { const t = B.last; delete B.last; if (!t || !gunzip) return; try { const x = await gunzip(t); if (B.groups[0].every((r) => x.ranges.includes(r))) window.__LAST = { at: x.at, rows: Object.fromEntries(x.ranges.map((r, i) => [r, x.rows[i]])) }; } catch (e) { /* then the new ones are waited for */ } })();
  const open = new Promise((ok) => { try { const q = indexedDB.open('arnak', 1); q.onupgradeneeded = () => q.result.createObjectStore('k'); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch (e) { ok(null); } setTimeout(ok, 1500, null); });
  const idb = async (mode, f) => { const d = await open; if (!d) return null; return new Promise((ok) => { try { const q = f(d.transaction('k', mode).objectStore('k')); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch (e) { ok(null); } }); };
  const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  /* the first opening of a new Sheet: the setup (app/setup/setup.js) comes with the page and starts while the app is still on its way. Every step is kept in the Sheet, so a stop costs nothing.
     The choices go first and the owner's settings last: until those are there, the next opening continues the setup */
  let setup = null, line = Promise.resolve();
  const saved = window.__SETUP = async (a, start) => {
    await line; const W = window.ArnakSetup, told = { step: null, name: null, country: null, currency: null, language: null, hide: null }, patch = B.used ? { setup: { v: 1, name: a.name, country: a.country, currency: a.currency, language: a.language } } : { setup: { v: 1, done: true, track: a.track, ideas: a.ideas, start }, ...W.menus(a.track), privacy: a.hide, 'privacy.phone': a.hide };
    const prefs = await call('apiPrefs', patch, false), text = await call('apiSetup', a);
    /* the answers are now in the owner's settings. Only then does their copy among the choices go: a connection lost before that costs nothing */
    if (B.used) prefs.setup = null; else Object.assign(prefs.setup, told); await call('apiPrefs', { setup: B.used ? null : told }, false).catch(() => {}); B.prefs = prefs; mem.set('arnak.state', JSON.stringify(prefs)); return text;
  };
  const ask = () => new Promise((ok) => {
    const s = document.createElement('script'), f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Heebo:wght@400..700&display=swap'; s.textContent = B.setup; document.head.append(f, s); B.setup = '';
    setup = window.ArnakSetup.open({ mode: B.used ? 'owner' : 'new', was: (B.prefs || {}).setup || {}, save: (p) => { line = line.then(() => call('apiPrefs', { setup: p }, false)).catch(() => {}); }, finish: async (a, start) => { ok(await saved(a, start)); },
      /* a look around before any answer: the app over an invented household (app/setup/sample.js), with settings that aren't kept */
      tour: async (a) => { window.__TOUR = a; ok('window.ARNAK_ME = ' + JSON.stringify({ name: a.name, firstName: a.name.split(/\s+/)[0], photo: '', region: { language: a.language, currency: a.currency, country: a.country, timeZone: a.timeZone }, book: true, bankName: a.language === 'he' ? 'הבנק שלי' : 'My bank', brokerName: a.language === 'he' ? 'הברוקר שלי' : 'My broker', cardOrder: [], cards: {}, alerts: [] }) + ';'); } });
  });
  let asked = 0;
  try {
    const page = (async () => { const c = await idb('readonly', (s) => s.get('code')); if (c && c.sha === B.sha && (await sha(c.html)) === B.sha) return c.html; const html = gunzip ? (await gunzip(sent || (asked = 1, await call('apiCode', B.version))).catch(async () => { asked = 2; return gunzip(await call('apiCode', B.version, false, true)); })).html : await call('apiCode', B.version, true); if ((await sha(html)) !== B.sha) throw new Error('damaged package'); idb('readwrite', (s) => s.put({ sha: B.sha, html }, 'code')); return html; })(); page.catch(() => {});
    const mine = B.settings || await ask(), html = await page; await last;
    const settings = mine + '\n;(function (r) { if (r && !r.decimal) r.decimal = ' + JSON.stringify(B.decimal) + '; })((window.ARNAK_ME || {}).region);';
    const doc = new DOMParser().parseFromString(html, 'text/html'), run = (e) => { const n = document.createElement('script'); for (const a of e.attributes) n.setAttribute(a.name, a.value); n.textContent = e.id === 'my-settings' ? settings : e.textContent; e.replaceWith(n); };
    for (const a of doc.documentElement.attributes) document.documentElement.setAttribute(a.name, a.value);
    const head = [...doc.head.childNodes].map((n) => document.adoptNode(n)); for (const n of head) { document.head.append(n); if (n.tagName === 'SCRIPT') run(n); }
    const body = document.adoptNode(doc.body); document.body.replaceWith(body); for (const e of [...body.querySelectorAll('script')]) if (!e.type || e.type === 'text/javascript') run(e);
    /* the next opening gets the files with the page */
    if (asked) setTimeout(() => call('apiKeep', B.version, asked > 1).catch(() => {}), 6000);
    /* the setup opens into the app when the Summary has its figures */
    if (setup) { setup.hold(); const from = Date.now(), look = setInterval(() => { if (document.getElementById('opening') && Date.now() - from < 9000) return; clearInterval(look); setup.leave(); }, 120); }
  } catch (e) { console.warn('[arnak] opening', e); if (setup) setup.close(); if (wait.isConnected) { wait.className = 'no'; wait.textContent = 'Arnak could not open. Check the connection, then close it and open it again.'; } }
})();

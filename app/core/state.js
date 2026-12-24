/* ---------- ArnakState: personal choices (settings, menu, layouts, dismissed alerts, last visit) ----------
   Kept by the platform (ArnakPlatform.choices), with a local copy as a fallback. One document, many keys, several open devices:
   - only the keys that changed are written, so a device never puts back old values of the others;
   - a key changed here stays marked until the database has it, also across a reload, and until then the remote value doesn't replace it;
   - changes made on another device arrive while the app is open. */
(function () {
  const LS = 'arnak.state', LS2 = 'arnak.state.unsaved', DAY = 864e5, plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || '{}'); return plain(v) ? v : {}; } catch (e) { return {}; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const lost = (a, b) => plain(a) && plain(b) && Object.keys(a).some((k) => !(k in b) || lost(a[k], b[k]));      // does b miss a name that a has, at any depth?
  const own = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('x.')));          // what the owner typed on an added screen (a loan, a goal) is money: only the account keeps it, never the device
  let cache = own(read(LS)), known = {}, ref = null, busy = false, again = false, first = true, settled = false, names = null;                         // names: does the database keep a key with dots ('layout.bank.v1') as one name? Checked at the first save
  const unsaved = read(LS2), subs = [];                                   // key → when it was changed here. Older than a day: another device may have moved on, so it no longer wins
  for (const k in unsaved) if (!(Date.now() - unsaved[k] < DAY) || !(k in cache)) delete unsaved[k];
  const tell = () => subs.forEach((f) => { try { f(); } catch (e) {} });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /* for the settings screens: saved | saving | failed (kept on this device, not in the account) | local (there is no account storage here) */
  const heard = [], status = () => (!Object.keys(unsaved).length ? 'saved' : busy || !settled ? 'saving' : ref ? 'failed' : 'local'), report = () => { const s = status(); heard.forEach((f) => { try { f(s); } catch (e) {} }); };

  /* one write at a time; whatever changes meanwhile goes out in the next one */
  async function flush() {
    if (busy || !ref || first) { again = busy; report(); return; } busy = true; report();
    for (let tries = 0; Object.keys(unsaved).length && (tries < 3 || again);) {
      if (tries >= 3) tries = 0; again = false;                                   // asked again meanwhile (a new change, or the connection is back): start over instead of giving up
      const mark = { ...unsaved }, body = JSON.parse(JSON.stringify(Object.fromEntries(Object.keys(mark).map((k) => [k, cache[k] === undefined ? null : cache[k]]))));
      try {
        /* a merge can add to a stored object but not take names out of it: such an object is emptied first */
        const less = Object.keys(body).filter((k) => lost(known[k], body[k]));
        if (names === false) { const s = await ref.get(); if (s.metadata && s.metadata.fromCache) break; await ref.set({ ...(s.exists ? s.data() : {}), ...body }); }
        else {
        if (less.length) await ref.update(Object.fromEntries(less.map((k) => [k, null])));
        await ref.update(body);
        const dot = names === null && Object.keys(body).find((k) => k.includes('.') && body[k] !== null);
        if (dot) { const s = await ref.get(); if (!(s.metadata && s.metadata.fromCache)) { names = dot in (s.data() || {}); if (!names) continue; } }
        }
        known = { ...known, ...body }; tries = 0;
        for (const k in mark) if (unsaved[k] === mark[k]) delete unsaved[k]; keep(LS2, unsaved);
      } catch (e) {
        tries++;
        if (e && e.code === 'invalid_argument') { const s = await ref.get().catch(() => null); if (s && !s.exists && !(s.metadata && s.metadata.fromCache)) { await ref.set(JSON.parse(JSON.stringify(cache))).catch(() => {}); continue; } break; }      // the very first save
        if (e && ['revoked', 'not_granted', 'capability_disabled', 'quota_exceeded'].includes(e.code)) break;
        await wait(400 + Math.random() * 800);
      }
    }
    busy = false; report();
  }
  let stamp = 0;
  const set = (k, v) => { cache = { ...cache, [k]: v }; unsaved[k] = stamp = Math.max(Date.now(), stamp + 1); keep(LS, own(cache)); keep(LS2, unsaved); flush(); };

  /* what the database holds → the page. The first time, what was dismissed or greeted on either side adds up, so an X never comes back */
  function arrive(snap) {
    if (!snap || (snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites))) return false;
    const remote = snap.exists ? snap.data() || {} : {}, next = { ...cache }, was = JSON.stringify(cache); known = JSON.parse(JSON.stringify(remote));
    for (const k in remote) if (!(k in unsaved)) next[k] = known[k];
    if (first) {
      const add = (k, v, had) => { if (JSON.stringify(v) !== JSON.stringify(had)) { next[k] = v; unsaved[k] = stamp = Math.max(Date.now(), stamp + 1); } };
      add('dismissed', [...new Set([].concat(remote.dismissed || [], cache.dismissed || []))], remote.dismissed || []); add('greetSeen', { ...(cache.greetSeen || {}), ...(remote.greetSeen || {}) }, remote.greetSeen || {});
      if ((cache.greetLast || '') > (remote.greetLast || '')) add('greetLast', cache.greetLast, remote.greetLast);
      for (const k in cache) if (!(k in remote) && cache[k] != null) add(k, cache[k]);
    }
    first = false; cache = next; keep(LS, own(cache)); keep(LS2, unsaved); if (JSON.stringify(cache) !== was) tell(); flush(); return true;
  }

  /* asked by the owner after a failed save */
  const retry = async () => { if (ref && first) { settled = false; report(); arrive(await Promise.race([ref.get(), wait(8000).then(() => null)]).catch(() => null)); settled = true; } await flush(); };

  const S = { status, onStatus: (f) => { heard.push(f); }, retry, get: (k, d) => (cache[k] != null ? cache[k] : d), set, onChange: (f) => { subs.push(f); }, saved: () => !Object.keys(unsaved).length, waiting: () => Object.keys(unsaved) };
  S.ready = (async () => {
    ref = await window.ArnakPlatform.choices().catch(() => null); if (!ref) return;
    arrive(await Promise.race([ref.get(), wait(8000).then(() => null)]).catch(() => null));
    if (ref.onSnapshot) ref.onSnapshot(arrive, () => {});
  })().finally(() => { settled = true; report(); });
  window.ArnakState = S;
})();

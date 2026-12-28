/* ---------- ArnakState: personal choices (settings, menu, layouts, dismissed alerts, last visit) ----------
   Kept by the platform (ArnakPlatform.choices), with a local copy as a fallback. One document, many keys, several open devices:
   - only the keys that changed are written, so a device never puts back old values of the others;
   - a key changed here stays marked until the database has it, also across a reload, and until then the remote value doesn't replace it;
   - changes made on another device arrive while the app is open;
   - what the owner typed on an added screen, and hidden alerts, are joined piece by piece: a part of a loan added on another device stays when this one saves its own. */
(function () {
  const LS = 'arnak.state', LS2 = 'arnak.state.unsaved', DAY = 864e5, plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || '{}'); return plain(v) ? v : {}; } catch (e) { return {}; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const lost = (a, b) => plain(a) && plain(b) && Object.keys(a).some((k) => !(k in b) || lost(a[k], b[k]));      // does b miss a name that a has, at any depth?
  const own = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('x.')));          // what the owner typed on an added screen (a loan, a goal) is money: only the account keeps it, never the device
  let cache = own(read(LS)), known = {}, ref = null, busy = false, again = false, first = true, settled = false, names = null;                         // names: does the database keep a key with dots ('layout.bank.v1') as one name? Checked at the first save
  /* the same thing changed on two devices. base: what both began with. A piece only one of them changed is taken from that one; the same piece changed by both is taken from this device; what one changed stays, also when the other removed it.
     A piece of a list is known by its id, never by its name or its place. One from before there were ids has the same id on every device: it is made of what is in it */
  const joins = (k) => k.startsWith('x.') || k === 'dismissed' || k === 'setup', sorted = (v) => (Array.isArray(v) ? v.map(sorted) : plain(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v), text = (v) => JSON.stringify(sorted(v === undefined ? null : v)), same = (a, b) => text(a) === text(b), copy = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const pieces = (list) => { const seen = {}; return (list || []).map((x) => { if (!plain(x) || x.id) return x; const t = text(x); let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; const n = (seen[t] = (seen[t] || 0) + 1); return { ...x, id: 'o' + h.toString(36) + (n > 1 ? '-' + n : '') }; }); };
  const PAIRS = [[['from', 'to'], []], [['account', 'saved'], ['at']]];                                      // fields that only mean something together
  function join(base, mine, theirs, went) {
    if (same(mine, theirs) || same(theirs, base)) return mine; if (same(mine, base)) return theirs;
    if (Array.isArray(mine) && Array.isArray(theirs)) {
      const key = (x) => (plain(x) ? x.id : text(x)), map = (l) => new Map(pieces(Array.isArray(l) ? l : []).map((x) => [key(x), x])), b = map(base), m = map(mine), t = map(theirs), w = map(went), out = [];
      for (const k of new Set([...b.keys(), ...t.keys(), ...m.keys()])) {
        const was = b.get(k) ?? (m.has(k) && t.has(k) ? w.get(k) : undefined), i = m.get(k), o = t.get(k);          // went: what this device sent without an answer. If the others have it too, it did arrive
        if (i !== undefined && o !== undefined) out.push(join(was, i, o)); else if (was === undefined) out.push(i ?? o); else { const left = i ?? o; if (left !== undefined && !same(left, was)) out.push(left); }
      }
      return out;
    }
    if (plain(mine) && plain(theirs)) {
      const b = plain(base) ? base : {}, g = plain(went) ? went : {}, out = {}; for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = join(b[k], mine[k], theirs[k], g[k]); if (v !== undefined) out[k] = v; }
      for (const [p, also] of PAIRS) if (p.every((k) => k in mine && k in theirs)) { const from = p.some((k) => !same(mine[k], b[k])) ? mine : theirs; for (const k of [...p, ...also]) if (k in from) out[k] = from[k]; } return out;
    }
    return mine === undefined ? theirs : mine;
  }
  const began = {}, sent = {};                                            // key → what it was when this device began to change it, and what this device sent last
  const unsaved = read(LS2), subs = [];                                   // key → when it was changed here. Older than a day: another device may have moved on, so it no longer wins
  for (const k in unsaved) if (!(Date.now() - unsaved[k] < DAY) || !(k in cache)) delete unsaved[k];
  const tell = () => subs.forEach((f) => { try { f(); } catch (e) {} });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /* for the settings screens: saved | saving | failed (kept on this device, not in the account) | local (there is no account storage here) */
  const heard = [], status = () => (!Object.keys(unsaved).length ? 'saved' : busy || !settled ? 'saving' : ref ? 'failed' : 'local'), report = () => { const s = status(); heard.forEach((f) => { try { f(s); } catch (e) {} }); };

  /* one write at a time; whatever changes meanwhile goes out in the next one */
  async function flush() {
    if (busy || !ref || first) { again = busy; report(); return; } busy = true; report();
    let late = 0; for (let tries = 0; Object.keys(unsaved).length && (tries < 3 || again);) {
      if (tries >= 3) tries = 0; again = false;                                   // asked again meanwhile (a new change, or the connection is back): start over instead of giving up
      /* another device may have saved the same thing since this one last heard: that is read first */
      if (Object.keys(unsaved).some(joins)) { let s; try { s = await (ref.fresh || ref.get).call(ref); } catch (e) { tries++; await wait(400 + Math.random() * 800); continue; } if (s && !(s.metadata && (s.metadata.fromCache || s.metadata.hasPendingWrites))) { const was = JSON.stringify(cache); cache = theirs(s.exists ? s.data() || {} : {}); keep(LS, own(cache)); if (JSON.stringify(cache) !== was) tell(); } }
      const mark = { ...unsaved }, body = JSON.parse(JSON.stringify(Object.fromEntries(Object.keys(mark).map((k) => [k, cache[k] === undefined ? null : cache[k]]))));
      for (const k in body) if (joins(k)) sent[k] = body[k];
      /* what the database should still hold for them. A home that can compare refuses the save when another device was a moment earlier; after a few times it is saved anyway */
      const was = late < 5 ? Object.fromEntries(Object.keys(body).filter(joins).map((k) => [k, JSON.stringify(known[k] === undefined ? null : known[k])])) : {}, more = Object.keys(was).length ? [was] : [];
      try {
        /* a merge can add to a stored object but not take names out of it: such an object is emptied first */
        const less = Object.keys(body).filter((k) => lost(known[k], body[k]));
        if (names === false) { const s = await ref.get(); if (s.metadata && s.metadata.fromCache) break; await ref.set({ ...(s.exists ? s.data() : {}), ...body }); }
        else {
        if (less.length) await ref.update(Object.fromEntries(less.map((k) => [k, null])), ...more);
        await ref.update(body, ...(less.length ? [] : more));
        const dot = names === null && Object.keys(body).find((k) => k.includes('.') && body[k] !== null);
        if (dot) { const s = await ref.get(); if (!(s.metadata && s.metadata.fromCache)) { names = dot in (s.data() || {}); if (!names) continue; } }
        }
        known = { ...known, ...body }; tries = 0;
        for (const k in mark) if (unsaved[k] === mark[k]) delete unsaved[k]; else if (joins(k)) began[k] = body[k]; for (const k in body) delete sent[k]; keep(LS2, unsaved);
      } catch (e) {
        if (e && e.code === 'behind') { for (const k in body) delete sent[k]; late++; continue; }
        tries++;
        if (e && e.code === 'invalid_argument') { const s = await ref.get().catch(() => null); if (s && !s.exists && !(s.metadata && s.metadata.fromCache)) { await ref.set(JSON.parse(JSON.stringify(cache))).catch(() => {}); continue; } break; }      // the very first save
        if (e && ['revoked', 'not_granted', 'capability_disabled', 'quota_exceeded'].includes(e.code)) break;
        await wait(400 + Math.random() * 800);
      }
    }
    busy = false; report();
  }
  let stamp = 0;
  const set = (k, v) => { if (joins(k) && !(k in unsaved)) { began[k] = copy(first && cache[k] != null ? cache[k] : known[k]); delete sent[k]; } cache = { ...cache, [k]: v }; unsaved[k] = stamp = Math.max(Date.now(), stamp + 1); keep(LS, own(cache)); keep(LS2, unsaved); flush(); };

  /* what the database holds, with what this device still has to save */
  function theirs(remote) {
    const next = { ...cache }; known = copy(remote);
    for (const k in remote) if (!(k in unsaved)) next[k] = known[k]; else if (joins(k) && known[k] != null) { next[k] = join(k in sent && same(known[k], sent[k]) ? sent[k] : began[k], cache[k], known[k], sent[k]); began[k] = copy(known[k]); delete sent[k]; }
    return next;
  }
  /* what the database holds → the page. The first time, what was dismissed or greeted on either side adds up, so an X never comes back */
  function arrive(snap) {
    if (!snap || (snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites))) return false;
    const remote = snap.exists ? snap.data() || {} : {}, was = JSON.stringify(cache), next = theirs(remote);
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

  const S = { status, onStatus: (f) => { heard.push(f); }, retry, get: (k, d) => (cache[k] != null ? cache[k] : d), set, onChange: (f) => { subs.push(f); }, saved: () => !Object.keys(unsaved).length, waiting: () => Object.keys(unsaved), pieces };
  S.ready = (async () => {
    ref = await window.ArnakPlatform.choices().catch(() => null); if (!ref) return;
    arrive(await Promise.race([ref.get(), wait(8000).then(() => null)]).catch(() => null));
    if (ref.onSnapshot) ref.onSnapshot(arrive, () => {});
  })().finally(() => { settled = true; report(); });
  window.ArnakState = S;
})();

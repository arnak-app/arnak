/* Arnak · spending globe (the "מפה" page). Land shapes: Natural Earth via world-atlas. */
(function () {
  const C = window.ARNAK_ME.places;
  const PLACES = C.P, KW = C.KW, ONLINE = C.ONLINE;
  const CC_DEFAULT = window.ARNAK_ME.placeDefaults;
  /* the country everyday purchases belong to when nothing else is known, and how near the map goes to it */
  const HOME = window.ArnakText.country, HZOOM = HOME === 'IL' ? 26 : ({ JP: 3.2, ID: 2.8, CN: 2.2, US: 1.8, CA: 1.6, AU: 1.8, BR: 1.8, RU: 1.4, IN: 2.4, FR: 6, GB: 6, DE: 6, ES: 6, IT: 6 })[HOME] || 5;
  /* a sign that one country uses. It counts only when the owner has a place there (placeDefaults) */
  const SIGNS = [['£', 'GB'], ['₹', 'IN'], ['₩', 'KR'], ['₫', 'VN'], ['₺', 'TR'], ['₴', 'UA'], ['₪', 'IL'], ['zł', 'PL'], ['Kč', 'CZ'], ['Ft', 'HU'], ['R$', 'BR'], ['₡', 'CR'], ['₸', 'KZ']];
  const NOT_TRIP = ['booking', 'trip.com', 'klook', 'airalo', 'kiwi', 'taxis on'];

  dash.calc('spend_places', {
    title: $t('globe.spendingByPlace'),
    description: $t('globe.everyPurchaseInTheSheet'),
    inputs: ['transactions'],
    fn: (transactions) => {
      const curCountry = (w, d) => {
        w = String(w || '').trim();
        if (/रू$/.test(w)) return 'NP'; if (/₱$/.test(w)) return 'PH'; if (/Rp$/.test(w)) return 'ID';
        if (/ლ$/.test(w)) return 'GE'; if (/฿$/.test(w)) return 'TH'; for (const [s, c] of SIGNS) if (w.endsWith(s) && c !== HOME && CC_DEFAULT[c]) return c; if (/¥$/.test(w)) { const y = (window.ARNAK_ME.placeSigns || {})['¥']; return Array.isArray(y) ? (y.find(([to]) => !to || d < to) || [])[1] || 'JP' : y || 'JP'; }
        return null;
      };
      const day = (s) => Math.round(Date.parse(s + 'T00:00:00Z') / 864e5);
      const tx = [];
      for (const r of transactions) {
        if (r.category === 'Investing') continue;
        const d = String(r.date).slice(0, 10), m = String(r.merchant || '').toLowerCase(), w = r.what || '';
        let cc = curCountry(w, d), place = null;
        for (const [k, p] of KW) { if (m.includes(k)) { if (k === 'tokyo' && cc !== 'JP') continue; place = p; break; } }
        if (place) cc = PLACES[place][1];
        let online = !cc && ONLINE.some((o) => m.includes(o));
        if (!cc && !online) { if (r.category === 'Travel') online = 'maybe'; else cc = HOME; }
        tx.push({ d, m, amt: r.amount, cc, place, online });
      }
      const known = {};
      for (const t of tx) if (t.place && t.cc !== HOME) (known[t.cc] = known[t.cc] || []).push([day(t.d), t.place]);
      const size = (cc) => (known[cc] || []).length; // on a tie, the country you spent more days in wins (a layover loses)
      for (const t of tx) {
        if (t.online === 'maybe') {
          let best = null;
          if (!NOT_TRIP.some((o) => t.m.includes(o))) for (const cc in known) for (const [kd, p] of known[cc]) { const g = Math.abs(kd - day(t.d)); if (g <= 1 && (!best || g < best[0] || (g === best[0] && size(cc) > size(best[2])))) best = [g, p, cc]; }
          if (best) { t.place = best[1]; t.cc = best[2]; t.online = false; } else t.online = true;
          continue;
        }
        if (t.online || t.place) continue;
        if (t.cc === HOME) { t.place = PLACES.home ? 'home' : CC_DEFAULT[HOME]; continue; }
        let best = null;
        for (const [kd, p] of known[t.cc] || []) { const g = Math.abs(kd - day(t.d)); if (g <= 1 && (!best || g < best[0])) best = [g, p]; }
        t.place = best ? best[1] : CC_DEFAULT[t.cc];
      }
      const agg = {};
      for (const t of tx) {
        const id = t.online ? 'online' : t.place;
        const a = agg[id] = agg[id] || { amt: 0, n: 0, first: '9', last: '0' };
        a.amt += t.amt; a.n++; if (t.d < a.first) a.first = t.d; if (t.d > a.last) a.last = t.d;
      }
      return Object.entries(agg).map(([id, a]) => {
        const p = PLACES[id] || [$t('globe.onlineBillsAndTransfers'), '', null, null];
        return { id, name: p[0], cc: p[1], lat: p[2], lon: p[3], amt: Math.round(a.amt * 100) / 100, n: a.n, first: a.first, last: a.last };
      }).sort((a, b) => b.amt - a.amt);
    },
  });

  /* country flags: flag-icons (MIT) */
  const FLAGS = window.MN_FLAGS;          // data/world.js; more in personal/maps.js
  /* every country has its name, not only some. Codes that aren't countries stay as they are */
  const NAMES = new Intl.DisplayNames([window.ArnakText.lang], { type: 'region', style: 'short' }), CN = new Proxy({}, { get: (x, cc) => { try { return NAMES.of(cc); } catch (e) { return cc || ''; } } });
  const fmt = (v) => window.ArnakText.sign + Math.round(v).toLocaleString('en-US');
  const mon = (s) => $d({ month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(s + 'T00:00:00Z'));
  const span = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? mon(a) : mon(a) + ' – ' + mon(b));
    const rows = () => { const d = dash.data('spend_places'); return d.status === 'ok' ? d.data : null; };
  const mapped = () => (rows() || []).filter((p) => p.lat != null);
  /* where the map opens: the owner's choice, the place abroad with most spending, home */
  const start = () => { const l = mapped(), p = l.find((x) => x.cc !== HOME) || l[0]; return window.MN_START || (p ? [p.lon, Math.max(-35, Math.min(35, p.lat))] : [10, 25]); };
  const G = window.MN_GLOBE = { flyTo: null, showTip: null };
  const countryZoom = (cc) => (cc === HOME ? HZOOM : cc === 'JP' ? 3.2 : cc === 'ID' ? 2.8 : cc === 'CN' ? 2.2 : cc === 'FR' ? 6 : 3);
  
  /* ---- online total ---- */
  dash.draw('gl_online', (el) => { const r = rows(); const o = r && r.find((p) => p.id === 'online'); el.textContent = o ? fmt(o.amt) : '—'; });

  /* ---- the globe: every land dot is colored by how much was spent around it ---- */
  const STOPS = ['#2F5FB0', '#21A6A0', '#E8D44D', '#FF9A3C', '#FF4D5E', '#FFE3EA'];
  dash.draw('gl_map', {
    mount(el) {
      const S = window.MN_GEO, R = Math.PI / 180, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, KMAX = 400;
      const heatCol = d3.interpolateRgbBasis(STOPS);
      el.replaceChildren();
      const cv = document.createElement('canvas'); cv.className = 'gl-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', $t('globe.dottedGlobeEachDotIs'));
      const mkd = (c, p) => { const d = document.createElement('div'); d.className = c; if (p) p.append(d); return d; };
      const tip = mkd('gl-tip'); tip.hidden = true;
      const tA = mkd('gl-tamt n', tip), tN = mkd('gl-tnm', tip), tM = mkd('gl-tmeta', tip), tBar = mkd('gl-tbar', tip), tB = document.createElement('b'); tBar.append(tB);
      const ctr = mkd('gl-ctrls');
      const mk = (t, l) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', l); ctr.append(b); return b; };
      const zin = mk('+', $t('globe.zoomIn')), zout = mk('−', $t('globe.zoomOut')), zre = mk('⟲', $t('globe.resetView')); zre.style.fontSize = '15px';
      const lg = mkd('gl-legend'); lg.setAttribute('aria-hidden', 'true');
      mkd('', lg).textContent = $t('globe.spendingInTheArea');
      const lgB = mkd('gl-bar', lg); lgB.style.background = 'linear-gradient(calc(-90deg * var(--x)),' + STOPS.join(',') + ')';
      const ends = mkd('gl-ends', lg), e1 = document.createElement('span'), e2 = document.createElement('span'); e1.textContent = $t('globe.less'); e2.textContent = $t('globe.more'); ends.append(e1, e2);
      const labels = mkd('gl-labels');
      el.append(cv, labels, tip, ctr, lg);
      const ctx = cv.getContext('2d');

      // land maps: a coarse world map, plus finer maps for Israel and the owner's own (personal/maps.js)
      const M = S.mask, raw = atob(M.b64), bits = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bits[i] = raw.charCodeAt(i);
      const isLand = (x, y) => { if (y < 0 || y >= M.h) return false; x = (x + M.w) % M.w; const i = y * M.w + x; return (bits[i >> 3] >> (i & 7)) & 1; };
      const coarseAt = (lon, lat) => (isLand(Math.floor((lon + 180) / M.step), Math.floor((90 - lat) / M.step)) ? 1 : 0);
      const dec = (b) => { const r = atob(b), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; };
      const unpack = (m) => ({ ...m, L: dec(m.land), lon1: m.lon0 + m.w * m.step, lat0: m.lat1 - m.h * m.step });
      const WIDE = unpack(S.il.wide), CORE = unpack(S.il.core), REG = (window.MN_REGIONS || []).map(unpack);
      const bit = (m, lon, lat) => { const x = Math.floor((lon - m.lon0) / m.step), y = Math.floor((m.lat1 - lat) / m.step); if (x < 0 || y < 0 || x >= m.w || y >= m.h) return 0; return (m.L[y * m.rb + (x >> 3)] >> (7 - (x & 7))) & 1; };
      const inBox = (m, lon, lat) => lon >= m.lon0 && lon < m.lon1 && lat > m.lat0 && lat <= m.lat1;
      const landAt = (lon, lat) => {
        if (inBox(CORE, lon, lat)) return bit(CORE, lon, lat);
        if (inBox(WIDE, lon, lat)) return bit(WIDE, lon, lat);
        for (const m of REG) if (inBox(m, lon, lat)) return bit(m, lon, lat);
        return coarseAt(lon, lat);
      };
      const GAP = 5.5;

      let W = 0, H = 0, DPR = 1, base = 1, P = [], topAmt = 1, hover = null, raf = 0, lift = 0, liftTarget = 0, placeScr = [], lastKey = '', SIG = 1.4;
      const heatAt = (lon, lat) => {
        let h = 0; const c = Math.cos(lat * R), lim = SIG * 3.2;
        for (const p of P) {
          const dla = lat - p.lat; if (dla > lim || dla < -lim) continue;
          let dlo = lon - p.lon; if (dlo > 180) dlo -= 360; else if (dlo < -180) dlo += 360;
          dlo *= c; if (dlo > lim || dlo < -lim) continue;
          const q = (dla * dla + dlo * dlo) / (SIG * SIG); if (q < 10) h += p.amt * Math.exp(-q);
        }
        return h;
      };
      const at = start(), view = { lon: -at[0], lat: -at[1], k: 1 };
      const proj = d3.geoOrthographic().clipAngle(90), border = d3.geoPath(proj, ctx);
      const size = () => { const r = el.getBoundingClientRect(); DPR = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); base = Math.min(W, H) * 0.42; lastKey = ''; };
      const ro = new ResizeObserver(() => size()); ro.observe(el); size();

      function draw() {
        if (!W || !H) return;
        const k = view.k, r = base * k, cx = W / 2, cy = H / 2 + 10;
        proj.rotate([view.lon, view.lat]).scale(r).translate([cx, cy]);
        SIG = Math.max(0.006, Math.min(2.0, 2.0 / Math.pow(k, 0.9)));
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
        let g = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, r * 1.18);
        g.addColorStop(0, 'rgba(60,120,230,0.24)'); g.addColorStop(1, 'rgba(60,120,230,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 1.18, 0, 7); ctx.fill();
        g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r);
        g.addColorStop(0, '#0E1A33'); g.addColorStop(0.78, '#0A1326'); g.addColorStop(0.94, '#14305E'); g.addColorStop(1, '#2F6BD0');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();

        // one even dot grid for the whole globe, denser as you zoom so dots stay ~6px apart
        const degPx = r * R, n = Math.max(0, Math.ceil(Math.log2(GAP / degPx / 0.005))), st = 0.005 * Math.pow(2, n);
        const ds = Math.max(1.1, Math.min(st * degPx * 0.42, 3.4));
        const l0 = ((-view.lon % 360) + 540) % 360 - 180, p0 = -view.lat * R, sp0 = Math.sin(p0), cp0 = Math.cos(p0);
        let lo0 = -1e9, lo1 = 1e9, la0 = -89, la1 = 89, ok = true;
        { let a0 = 180, a1 = -180, b0 = 90, b1 = -90;
          for (const [sx, sy] of [[0, 0], [W / 2, 0], [W, 0], [W, H / 2], [W, H], [W / 2, H], [0, H], [0, H / 2]]) {
            const q = proj.invert([sx, sy]); if (!q || !isFinite(q[0]) || !isFinite(q[1])) { ok = false; break; }
            const dq = ((q[0] - l0 + 540) % 360) - 180; a0 = Math.min(a0, dq); a1 = Math.max(a1, dq); b0 = Math.min(b0, q[1]); b1 = Math.max(b1, q[1]);
          }
          if (ok) {
            la0 = Math.max(-89, b0); la1 = Math.min(89, b1); if (a1 - a0 < 180) { lo0 = l0 + a0; lo1 = l0 + a1; }
            // a pole on screen: the corners miss it, so take every row up to it, all the way around
            for (const pl of [90, -90]) { if (pl * sp0 <= 0) continue; const q = proj([0, pl]); if (q && q[0] >= 0 && q[1] >= 0 && q[0] <= W && q[1] <= H) { if (pl > 0) la1 = 89.9; else la0 = -89.9; lo0 = -1e9; lo1 = 1e9; } }
          }
        }
        const xs = [], ys = [], lons = [], lats = [], coasts = [];
        for (let j = Math.ceil(la0 / st); j * st <= la1; j++) {
          const lat = j * st, la = lat * R, cla = Math.cos(la), sla = Math.sin(la);
          const c = (0.02 - sp0 * sla) / (cp0 * cla || 1e-9); if (c >= 1) continue;
          const hw = Math.acos(Math.max(-1, c)) / R;
          const N = Math.max(1, Math.round(360 * cla / st)), sl = 360 / N;
          let i0 = Math.ceil(Math.max(l0 - hw, lo0 - sl) / sl), i1 = Math.floor(Math.min(l0 + hw, lo1 + sl) / sl);
          const ycon = cp0 * sla, yk = sp0 * cla;
          for (let i = i0; i <= i1; i++) {
            const lon = ((i * sl + 540) % 360) - 180, dl = (lon - l0) * R;
            const sx = cx + r * cla * Math.sin(dl), sy = cy - r * (ycon - yk * Math.cos(dl));
            if (sx < -6 || sy < -6 || sx > W + 6 || sy > H + 6) continue;
            if (!landAt(lon, lat)) continue;
            xs.push(sx); ys.push(sy); lons.push(lon); lats.push(lat);
            coasts.push(!landAt(lon + sl, lat) || !landAt(lon - sl, lat) || !landAt(lon, lat + st) || !landAt(lon, lat - st));
          }
        }
        // a fixed color scale (the hottest place at this zoom), log-spaced so small spends still show
        let hmax = 0; for (const p of P) { const h = heatAt(p.lon, p.lat); if (h > hmax) hmax = h; }
        const floor = Math.max(1e-9, hmax * 0.003), lspan = Math.log(hmax / floor) || 1;
        const NB = 24, bins = Array.from({ length: NB }, () => []);
        const hs = hover ? placeScr.find((q) => q.p.id === hover.id) : null;
        const liftR = hs ? Math.max(18, SIG * r * R * 2.2) : 0, lifted = [];
        ctx.beginPath(); const coastPath = new Path2D();
        for (let i = 0; i < xs.length; i++) {
          const h = hmax ? heatAt(lons[i], lats[i]) : 0;
          if (h > floor) {
            const tt = Math.min(1, Math.log(h / floor) / lspan);
            if (hs) { const dd = Math.hypot(xs[i] - hs.x, ys[i] - hs.y); if (dd < liftR * 2.2) { lifted.push([i, tt, dd]); continue; } }
            bins[Math.min(NB - 1, Math.floor(tt * NB))].push(i);
          } else if (coasts[i]) { const s = ds * 1.1; coastPath.rect(xs[i] - s / 2, ys[i] - s / 2, s, s); }
          else ctx.rect(xs[i] - ds / 2, ys[i] - ds / 2, ds, ds);
        }
        ctx.fillStyle = 'rgba(80,124,204,0.43)'; ctx.fill();
        ctx.fillStyle = 'rgba(170,205,250,0.62)'; ctx.fill(coastPath);
        const hr = ds * 0.78;
        for (let b = 0; b < NB; b++) {
          const L = bins[b]; if (!L.length) continue;
          ctx.beginPath();
          for (const i of L) { ctx.moveTo(xs[i] + hr, ys[i]); ctx.arc(xs[i], ys[i], hr, 0, 6.2832); }
          ctx.fillStyle = heatCol((b + 0.5) / NB); ctx.fill();
        }
        lifted.sort((a, b) => b[2] - a[2]);
        for (const [i, tt, dd] of lifted) {
          const w = Math.exp(-(dd * dd) / (liftR * liftR)) * lift;
          ctx.fillStyle = `rgba(0,0,0,${0.3 * w})`; ctx.beginPath(); ctx.arc(xs[i], ys[i] + 1, hr, 0, 7); ctx.fill();
          ctx.fillStyle = heatCol(tt); ctx.beginPath(); ctx.arc(xs[i], ys[i] - 7 * w, hr * (1 + 0.35 * w), 0, 7); ctx.fill();
        }
        if (k >= 6) { const fade = Math.min(1, (k - 3) / 2 + 0.35); ctx.strokeStyle = `rgba(150,195,255,${0.4 * fade})`; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); border(S.ilb); ctx.stroke(); ctx.setLineDash([]); }
        // where each place sits on screen (for hover)
        const vl = -view.lon * R, vx = Math.cos(p0) * Math.cos(vl * 1), vy = Math.cos(p0) * Math.sin(vl), vz = Math.sin(p0);
        placeScr = [];
        for (const p of P) { if (p.x * vx + p.y * vy + p.z * vz <= 0.05) continue; const q = proj([p.lon, p.lat]); if (q) placeScr.push({ p, x: q[0], y: q[1] }); }
        if (hs) { tip.style.left = hs.x + 'px'; tip.style.top = (hs.y - 7 * lift) + 'px'; }
        placeLabels(k, vx, vy, vz);
      }

      let lastInteract = -1e9, fly = null, overLab = false;
      function loop(t) {
        raf = requestAnimationFrame(loop);
        if (!el.isConnected || el.offsetParent === null) return;   // page not shown: skip the work
        if (fly) {
          const e = Math.min(1, (t - fly.t0) / fly.dur), s = d3.easeCubicInOut(e);
          view.lon = fly.a.lon + (fly.b.lon - fly.a.lon) * s; view.lat = fly.a.lat + (fly.b.lat - fly.a.lat) * s;
          view.k = Math.exp(Math.log(fly.a.k) + (Math.log(fly.b.k) - Math.log(fly.a.k)) * s);
          if (e >= 1) fly = null;
        } else if (!reduce && t - lastInteract > 5000 && !hover && !overLab && view.k < 2) view.lon += 0.04;
        lift += (liftTarget - lift) * (reduce ? 1 : 0.18);
        if (Math.abs(liftTarget - lift) < 0.002) lift = liftTarget;
        const key = view.lon.toFixed(4) + ',' + view.lat.toFixed(4) + ',' + view.k.toFixed(5) + ',' + lift.toFixed(3) + ',' + (hover ? hover.id : '') + ',' + W + 'x' + H + ',' + P.length;
        if (key !== lastKey) { lastKey = key; draw(); }
      }
      raf = requestAnimationFrame(loop);
      const touch = () => { lastInteract = performance.now(); fly = null; };
      const flyTo = (lon, lat, k) => {
        let tl = -lon; const d = ((tl - view.lon + 540) % 360) - 180; tl = view.lon + d;
        fly = { t0: performance.now(), dur: reduce ? 1 : 1400, a: { ...view }, b: { lon: tl, lat: Math.max(-70, Math.min(70, -lat)), k: Math.max(0.8, Math.min(KMAX, k)) } };
        lastInteract = performance.now() + 4000;
      };
      d3.select(cv).call(d3.drag()
        .on('start', () => { touch(); cv.classList.add('drag'); })
        .on('drag', (e) => { const s = 0.28 / view.k; view.lon += e.dx * s; view.lat = Math.max(-80, Math.min(80, view.lat - e.dy * s)); touch(); })
        .on('end', () => cv.classList.remove('drag')));
      cv.addEventListener('wheel', (e) => {
        e.preventDefault(); touch();
        const r = cv.getBoundingClientRect(), g = proj.invert([e.clientX - r.left, e.clientY - r.top]);
        const k0 = view.k, k1 = Math.max(0.8, Math.min(KMAX, k0 * Math.exp(-e.deltaY * 0.0022)));
        view.k = k1;
        if (g && k1 > 2.5) { const f = 1 - k0 / k1, cl = -view.lon, ca = -view.lat, dl = ((g[0] - cl + 540) % 360) - 180; view.lon = -(cl + dl * f); view.lat = Math.max(-80, Math.min(80, -(ca + (g[1] - ca) * f))); }
      }, { passive: false });
      const zoomBy = (f) => { touch(); fly = { t0: performance.now(), dur: 350, a: { ...view }, b: { ...view, k: Math.max(0.8, Math.min(KMAX, view.k * f)) } }; lastInteract = performance.now(); };
      zin.onclick = () => zoomBy(1.8); zout.onclick = () => zoomBy(1 / 1.8); zre.onclick = () => flyTo(...start(), 1);

      // hover: the nearest place lifts its dots and shows its card
      function showTip(p) {
        if ((p && p.id) === (hover && hover.id)) return;
        hover = p; liftTarget = p ? 1 : 0; cv.classList.toggle('pt', !!p);
        if (!p) { tip.hidden = true; return; }
        tA.textContent = fmt(p.amt); tN.textContent = p.name;
        tM.textContent = $t('globe.text', { n: (!p.name.includes(CN[p.cc]) ? CN[p.cc] + ' · ' : '') + p.n, x: span(p.first, p.last) });
        const tt = Math.sqrt(p.amt / topAmt); tB.style.width = Math.max(4, tt * 100) + '%'; tB.style.background = heatCol(Math.min(1, 0.25 + tt * 0.75));
        tip.hidden = false;
      }
      cv.addEventListener('pointermove', (e) => {
        if (e.buttons) return;
        const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
        const reach = Math.max(26, SIG * base * view.k * R * 1.6);
        let best = null, bd = 1e9;
        for (const q of placeScr) { const d = Math.hypot(q.x - mx, q.y - my); if (d < reach && d < bd) { bd = d; best = q.p; } }
        showTip(best);
      });
      cv.addEventListener('pointerleave', () => showTip(null));
      cv.addEventListener('click', () => { if (hover) { touch(); flyTo(hover.lon, hover.lat, Math.min(KMAX, Math.max(view.k * 2.5, hover.cc === HOME ? (HOME === 'IL' ? 60 : 12) : 8))); } });

      // country flags while zoomed out
      let LC = [];
      labels.addEventListener('pointerover', (e) => { if (e.target.closest('.gl-lab')) overLab = true; });
      labels.addEventListener('pointerout', (e) => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.gl-lab')) overLab = false; });
      function buildLabels(list) {
        labels.replaceChildren();
        const byC = d3.rollups(list, (v) => { const t = d3.sum(v, (p) => p.amt); return { cc: v[0].cc, amt: t, lon: d3.sum(v, (p) => p.lon * p.amt) / t, lat: d3.sum(v, (p) => p.lat * p.amt) / t }; }, (p) => p.cc).map((x) => x[1]);
        for (const c of byC) if (c.cc === 'IL') { c.lon = 35.0; c.lat = 31.4; }
        LC = byC.sort((a, b) => b.amt - a.amt).map((o) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'gl-lab cty'; b.dataset.source = 'spend_places';
          b.title = CN[o.cc] || o.cc; b.setAttribute('aria-label', (CN[o.cc] || o.cc) + ' ' + fmt(o.amt));
          if (FLAGS[o.cc]) { const f = document.createElement('img'); f.src = FLAGS[o.cc]; f.alt = ''; f.className = 'gl-flag'; b.append(f); } else b.append(Object.assign(document.createElement('span'), { className: 'gl-cc', textContent: CN[o.cc] || o.cc }));
          const am = document.createElement('span'); am.className = 'gl-la n'; am.textContent = fmt(o.amt); b.append(am);
          b.onclick = () => { touch(); o.cc === 'IL' ? flyTo(35.0, 31.5, countryZoom('IL')) : flyTo(o.lon, o.lat, countryZoom(o.cc)); };
          b.style.visibility = 'hidden'; labels.append(b);
          const cl = Math.cos(o.lat * R);
          return { o, el: b, x: cl * Math.cos(o.lon * R), y: cl * Math.sin(o.lon * R), z: Math.sin(o.lat * R), w: 0, h: 0, on: false };
        });
      }
      function placeLabels(k, vx, vy, vz) {
        const show = k < 4.5 && !hover, boxes = [];
        for (const L of LC) {
          let vis = false;
          if (show && L.x * vx + L.y * vy + L.z * vz > 0.12) {
            const q = proj([L.o.lon, L.o.lat]);
            if (q && q[0] > 0 && q[1] > 30 && q[0] < W && q[1] < H) {
              if (!L.w) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
              const bx = { l: q[0] - L.w / 2 - 4, r: q[0] + L.w / 2 + 4, t: q[1] - L.h - 4, b: q[1] };
              if (!boxes.some((o) => bx.l < o.r && bx.r > o.l && bx.t < o.b && bx.b > o.t)) { boxes.push(bx); vis = true; L.el.style.transform = `translate(${q[0] - L.w / 2}px,${q[1] - L.h}px)`; }
            }
          }
          if (vis !== L.on) { L.on = vis; L.el.style.visibility = vis ? 'visible' : 'hidden'; }
        }
      }
      G.flyTo = flyTo; G.showTip = showTip;
      return {
        setPlaces: (list) => {
          buildLabels(list);
          P = list.map((p) => { const cl = Math.cos(p.lat * R); return { ...p, x: cl * Math.cos(p.lon * R), y: cl * Math.sin(p.lon * R), z: Math.sin(p.lat * R) }; });
          topAmt = Math.max(1, ...P.map((p) => p.amt)); lastKey = '';
          if (hover && !P.some((p) => p.id === hover.id)) showTip(null);
        },
        stop: () => { cancelAnimationFrame(raf); ro.disconnect(); G.flyTo = G.showTip = null; },
      };
    },
    update(el, made) { made.setPlaces(mapped()); },
    unmount(el, made) { if (made) made.stop(); },
  });

})();

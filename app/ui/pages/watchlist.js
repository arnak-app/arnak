/* ---------- watchlist (investments tab, desktop): lists of symbols kept in the sheet's Watchlist tab ----------
   Prices come from GOOGLEFINANCE formulas in the sheet. Adding writes one row, removing clears one row. */
(function () {
  const M = window.MN;
  const el = M.el;
  /* the names the Sheet is written with, and how the screen shows them */
  const W0 = window.ArnakRules.WATCH, shown = (n) => ({ [W0.list]: $t('watch.main'), [W0.stocks]: $t('watch.stocks'), [W0.funds]: $t('watch.funds'), [W0.indices]: $t('watch.indices') }[n] || n);
  const S = () => window.ArnakState || { get: (k, d) => d, set: () => {} };
  const NS = 'http://www.w3.org/2000/svg';
  const ui = { menu: false, adding: false, newList: false, confirm: null, busy: false, err: '' };
  let drag = null;                         // the row being dragged to a new place
  const pending = [];                      // rows written but not read back yet
  const removed = new Set();
  const moved = {};                        // row -> {list, section} written but not read back yet               // rows cleared but not read back yet
  const LOGO = {};
  const logo = (label, cls) => { const sp = el('span', 'wl-lg' + (cls ? ' ' + cls : '')); const own = window.mnPicture('holdings', label), src = LOGO[label] || (own && own.src); if (src) { sp.classList.add('img'); const im = el('img'); im.src = src; im.alt = ''; sp.append(im); } else { sp.textContent = label[0] || '?'; sp.style.background = hue(label); } return sp; };
  /* alert settings live in the sheet's "Alert settings" tab, shared with the Telegram script */
  const cfg = () => {
    const d = dash.data('alert_cfg'); const m = {};
    if (d.status === 'ok') d.data.forEach((r) => { if (r && r.Setting) m[String(r.Setting)] = r.Value; });
    const n = (v, f) => { const x = window.mnNum(v); return x > 0 ? x : f; };
    const lists = String(m.Lists == null ? 'all' : m.Lists).trim();
    return { near: n(m['Near SMA %'], 3), atr: n(m['Stop ATR multiple'], 1.5), paused: /^true$/i.test(String(m.Paused)), lists: !lists || /^all$/i.test(lists) ? 'all' : lists.split('|').map((x) => x.trim()).filter(Boolean) };
  };
  /* your rule: below the SMA and within the set %, or crossed above it since yesterday's close */
  const near = (r) => r.dist != null && r.sma && ((r.dist < 0 && r.dist >= -cfg().near) || (r.price >= r.sma && r.prev != null && r.prev < r.sma));
  const COLS = ['#3B4252', '#2D6CDF', '#1E8E5A', '#8C6D1F', '#3B7A2E', '#4A4C52', '#C0392B', '#2F6FED', '#7A4FD6', '#E1702B', '#0E7C86', '#9C3D7A'];
  const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLS[h % COLS.length]; };
  const num = (v) => { if (v == null || v === '') return null; return window.mnNum(v); };
  const dec = (r) => (r.label === 'USDILS' ? 4 : 2);
  const fx = (n, d) => (n == null ? '—' : n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const sg = (n, d) => (n == null ? '—' : (n >= 0 ? '+' : '−') + fx(Math.abs(n), d));
  const big = (n) => { if (n == null || !n) return '—'; const a = Math.abs(n); return a >= 1e12 ? (n / 1e12).toFixed(2) + 'T' : a >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : a >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n); };
  const svgIcon = (d, size, sw) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size || 16); s.setAttribute('height', size || 16); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', sw || 2.2); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); return s; };
  const I = { down: 'm6 9 6 6 6-6', plus: 'M12 5v14M5 12h14', check: 'm5 12 5 5 9-10', x: 'M6 6l12 12M18 6 6 18', ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3' };

  function rows() {
    const d = dash.data('watchlist');
    if (d.status !== 'ok') return { status: d.status, list: [] };
    const out = [];
    d.data.forEach((r, i) => {
      const row = i + 2;
      if (!r || !r['Google symbol'] || removed.has(row)) return;
      const mv = moved[row];
      out.push({
        row, list: mv ? mv.list : String(r.List || W0.list), section: mv ? mv.section : String(r.Section || W0.stocks), sym: String(r['Google symbol']),
        label: String(r.Label || String(r['Google symbol']).split(':').pop()), name: String(r.Name || ''),
        price: num(r.Price), ch: num(r.Change), pct: num(r['Change %']), lo: num(r['52w low']), hi: num(r['52w high']),
        vol: num(r.Volume), cap: num(r['Market cap']), cur: String(r.Currency || ''),
        sma: num(r['SMA 150']), dist: num(r['vs SMA 150 %']), atr: num(r['ATR 14']), prev: num(r['Prev close']), avgvol: num(r['Avg volume']), pe: num(r['P/E']), tt: String(r['Last trade'] || ''),
        open: num(r.Open), dhi: num(r['Day high']), dlo: num(r['Day low']), eps: num(r.EPS), beta: num(r.Beta),
        ...hist(r['Last 3 months (date:close)'] || r['Last 3 months (daily closes)']),
      });
    });
    for (const p of pending) if (!out.some((r) => r.row === p.row)) out.push(p);
    return { status: 'ok', list: out, count: d.data.length };
  }
  const listNames = (all) => {
    const names = [];
    all.forEach((r) => { if (!names.includes(r.list)) names.push(r.list); });
    (S().get('wl.extra', []) || []).forEach((n) => { if (!names.includes(n)) names.push(n); });
    if (!names.length) names.push(W0.list);
    return names;
  };
  const curList = (names) => { const c = S().get('wl.list', null); return names.includes(c) ? c : names[0]; };

  async function write(range, values) {
    if (!window.ArnakData || !window.ArnakData.write) throw new Error('no_connector');
    await window.ArnakData.write(range, values);
  }
  const formulas = (n) => {
    const g = (a) => '=IFERROR(GOOGLEFINANCE($C' + n + ',"' + a + '"),"")';
    return ['=IFERROR(GOOGLEFINANCE($C' + n + ',"name"),$D' + n + ')', g('price'), g('change'), g('changepct'), g('low52'), g('high52'), g('volume'), g('marketcap'), g('currency'),
      '=IFERROR(LET(g,QUERY(GOOGLEFINANCE($C' + n + ',"price",TODAY()-92,TODAY()),"select Col1,Col2 offset 1",0),TEXTJOIN(",",TRUE,BYROW(g,LAMBDA(r,TEXT(INDEX(r,1,1),"yyyy-mm-dd")&":"&INDEX(r,1,2))))),"")',
      '=IFERROR(AVERAGE(QUERY(GOOGLEFINANCE($C' + n + ',"price",TODAY()-240,TODAY()),"select Col2 order by Col1 desc limit 150",1)),"")',
      '=IF(OR($F' + n + '="",$O' + n + '=""),"",($F' + n + '/$O' + n + '-1)*100)',
      '=IFERROR(LET(t,QUERY(GOOGLEFINANCE($C' + n + ',"all",TODAY()-40,TODAY()),"select Col3,Col4,Col5 offset 1",0),u,CHOOSEROWS(t,SEQUENCE(15,1,-15)),h,CHOOSEROWS(CHOOSECOLS(u,1),SEQUENCE(14,1,2)),l,CHOOSEROWS(CHOOSECOLS(u,2),SEQUENCE(14,1,2)),c,CHOOSEROWS(CHOOSECOLS(u,3),SEQUENCE(14)),a,h-l,b,ABS(h-c),d,ABS(l-c),AVERAGE(IF(a>b,IF(a>d,a,d),IF(b>d,b,d)))),"")',
      '=IFERROR(AVERAGE(QUERY(GOOGLEFINANCE($C' + n + ',"price",TODAY()-270,TODAY()),"select Col2 order by Col1 desc limit 150 offset 21",1)),"")',
      '=IFERROR(GOOGLEFINANCE($C' + n + ',"closeyest"),"")',
      '=IFERROR(TEXT(GOOGLEFINANCE($C' + n + ',"tradetime"),"dd/mm HH:mm"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"volumeavg"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"pe"),"")',
      '=IFERROR(GOOGLEFINANCE($C' + n + ',"priceopen"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"high"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"low"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"eps"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"beta"),"")'];
  };
  async function addSymbol(list, raw) {
    const sym = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9.:\-]{1,24}$/.test(sym)) { ui.err = $t('watchlist.thatSymbolIsntValid'); redraw(); return; }
    const d = dash.data('watchlist'); const data = d.status === 'ok' ? d.data : [];
    if (rows().list.some((r) => r.list === list && (r.sym === sym || r.label === sym.split(':').pop()))) { ui.err = $t('watchlist.alreadyInThisList'); redraw(); return; }
    let idx = data.findIndex((r, i) => (!r || !r['Google symbol']) && !pending.some((p) => p.row === i + 2));
    let n = idx >= 0 ? idx + 2 : data.length + 2;
    while (pending.some((p) => p.row === n)) n++;
    const label = sym.split(':').pop();
    const p = { row: n, list, section: W0.stocks, sym, label, name: '', price: null, ch: null, pct: null, lo: null, hi: null, vol: null, cap: null, cur: '', sma: null, dist: null, hist: [], pending: true };
    pending.push(p); removed.delete(n); ui.adding = false; ui.err = ''; S().set('wl.sel', list + '|' + label); redraw();
    try {
      await write('Watchlist!A' + n + ':AA' + n, [[list, W0.stocks, sym, label].concat(formulas(n))]);
      const ex = (S().get('wl.extra', []) || []).filter((x) => x !== list); S().set('wl.extra', ex);
    } catch (e) { pending.splice(pending.indexOf(p), 1); ui.err = $t('watchlist.couldntSaveToTheSheet'); redraw(); return; }
    window.ArnakData.refresh('watchlist');
    setTimeout(() => window.ArnakData.refresh('watchlist'), 6000);
  }
  async function removeRow(r) {
    removed.add(r.row); ui.confirm = null; redraw();
    try { await write('Watchlist!A' + r.row + ':AA' + r.row, [Array(27).fill('')]); }
    catch (e) { removed.delete(r.row); ui.err = $t('watchlist.couldntRemoveIt'); redraw(); return; }
    window.ArnakData.refresh('watchlist');
  }
  async function moveRow(r, list, section) {
    if (!list || !section || (r.list === list && r.section === section)) return;
    const back = moved[r.row]; moved[r.row] = { list, section }; redraw();
    try { await write('Watchlist!A' + r.row + ':B' + r.row, [[list, section]]); }
    catch (e) { if (back) moved[r.row] = back; else delete moved[r.row]; ui.err = $t('watchlist.couldntMoveIt'); redraw(); return; }
    window.ArnakData.refresh('watchlist');
  }
  function redraw() { dash.draw('watchlist'); }
  dash.onData(() => {
    const d = dash.data('watchlist'); if (d.status !== 'ok') return;
    const syms = new Set(d.data.map((r, i) => (r && r['Google symbol'] ? i + 2 : 0)));
    for (let i = pending.length - 1; i >= 0; i--) if (syms.has(pending[i].row)) { const r = d.data[pending[i].row - 2]; if (r && r.Price !== '' && r.Price != null) pending.splice(i, 1); }
    for (const n of [...removed]) if (!syms.has(n)) removed.delete(n);
    for (const k of Object.keys(moved)) { const r = d.data[k - 2]; if (r && String(r.List) === moved[k].list && String(r.Section) === moved[k].section) delete moved[k]; }
  });

  function hist(raw) {
    const vals = [], dates = [];
    /* with dates, a comma inside a price isn't the end of it */
    String(raw || '').split(/\d{4}-\d{2}-\d{2}:/.test(raw) ? /,(?=\s*\d{4}-\d{2}-\d{2}:)/ : ',').forEach((p) => { const i = p.indexOf(':'), s = i >= 0 ? p.slice(i + 1).trim() : p; const v = i >= 0 && /^\d+[.,]\d+$/.test(s) ? Number(s.replace(',', '.')) : window.mnNum(s) ?? NaN; if (isFinite(v) && v > 0) { vals.push(v); dates.push(i >= 0 ? p.slice(0, i) : ''); } });
    return { hist: vals, dates };
  }
  const dfmt = (d) => { if (!d) return ''; const [y, m, dd] = d.split('-').map(Number); return dd + '.' + m + '.' + String(y).slice(2); };
  /* the 3-month chart with a hover readout: date, price, change from the start */
  function chart(r, col) {
    const wrap = el('div', 'wl-cw');
    const svg = spark(r.hist, 420, 92, col, r.sma);
    const tip = el('div', 'wl-tip'); tip.hidden = true;
    wrap.append(svg, tip);
    const vals = r.hist; if (vals.length < 2) return wrap;
    const lo = Math.min(...vals, r.sma || Infinity), hi = Math.max(...vals, r.sma || -Infinity), sp = hi - lo || 1;
    const ns = 'http://www.w3.org/2000/svg';
    const vl = document.createElementNS(ns, 'line'); vl.setAttribute('y1', 0); vl.setAttribute('y2', 92); vl.setAttribute('stroke', '#8C8F94'); vl.setAttribute('stroke-width', '1'); vl.setAttribute('vector-effect', 'non-scaling-stroke'); vl.style.display = 'none';
    svg.append(vl);
    const dot = el('span', 'wl-dot'); dot.style.background = col; dot.hidden = true; wrap.append(dot);
    const show = (e) => {
      const rc = svg.getBoundingClientRect(); const fx0 = Math.min(1, Math.max(0, (e.clientX - rc.left) / rc.width));
      const i = Math.round(fx0 * (vals.length - 1)), v = vals[i];
      const xs = i / (vals.length - 1) * 420; vl.setAttribute('x1', xs); vl.setAttribute('x2', xs); vl.style.display = '';
      const py = (92 - 4 - (v - lo) / sp * (92 - 8)) / 92 * rc.height;
      dot.style.left = (i / (vals.length - 1) * rc.width) + 'px'; dot.style.top = py + 'px'; dot.hidden = false;
      const ch = (v / vals[0] - 1) * 100;
      tip.replaceChildren(el('b', 'n', fx(v, dec(r))), el('span', 'n ' + (ch >= 0 ? 'up' : 'dn'), (ch >= 0 ? '+' : '−') + Math.abs(ch).toFixed(2) + '%'), el('small', null, dfmt(r.dates[i])));
      tip.hidden = false; const tw = tip.offsetWidth; let tx = i / (vals.length - 1) * rc.width - tw / 2; tx = Math.max(0, Math.min(rc.width - tw, tx)); tip.style.left = tx + 'px';
    };
    const hide = () => { vl.style.display = 'none'; dot.hidden = true; tip.hidden = true; };
    wrap.addEventListener('pointermove', show); wrap.addEventListener('pointerdown', show); wrap.addEventListener('pointerleave', hide);
    return wrap;
  }
  function spark(vals, w, h, col, sma) {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 ' + w + ' ' + h); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'wl-dc'); s.setAttribute('aria-hidden', 'true');
    if (vals.length < 2) return s;
    const lo = Math.min(...vals, sma || Infinity), hi = Math.max(...vals, sma || -Infinity), sp = hi - lo || 1;
    const pts = vals.map((v, i) => (i / (vals.length - 1) * w).toFixed(1) + ',' + (h - 4 - (v - lo) / sp * (h - 8)).toFixed(1)).join(' ');
    const id = 'wlg' + Math.random().toString(36).slice(2, 7);
    s.innerHTML = '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".25"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      '<polygon points="0,' + h + ' ' + pts + ' ' + w + ',' + h + '" fill="url(#' + id + ')"/><polyline points="' + pts + '" fill="none" stroke="' + col + '" stroke-width="1.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
    if (sma) { const y = (h - 4 - (sma - lo) / sp * (h - 8)).toFixed(1); s.insertAdjacentHTML('beforeend', '<line x1="0" x2="' + w + '" y1="' + y + '" y2="' + y + '" stroke="#F5B14C" stroke-width="1.2" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>'); }
    return s;
  }
  const pen = document.createElement('canvas').getContext('2d');
  const gfUrl = (r) => { const [ex, t] = r.sym.includes(':') ? r.sym.split(':') : ['', r.sym]; if (ex === 'CURRENCY') return 'https://www.google.com/finance/quote/' + t.slice(0, 3) + '-' + t.slice(3); return 'https://www.google.com/finance/quote/' + encodeURIComponent(t) + (ex ? ':' + encodeURIComponent(ex) : ''); };

  dash.draw('watchlist', (box) => {
    const R = rows();
    const keepFocus = document.activeElement && box.contains(document.activeElement) ? document.activeElement.className : '';
    box.replaceChildren();
    const names = listNames(R.list);
    const cur = curList(names);
    // header: list picker + add
    const top = el('div', 'mn-hd wl-top');
    const pick = el('button', 'wl-pick' + (ui.menu ? ' on' : '')); pick.type = 'button'; pick.setAttribute('aria-expanded', String(ui.menu));
    pick.append(document.createTextNode($t('watchlist.watchlist', { x: shown(cur) })), svgIcon(I.down, 15));
    pick.onclick = () => { ui.menu = !ui.menu; ui.newList = false; redraw(); };
    const add = el('button', 'wl-ib'); add.type = 'button'; add.setAttribute('aria-label', $t('watchlist.addSymbol')); add.append(svgIcon(ui.adding ? I.x : I.plus));
    add.onclick = () => { ui.adding = !ui.adding; ui.err = ''; ui.menu = false; redraw(); };
    top.append(pick, add);
    if (ui.menu) {
      const m = el('div', 'wl-menu');
      names.forEach((n) => {
        const b = el('button', n === cur ? 'on' : ''); b.type = 'button';
        b.append(el('span', null, shown(n)), el('small', 'n', String(R.list.filter((r) => r.list === n).length)));
        if (n === cur) b.append(svgIcon(I.check, 15, 2.4));
        b.onclick = () => { S().set('wl.list', n); ui.menu = false; ui.adding = false; ui.err = ''; redraw(); };
        m.append(b);
      });
      if (ui.newList) {
        const f = el('form', 'wl-new'); const inp = el('input', 'wl-in wl-in-list'); inp.placeholder = $t('common.listName'); inp.maxLength = 20;
        f.append(inp); f.onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; const ex = S().get('wl.extra', []) || []; if (!names.includes(v)) S().set('wl.extra', ex.concat(v)); S().set('wl.list', v); ui.menu = false; ui.newList = false; ui.adding = true; redraw(); };
        m.append(f); setTimeout(() => inp.focus(), 0);
      } else {
        const nb = el('button', 'new'); nb.type = 'button'; nb.append(svgIcon(I.plus, 15), el('span', null, $t('watchlist.newList')));
        nb.onclick = () => { ui.newList = true; redraw(); };
        m.append(nb);
      }
      top.append(m);
    }
    box.append(top);
    if (ui.adding) {
      const f = el('form', 'wl-add'); const inp = el('input', 'wl-in wl-in-sym'); inp.placeholder = $t('watchlist.symbolEGTslaOr'); inp.dir = 'ltr'; inp.autocomplete = 'off'; inp.spellcheck = false;
      const go = el('button', 'mn-btn pri', $t('watchlist.add')); go.type = 'submit';
      f.append(inp, go); f.onsubmit = (e) => { e.preventDefault(); addSymbol(cur, inp.value); };
      box.append(f); if (!ui.newList) setTimeout(() => inp.focus(), 0);
    }
    if (ui.err) box.append(el('p', 'wl-err', ui.err));
    if (R.status !== 'ok') { box.append(el('p', 'wl-empty', R.status === 'loading' ? $t('common.loadingPrices') : $t('watchlist.couldntLoadTheWatchlist'))); return; }

    const head = el('div', 'wl-head'); [$t('watchlist.symbol'), $t('watchlist.last'), $t('common.change'), $t('watchlist.changePct'), ''].forEach((t) => head.append(el('span', null, t)));
    box.append(head);
    const listBox = el('div', 'wl-list'), heads = [...head.children].map((x) => x.textContent);
    const mine0 = R.list.filter((r) => r.list === cur);
    const ord = ((S().get('wl.order', {}) || {})[cur]) || [];
    const rank = (r, i) => { const k = ord.indexOf(r.label); return k < 0 ? 1e6 + i : k; };
    const mine = mine0.map((r, i) => [r, rank(r, i)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    const selKey = S().get('wl.sel', '');
    let sel = mine.find((r) => cur + '|' + r.label === selKey) || mine.find((r) => r.section !== W0.indices) || mine[0];
    const closed = new Set(S().get('wl.closed', []) || []);
    /* every column as wide as its longest text, so the price stands beside the symbol; --wl-need: the width of the whole card */
    { const face = getComputedStyle(box).fontFamily || 'sans-serif', wide = (list, font) => { pen.font = font + ' ' + face; return list.reduce((m, t) => Math.max(m, pen.measureText(t).width), 0); }, col = (k, texts) => Math.ceil(Math.max(wide(texts, '600 14px'), wide([heads[k]], '400 12px'))) + 2;
      const c = [Math.min(150, 34 + col(0, mine.map((r) => r.label))), col(1, mine.map((r) => fx(r.price, dec(r)))), col(2, mine.map((r) => sg(r.ch, dec(r)))), col(3, mine.map((r) => (r.pct == null ? '—' : '+' + Math.abs(r.pct).toFixed(2) + '%')))];
      ['s', 'p', 'c', 'd'].forEach((k, i) => box.style.setProperty('--wl-' + k, c[i] + 'px')); box.style.setProperty('--wl-need', Math.min(460, Math.max(330, c[0] + c[1] + c[3] + 46 + 3 * 14 + 8 + 38 + 16)) + 'px'); }
    const secs = []; mine.forEach((r) => { if (!secs.includes(r.section)) secs.push(r.section); });
    if (!mine.length) listBox.append(el('p', 'wl-empty', $t('watchlist.thisListIsEmptyAdd')));
    for (const sec of secs) {
      const key = cur + '|' + sec, isClosed = closed.has(key);
      const sb = el('button', 'wl-sec' + (isClosed ? ' closed' : '')); sb.type = 'button'; sb.setAttribute('aria-expanded', String(!isClosed));
      sb.append(svgIcon(I.down, 14), document.createTextNode(shown(sec)));
      sb.onclick = () => { const c = new Set(S().get('wl.closed', []) || []); c.has(key) ? c.delete(key) : c.add(key); S().set('wl.closed', [...c]); redraw(); };
      listBox.append(sb);
      if (isClosed) continue;
      for (const r of mine.filter((x) => x.section === sec)) {
        const cls = r.ch == null ? '' : r.ch >= 0 ? 'up' : 'dn';
        const b = el('div', 'wl-r' + (sel && r.row === sel.row ? ' sel' : '') + (r.pending ? ' pend' : '')); b.tabIndex = 0;
        b.draggable = true; b.dataset.label = r.label; b.dataset.sec = sec;
        b.addEventListener('dragstart', (e) => { drag = { label: r.label, sec, row: r }; b.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', r.label); e.dataTransfer.effectAllowed = 'move'; } catch (x) {} });
        b.addEventListener('dragend', () => { drag = null; listBox.querySelectorAll('.wl-r').forEach((n) => n.classList.remove('dragging', 'drop-before', 'drop-after')); });
        b.addEventListener('dragover', (e) => { if (!drag || drag.label === r.label) return; e.preventDefault(); const rc = b.getBoundingClientRect(); const after = e.clientY > rc.top + rc.height / 2; b.classList.toggle('drop-after', after); b.classList.toggle('drop-before', !after); });
        b.addEventListener('dragleave', () => b.classList.remove('drop-before', 'drop-after'));
        b.addEventListener('drop', (e) => {
          if (!drag) return; e.preventDefault();
          if (drag.sec !== sec) moveRow(drag.row, cur, sec);
          const after = b.classList.contains('drop-after');
          const labels = mine.map((x) => x.label).filter((l) => l !== drag.label);
          labels.splice(labels.indexOf(r.label) + (after ? 1 : 0), 0, drag.label);
          const all = Object.assign({}, S().get('wl.order', {}) || {}); all[cur] = labels; S().set('wl.order', all);
          drag = null; redraw();
        }); b.setAttribute('role', 'button'); b.setAttribute('aria-label', r.label);
        const sy = el('span', 'wl-sym'); const lg0 = logo(r.label); if (near(r)) { const fl = el('span', 'wl-flag'); fl.title = (r.dist >= 0 ? $t('watchlist.crossedIts150DayAverage') : $t('watchlist.nearingIts150DayAverage')) + (r.dist >= 0 ? '+' : '−') + Math.abs(r.dist).toFixed(1) + '%)'; fl.setAttribute('aria-label', fl.title); sy.append(fl); }
        sy.append(lg0, el('b', 'n', r.label));
        const del = el('button', 'wl-del' + (ui.confirm === r.row ? ' on' : '')); del.type = 'button'; del.append(svgIcon(I.trash, 14, 2));
        del.setAttribute('aria-label', (ui.confirm === r.row ? $t('watchlist.clickAgainToRemove') : $t('watchlist.remove')) + r.label); del.title = ui.confirm === r.row ? $t('watchlist.clickAgainToRemove2') : $t('common.remove');
        del.onclick = (e) => { e.stopPropagation(); if (ui.confirm === r.row) removeRow(r); else { ui.confirm = r.row; redraw(); } };
        const gl = el('a', 'wl-gf'); gl.href = gfUrl(r); gl.target = '_blank'; gl.rel = 'noopener noreferrer'; gl.title = 'Google Finance'; gl.setAttribute('aria-label', $t('watchlist.openInGoogleFinance', { name: r.label })); gl.append(svgIcon(I.ext, 14, 2)); gl.onclick = (e) => e.stopPropagation();
        const acts = el('span', 'wl-acts'); acts.append(del, gl);
        b.append(sy, el('span', 'n wl-px', r.pending ? '…' : fx(r.price, dec(r))), el('span', 'n wl-c ' + cls, sg(r.ch, dec(r))), el('span', 'n wl-c ' + cls, r.pct == null ? '—' : (r.pct >= 0 ? '+' : '−') + Math.abs(r.pct).toFixed(2) + '%'), acts);
        const choose = () => { ui.confirm = null; S().set('wl.sel', cur + '|' + r.label); redraw(); if (window.mnOpen) window.mnOpen('wl:' + r.label); };
        b.onclick = choose; b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } };
        listBox.append(b);
      }
    }
    box.append(listBox);
    if (keepFocus.includes('wl-in')) { const f = box.querySelector('.' + keepFocus.split(' ').pop()); if (f) f.focus(); }
  });
  /* for the details window (opened from a row): row data, logo, move controls, 2-year history */
  const longCache = {}, longBusy = {};
  const longFail = {};
  async function fetchLong(r) {
    if (Date.now() - (longFail[r.sym] || 0) < 3e5) return;
    if (longBusy[r.sym] || !window.ArnakData || !window.ArnakData.read) return; longBusy[r.sym] = true;
    try {
      await write("'Watchlist chart'!A1", [[r.sym]]);
      for (let i = 0; i < 6; i++) {
        await new Promise((res) => setTimeout(res, i ? 1500 : 900));
        const v = await window.ArnakData.read("'Watchlist chart'!A1:B1200");
        if (v && v[0] && String(v[0][1]) === r.sym && v.length > 4) {
          longCache[r.sym] = v.slice(2).map((x) => ({ date: String(x[0]), v: Number(x[1]) })).filter((p) => /^\d{4}-\d\d-\d\d$/.test(p.date) && p.v > 0);
          break;
        }
      }
    } catch (e) {} finally { longBusy[r.sym] = false; if (!longCache[r.sym]) longFail[r.sym] = Date.now(); }      // no answer: don't ask again on every redraw
    if (window.MN_VIEW && (window.MN_VIEW.sheet === 'wl:' + r.label || (window.MN_VIEW.sheet && window.MN_VIEW.sheetSym === r.sym))) dash.draw('hsheet');
  }
  window.mnWatch = {
    find: (label) => { const R = rows(); const cur = curList(listNames(R.list)); return R.list.find((x) => x.label === label && x.list === cur) || R.list.find((x) => x.label === label) || null; },
    shown, logo, logoSrc: (label) => LOGO[label] || null, fx, dec, big, gfUrl, near, cfg,
    /* the same editing the desktop list does, for the phone screen (m3.js) */
    api: {
      rows, listNames, curList, addSymbol, removeRow, moveRow,
      err: () => ui.err, clearErr: () => { ui.err = ''; },
      order: (list) => ((S().get('wl.order', {}) || {})[list]) || [],
      setOrder: (list, labels) => { const all = Object.assign({}, S().get('wl.order', {}) || {}); all[list] = labels; S().set('wl.order', all); redraw(); },
      newList: (name) => { const v = String(name || '').trim().slice(0, 20); if (!v) return null; const R = rows(); const names = listNames(R.list); const ex = S().get('wl.extra', []) || []; if (!names.includes(v)) S().set('wl.extra', ex.concat(v)); S().set('wl.list', v); redraw(); return v; },
      setList: (name) => { S().set('wl.list', name); redraw(); },
    },
    long: (r) => { if (longCache[r.sym]) return longCache[r.sym]; fetchLong(r); return null; },
    loading: (r) => !!longBusy[r.sym],
    moveUI: (sel) => {
      const R = rows(); const names = listNames(R.list);
      const mvBox = el('div', 'wl-move');
      const ls = el('select', 'wl-sel'); ls.setAttribute('aria-label', $t('watchlist.list'));
      names.forEach((n) => { const o = el('option', null, shown(n)); o.value = n; if (n === sel.list) o.selected = true; ls.append(o); });
      const ss = el('select', 'wl-sel'); ss.setAttribute('aria-label', $t('watchlist.section'));
      const secsOf = (lst) => { const out = []; R.list.filter((x) => x.list === lst).forEach((x) => { if (!out.includes(x.section)) out.push(x.section); }); [W0.stocks, W0.funds, W0.indices].forEach((d) => { if (!out.includes(d)) out.push(d); }); return out; };
      const fillSecs = (lst, pick) => { ss.replaceChildren(); secsOf(lst).forEach((x) => { const o = el('option', null, shown(x)); o.value = x; if (x === pick) o.selected = true; ss.append(o); }); };
      fillSecs(sel.list, sel.section);
      ls.onchange = () => { fillSecs(ls.value, sel.section); moveRow(sel, ls.value, ss.value); };
      ss.onchange = () => moveRow(sel, ls.value, ss.value);
      mvBox.append(el('span', null, $t('watchlist.moveTo')), ls, ss);
      return mvBox;
    },
  };
  document.addEventListener('click', (e) => { if (!ui.menu && ui.confirm == null) return; if (!e.target.isConnected || (e.target.closest && e.target.closest('#watchlist'))) return; ui.menu = false; ui.confirm = null; redraw(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (ui.menu || ui.adding || ui.confirm != null)) { ui.menu = false; ui.adding = false; ui.confirm = null; ui.err = ''; redraw(); } });
})();

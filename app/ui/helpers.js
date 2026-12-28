/* ---------- drawing helpers ---------- */
window.MN = (function () {
  const SIGN = window.ArnakText.sign;
  const P1 = (x) => '\u2066' + (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x * 100).toFixed(1) + '%\u2069';
  const N0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }), N2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ils = (v, d) => (v == null ? '—' : (v < 0 ? '−' : '') + SIGN + (d ? N2 : N0).format(Math.abs(v)));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  /* a missing or unreadable date is '—', it never stops the page */
  const isDay = (s) => /^\d{4}-\d{2}-\d{2}/.test(String(s || '')) && !isNaN(Date.parse(String(s).slice(0, 10)));
  const dayFmt = (o) => { const f = $d({ ...o, timeZone: 'UTC' }); return (s) => (isDay(s) ? f.format(new Date(s.slice(0, 10) + 'T00:00:00Z')) : '—'); };
  const dayHe = dayFmt({ day: 'numeric', month: 'short', year: 'numeric' }), dayShort = dayFmt({ day: 'numeric', month: 'short' });
  const monShort = (m) => $d({ month: 'short', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z'));
  const NS = 'http://www.w3.org/2000/svg';
  function svgLogo(paths, bg, opts) {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', opts && opts.box || '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    for (const p of paths) { const e = document.createElementNS(NS, p.c || 'path'); for (const k in p) if (k !== 'c') e.setAttribute(k, p[k]); s.append(e); }
    return s;
  }
  const CATC = { 'Food & Drinks': '#EE5F1E', Hobbies: '#E8892F', Travel: '#3E8FE6', Shopping: '#9B5DE5', Subscriptions: '#2FB877', Health: '#E5577F', Transport: '#E0A92E', Bills: '#4FA9B5', 'Going out': '#D9625E', Studies: '#5FA56F', Investing: '#7426C4', Other: '#5A5D63' };
  const CATI = {
    'Food & Drinks': ['M7 3v18', 'M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3', 'M17 21V3c-2.2 1.6-3 4.6-3 7.5 0 1.4.9 2.5 3 2.5'],
    Shopping: ['M5.5 8h13l-1.2 12.5H6.7z', 'M9 10V6.5a3 3 0 0 1 6 0V10'],
    Subscriptions: ['M17 3l3 3-3 3', 'M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20', 'M7 21l-3-3 3-3', 'M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4'],
    Transport: ['M4.5 16.5v-4l2-5.5h11l2 5.5v4z', 'M4.5 12.5h15', 'M7 16.5v2.5', 'M17 16.5v2.5', 'M7.5 14.5h.01', 'M16.5 14.5h.01'],
    Bills: ['M6 2.5h12v19l-3-2-3 2-3-2-3 2z', 'M9 7.5h6', 'M9 11h6', 'M9 14.5h3.5'],
    'Going out': ['M5 4h14l-7 8.5z', 'M12 12.5V20', 'M8.5 20h7', 'M8 7.5h8'],
    Health: ['M12 21s-8-4.6-8-10.4A4.4 4.4 0 0 1 12 8a4.4 4.4 0 0 1 8 2.6C20 16.4 12 21 12 21z', 'M8 13h2.5l1.5-2.5 1.5 4 1.2-1.5H16'],
    Studies: ['M2.5 9L12 4.5 21.5 9 12 13.5z', 'M6.5 11v5c3 2.2 8 2.2 11 0v-5', 'M21.5 9v5'],
    Travel: ['M10.5 13.5L3 11l1.5-1.5 7.5 1L16.5 6a2 2 0 0 1 3 3L15 13.5l1 7.5-1.5 1.5-2.5-7.5', 'M6 17l2.5-1 1 1-1 2.5'],
    Hobbies: ['M6.5 8.5h11a4.5 4.5 0 0 1 4.5 4.5v.5a3 3 0 0 1-5.4 1.8L15 13.5H9l-1.6 1.8A3 3 0 0 1 2 13.5V13a4.5 4.5 0 0 1 4.5-4.5z', 'M7.5 10.5v3', 'M6 12h3', 'M15.5 11.5h.01', 'M17.5 12.5h.01'],
    Investing: ['M3 17l6-6 4 4 7.5-7.5', 'M15 7.5h5.5V13'],
    Other: ['M3.5 12.5l9-9H20v7.5l-9 9z', 'M16 8h.01'],
  };
  function catIcon(cat) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'mn-cati');
    CATI[cat].forEach((d) => { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); svg.append(p); });
    return svg;
  }
  /* an own picture (personal/pictures.js) on a tile. One that can't be opened gives its place back to the letters */
  function picture(p, other) {
    const b = el('span', 'mn-lg'), i = el('img'); b.style.background = p.bg || '#fff'; i.alt = ''; i.onerror = () => b.replaceWith(other()); i.src = p.src; b.append(i); return b;
  }
  function logo(kind, text, cat) {
    const b = el('span', 'mn-lg');
    const img = (src, bg) => { b.style.background = bg || '#fff'; const i = el('img'); i.src = src; i.alt = ''; b.append(i); };
    const path = (d, bg, fill) => { b.style.background = bg; const s = svgLogo([{ d, fill: fill || '#fff' }]); b.append(s); };
    switch (kind) {
      default:
        if (cat && CATI[cat]) { b.style.background = CATC[cat] || '#5A5D63'; b.classList.add('cat'); b.append(catIcon(cat)); break; }
        b.textContent = (text || '?').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 1).toUpperCase() || '•';
    }
    return b;
  }
  /* any security: its own artwork if the app has one, else the watchlist's logo, else a letter tile whose color stays the same for that symbol */
  function hlogo(h) {
    const own = window.mnPicture('holdings', h.symbol || h.key || h.name); if (own && !h.plain) return picture(own, () => hlogo({ ...h, plain: true }));
    if (!h.symbol) return logo(h.key, h.name);
    const b = el('span', 'mn-lg'), src = window.mnWatch && window.mnWatch.logoSrc && window.mnWatch.logoSrc(h.symbol);
    if (src) { b.style.background = '#fff'; const i = el('img'); i.src = src; i.alt = ''; b.append(i); return b; }
    let n = 0; for (const c of h.symbol) n = (n * 31 + c.charCodeAt(0)) >>> 0;
    b.style.background = 'hsl(' + n % 360 + ' 45% 36%)'; b.style.color = '#fff'; b.style.fontWeight = '700'; b.style.fontSize = '11px'; b.style.letterSpacing = '-0.5px'; b.textContent = h.symbol.replace(/[^A-Z0-9]/g, '').slice(0, 2);
    return b;
  }
  const curTxt = (v, cur, d = 2) => { if (v == null) return '—'; const t = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }), g = { ILS: '₪', USD: '$', EUR: '€', GBP: '£' }[cur]; return (v < 0 ? '−' : '') + (g ? g + t : t + (cur === 'GBX' ? 'p' : cur ? ' ' + cur : '')); };
  function brand(name, cat, plain) {
    const s = String(name || ''), own = !plain && window.mnPicture('shops', s); if (own) return picture(own, () => brand(name, cat, true));
    const map = [[/chatgpt|openai/i, 'openai'], [/booking\.?c|bkg\*/i, 'booking'], [/trip\.com/i, 'tripcom'], [/\buber\b/i, 'uber'], [/mcdonald/i, 'mcd'], [/starbucks/i, 'starbucks'], [/^grab\b|grab\*/i, 'grab'], [/uniqlo/i, 'uniqlo'], [/\bzara\b/i, 'zara'], [/carrefour/i, 'carrefour'], [/upwork/i, 'upwork'], [/electronic arts|^ea \*/i, 'ea'], [/klook/i, 'klook'], [/claude|anthropic/i, 'claude'], [/elevenlabs/i, 'eleven'], [/patreon/i, 'patreon'], [/mobbin/i, 'mobbin'], [/steam/i, 'steam'], [/aliexpress/i, 'ali'], [/wolt|וולט/i, 'wolt'], [/nvidia|nvda/i, 'nvda'], [/harel|הראל/i, 'harel'], [/menora|מנורה/i, 'menora'], [/\bbit\b|בbit|ב bit/i, 'bit'], [/higgsfield/i, 'higgs'], [/microsoft/i, 'ms365'], [/playstation/i, 'playstation'], [/g2a/i, 'g2a'], [/icloud/i, 'icloud'], [/apple\s*tv/i, 'appletv'], [/apple\s*arcade/i, 'applearcade'], [/google/i, 'google'], [/netflix/i, 'netflix'], [/spotify/i, 'spotify'], [/1password/i, 'onepw'], [/figma/i, 'figma'], [/lightroom/i, 'lightroom'], [/trip\.com/i, 'tripcom'], [/mcdonald/i, 'mcd'], [/\buber\b/i, 'uber'], [/\bgrab\b/i, 'grab'], [/klook/i, 'klook'], [/starbucks/i, 'starbucks'], [/uniqlo/i, 'uniqlo'], [/\bzara\b/i, 'zara'], [/electronic arts|\bea \*/i, 'ea'], [/airbnb/i, 'airbnb'], [/coca-?cola|cocacola/i, 'coke']];
    const hit = map.find(([re]) => re.test(s)), kin = !plain && hit && window.mnPicture('shops', hit[1]); if (kin) return picture(kin, () => brand(name, cat, true));
    if (!hit && cat && !CATI[cat]) { const b = logo(null, s || cat); b.style.background = catColor(cat); return b; }
    return logo(hit ? hit[1] : null, s, cat);
  }
  function chip(x, goodWhenDown) {
    if (x == null || !isFinite(x)) return null;
    const good = goodWhenDown ? x < 0 : x > 0;
    const c = el('span', 'mn-chip ' + (Math.abs(x) < 0.0005 ? 'flat' : good ? 'good' : 'bad'));
    c.textContent = P1(x) + (x < 0 ? ' ↓' : x > 0 ? ' ↑' : '');
    return c;
  }
  window.mnClickable = (node, key, name) => {
    if (!key) return; const p = dash.data('portfolio').data, own = p && p[0] && [...p[0].open, ...p[0].closed].some((h) => h.key === key);
    if (!own && !['harel', 'menora', 'study', 'cash', 'bank'].includes(key)) return;
    node.classList.add('mn-click'); node.tabIndex = 0; node.setAttribute('role', 'button'); node.setAttribute('aria-label', $t('common.detailsFor', { name }));
    node.addEventListener('click', () => window.mnOpen && window.mnOpen(key));
    node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.mnOpen && window.mnOpen(key); } });
  };
  function failed(box, what) { box.replaceChildren(el('div', 'mn-err', $t('common.couldntLoad', { x: what }))); }
  /* a category of the owner's own gets a color that stays with its name */
  const OWN = ['#C2417C', '#3F8F8B', '#8A6FD1', '#B5793A', '#5B86B8', '#7F9A3C', '#A95BB0', '#C46A4A'], ownColor = (k) => { let n = 0; for (const c of k) n = (n * 31 + c.charCodeAt(0)) >>> 0; return OWN[n % OWN.length]; };
  const catColor = (k) => CATC[k] || (k ? ownColor(String(k)) : '#5A5D63');
  /* names on the screen of the bank and the broker the Bank tab and the Ledger follow */
  const { bank: bankName, broker: brokerName } = window.ArnakText;
  /* very long lists open in parts, so the page stays quick: add(row) is called for the first rows, the rest follow a button */
  function parts(list, add, place, size = 500) {
    let n = 0; const step = () => { list.slice(n, n + size).forEach(add); n += size; if (n >= list.length) return; const b = el('button', 'mn-moreb', $t('common.moreOf', { n: Math.min(size, list.length - n).toLocaleString('en-US'), n2: (list.length - n).toLocaleString('en-US') })); b.type = 'button'; const at = place(b); b.onclick = () => { (at || b).remove(); step(); }; }; step();
  }
  /* a total that leaves something out: payments whose day has no exchange rate, or what was bought with a card whose bill was paid. n: how many, of them bills; or the list of mnLost, where a bill that leaves two months partial is one bill */
  const lostWords = (n, bills = 0, unread = 0) => { if (Array.isArray(n)) { bills = new Set(n.filter((x) => x.why === 'bill').map((x) => x.id)).size; const u = n.filter((x) => x.why === 'unread'); unread = new Set(u.map((x) => x.id || x)).size; n = n.filter((x) => x.why !== 'bill' && x.why !== 'unread').length + bills + unread; } const rate = n - bills - unread; return [rate > 0 ? $t('common.partialNoRate', { n: rate }) : '', bills ? $t('common.partialBills', { n: bills }) : '', unread ? $t('common.partialCount', { n: unread }) : ''].filter(Boolean).join(' · '); };
  /* a part of a total in percent. With refunds a part can be below zero, or more than the whole: then the percent means nothing, and nothing is said */
  const part = (v, total, most = v) => (total > 0 && v >= 0 && most <= total + 0.005 ? Math.round(v / total * 100) + '%' : '');
  /* the usual kinds of accounts and securities are written in English in the Sheet, and shown in the owner's language. Any other word stays as it is */
  const TYPES = [[/^pension$/i, 'type.pension'], [/^brokerage( account)?$/i, 'type.brokerage'], [/^savings( account)?$/i, 'type.savings'], [/^(checking|bank)( account)?$/i, 'type.bank'], [/^bonds?$/i, 'type.bond'], [/^crypto(currency)?$/i, 'type.crypto'], [/^study fund$/i, 'funds.study'], [/^provident fund$/i, 'funds.provident'], [/^investment account$/i, 'import.investAccount'], [/^retirement account$/i, 'import.retireAccount']], typeName = (s) => { const w = String(s || '').trim(), t = window.ArnakText.lang === 'he' && TYPES.find(([re]) => re.test(w)); return t ? $t(t[1]) : w; };
  const lost = (e, n, why, bills, unread) => { const t = [n ? lostWords(n, bills, unread) : '', why || ''].filter(Boolean).join(' · '); e.classList.toggle('mn-part', !!t); if (t) e.title = t; else e.removeAttribute('title'); };
  /* how often a subscription is paid, in words. What the cell says when its words aren't known, a dash when it is empty */
  const EVERY = [[12 / 52, 'Weekly'], [24 / 52, 'TwoWeeks'], [1, 'Monthly'], [2, 'TwoMonths'], [3, 'Quarterly'], [6, 'HalfYear'], [12, 'Yearly'], [24, 'TwoYears']];
  const many = (n) => { const w = (n * 52) / 12, whole = (v) => Math.abs(v - Math.round(v)) < 1e-6 && Math.round(v); return n >= 12 && whole(n / 12) ? $t('every.Years', { n: whole(n / 12) }) : whole(n) ? $t('every.Months', { n: whole(n) }) : whole(w) ? $t('every.Weeks', { n: whole(w) }) : ''; };
  const every = (s) => { const n = window.mnEvery(s.billing); if (n == null) return String(s.billing || '').trim() || '—'; const k = EVERY.find(([m]) => Math.abs(m - n) < 1e-9); return k ? $t(k[1] === 'Monthly' ? 'common.monthly' : k[1] === 'Yearly' ? 'common.yearly' : 'every.' + k[1]) : many(n) || String(s.billing).trim(); };
  /* a total of fixed payments that leaves some of them out, because the price or how often it is paid isn't known */
  const unknown = (r) => (r && r.missing ? $t('common.partialUnknown', { n: r.missing }) + (r.which ? ': ' + r.which.slice(0, 3).join(', ') + (r.which.length > 3 ? '…' : '') : '') : '');
  /* income recorded for a part of a month: the words for it, or nothing. incomeOf: the same for any month */
  const span = (r) => (r && r.from ? $t('common.incomeFrom', { date: dayShort(r.from) }) : r && r.until ? $t('common.incomeUntil', { date: dayShort(r.until) }) : '');
  /* the same for spending: an account that was added only up to a day before the month */
  const spentSpan = (r) => (r && r.spent_until ? $t('common.spendingUntil', { date: dayShort(r.spent_until) }) : '');
  /* what is known of a month's spending: { unspent, spent_until, words }. words: why its total isn't complete, or nothing */
  let spent = {};
  const spentOf = (m) => { const a = dash.data('transactions'), b = dash.data('bank'), bank = b.status === 'ok' ? b.data : null; if (a.status === 'ok' && (spent.a !== a.data || spent.b !== bank)) spent = { a: a.data, b: bank, of: window.mnSpent(a.data, bank || []) }; const s = a.status === 'ok' ? spent.of(m) : { known: false }; return { unspent: !s.known, spent_until: s.until || '', words: s.known ? spentSpan({ spent_until: s.until }) : '' }; };
  /* the same for the months of a period: the first of them whose spending isn't there or ends too early. Without any record there is nothing to say */
  const spentIn = (months) => { const a = dash.data('spent_rows'); if (a.status !== 'ok' || !a.data.length) return ''; for (const m of months) { const s = spentOf(m); if (s.unspent) return window.MNH.monthName(m) + ': ' + $t('common.noStatementYet'); if (s.words) return s.words; } return ''; };
  const incomeOf = (m) => { const a = dash.data('income'), b = dash.data('bank'); return a.status === 'ok' ? window.mnIncome(a.data, b.status === 'ok' ? b.data : [])(m) : { known: false }; };
  /* what a month left: { v, why }, see mnLeft. r: a row of cash. netOf: the same for a row of month_cmp, whose net already has a partly recorded month in it */
  const leftOf = (r) => window.mnLeft(r, incomeOf(r.month)), netOf = (r) => window.mnLeft({ income: r.income, expense: r.expense, saving: r.net, missing_in: r.missing_in, missing_out: r.missing_out, unspent: r.unspent });
  /* one line under the 12 months: what the yellow dot means, and which months hold only a part of the income. A phone has no pointer to ask with */
  const flowNote = (rows, box = el('div')) => { box.className = 'mn-since'; box.replaceChildren(); if (rows.some((r) => leftOf(r).why === 'none')) box.append(el('i', 'mn-dot'), $t('common.noIncomeLoss') + ' '); for (const r of rows) { const s = incomeOf(r.month), k = leftOf(r).v == null ? '' : s.from || s.until || ''; if (k) box.append($t(s.from ? 'common.partMonthFrom' : 'common.partMonthUntil', { month: window.MNH.monthName(r.month), date: dayHe(k) }) + ' '); } return box; };
  /* the small line of an upcoming payment: its day, and that it has passed when one of the Upcoming tab is still open */
  const dueDay = (p) => (p.date ? (!p.sub && p.date < $today() ? $t('data.overdue', { x: dayShort(p.date) }) : dayHe(p.date)) : $t(p.sub ? 'common.renews2' : 'data.noDate'));
  /* the bank accounts under the headline of the Bank page: all but the one it is about. The Bank tab's own account is there when it has no balance and the headline is about the others */
  const besides = (h) => { const t = (dash.data('bank_head').data || [])[0]; return h.key === 'bank' ? !!t && !t.own && !t.wait && h.value == null : !(t && t.only === h.key); };
  return { besides, dueDay, part, typeName, span, spentSpan, spentOf, spentIn, incomeOf, leftOf, netOf, flowNote, lost, lostWords, every, unknown, ils, P1, el, dayHe, dayShort, monShort, logo, hlogo, curTxt, brand, chip, failed, catColor, catIcon, isDay, bankName, brokerName, parts };
})();

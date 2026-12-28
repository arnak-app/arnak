/* Arnak · currencies and exchange rates. Pure functions: no page, no storage, no network.
   Every amount stays in the currency it happened in. A base currency is only a way to show totals: changing it changes no record.
   A rate is one that was published on the day, or on the last day before it with one, at most 7 days back. Otherwise the answer is null and whoever adds up says the total is partial. Never a rate from later, never a guess. */
(function (root) {
  'use strict';
  const DAY = 864e5, t = (d) => Date.parse(d + 'T00:00:00Z'), days = (a, b) => Math.round((t(b) - t(a)) / DAY);
  /* prices quoted in a hundredth: pence, agorot, South African cents */
  const MINOR = { GBX: ['GBP', 100], GBp: ['GBP', 100], ILA: ['ILS', 100], ILX: ['ILS', 100], ZAC: ['ZAR', 100], ZAc: ['ZAR', 100] };
  const code = (c) => { const s = String(c == null ? '' : c).trim(); return MINOR[s] ? MINOR[s][0] : s.toUpperCase(); }, major = (v, c) => { const m = MINOR[String(c == null ? '' : c).trim()]; return v == null ? null : m ? v / m[1] : v; };
  const isCode = (c) => /^[A-Z]{3}$/.test(c);

  /* list = [{ date, from, to, rate }] (1 from = rate to) → a book of rates */
  function book(list) {
    const P = {}; for (const r of list) { const a = code(r.from), b = code(r.to); if (!isCode(a) || !isCode(b) || a === b || !(r.rate > 0) || !Number.isFinite(r.rate) || !r.date) continue; ((P[a] ??= {})[b] ??= []).push([r.date.slice(0, 10), r.rate]); }
    for (const a in P) for (const b in P[a]) P[a][b] = [...new Map(P[a][b].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)))];
    return P;
  }
  function last(s, d, max) { let lo = 0, hi = s.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s[m][0] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r < 0 || days(s[r][0], d) > max ? null : s[r]; }
  /* one step: as published, or the other way round; the fresher of the two */
  function step(P, a, b, d, max) { const x = P[a] && P[a][b] && last(P[a][b], d, max), y = P[b] && P[b][a] && last(P[b][a], d, max); return x && (!y || x[0] >= y[0]) ? { rate: x[1], date: x[0] } : y ? { rate: 1 / y[1], date: y[0] } : null; }
  /* 1 from = ? to on a day → { rate, date, via } or null. Without a published pair it goes through one currency both have a rate with, both of them inside the 7 days */
  function rate(P, from, to, d, max = 7) {
    const a = code(from), b = code(to); if (!isCode(a) || !isCode(b)) return null; if (a === b) return { rate: 1, date: d, via: '' };
    const one = step(P, a, b, d, max); if (one) return { ...one, via: '' };
    const all = new Set(); for (const x in P) { all.add(x); for (const y in P[x]) all.add(y); } let best = null;
    for (const c of [...all].sort()) { if (c === a || c === b) continue; const x = step(P, a, c, d, max), y = x && step(P, c, b, d, max); if (!y) continue; const date = x.date < y.date ? x.date : y.date; if (!best || date > best.date) best = { rate: x.rate * y.rate, date, via: c }; }
    return best;
  }
  const convert = (P, v, from, to, d) => { if (v == null) return null; if (v === 0) return isCode(code(from)) ? 0 : null; const r = rate(P, from, to, d); return r ? major(v, from) * r.rate : null; };
  /* items = [{ value, currency, date, name }] added up in one currency. What has no value or no rate is named, never counted as 0 */
  function total(P, items, to) { let sum = 0, n = 0; const missing = []; for (const x of items) { const v = convert(P, x.value, x.currency, to, x.date); if (v == null) missing.push(x.name); else { sum += v; n++; } } return { value: n || !items.length ? sum : null, partial: missing.length > 0, missing }; }

  /* what a written amount says about its currency: '€50' → ['EUR']. '$' belongs to several, so it contradicts only a currency that isn't a dollar */
  const DOLLARS = ['USD', 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'MXN', 'TWD'], SIGNS = [['₪', ['ILS']], ['€', ['EUR']], ['£', ['GBP', 'EGP', 'LBP']], ['¥', ['JPY', 'CNY']], ['₹', ['INR']], ['₽', ['RUB']], ['₺', ['TRY']], ['₩', ['KRW']], ['฿', ['THB']], ['₱', ['PHP']], ['zł', ['PLN']], ['C$', ['CAD']], ['A$', ['AUD']], ['US$', ['USD']], ['HK$', ['HKD']], ['NZ$', ['NZD']], ['AU$', ['AUD']], ['CA$', ['CAD']], ['CDN$', ['CAD']], ['₫', ['VND']], ['₦', ['NGN']], ['₴', ['UAH']], ['₸', ['KZT']], ['৳', ['BDT']], ['NT$', ['TWD']], ['MX$', ['MXN']], ['SG$', ['SGD']], ['S$', ['SGD']], ['R$', ['BRL']], ['$', DOLLARS]];
  const KNOWN = /\b(USD|EUR|GBP|ILS|CAD|AUD|NZD|CHF|JPY|CNY|SEK|NOK|DKK|PLN|CZK|HUF|RON|BGN|TRY|INR|IDR|KRW|THB|PHP|MYR|SGD|HKD|BRL|MXN|ZAR|AED|SAR|QAR|KWD|JOD|EGP|TWD|VND|UAH|ISK|RUB|RSD|GEL|KZT|PKR|LKR|BDT|ARS|CLP|COP|PEN|UYU|MAD|TND|NGN|KES|GHS|JMD|LBP)\b/;
  /* names of currencies in words. A dollar belongs to several */
  const NAMES = [[/\beuros?\b|יורו|אירו/i, ['EUR']], [/\bpounds?\b|\bsterling\b|ליש["״]ט/i, ['GBP', 'EGP', 'LBP']], [/\bshekels?\b|\bnis\b|שקל|ש["״']{0,2}ח(?![א-ת])/i, ['ILS']], [/(^|[^\p{L}])kr(?![\p{L}])|\bkron(a|or|er|e)\b|\bkroner\b/iu, ['SEK', 'NOK', 'DKK', 'ISK']], [/k[cč](?!\p{L})|\bkorun/iu, ['CZK']], [/(^|[^\p{L}])ft(?!\p{L})|forint/iu, ['HUF']], [/(^|[^\p{L}])lei(?!\p{L})/iu, ['RON']], [/(^|[^\p{L}])rs(?!\p{L})|\brupees?\b/iu, ['INR', 'PKR', 'LKR']], [/(^|[^\p{L}])rm(?!\p{L})|ringgit/iu, ['MYR']], [/(^|[^\p{L}])rp(?!\p{L})|rupiah/iu, ['IDR']], [/(^|[^\p{L}])tl(?!\p{L})|\bliras?\b|לירות טורקיות/iu, ['TRY']], [/\byens?\b/i, ['JPY']], [/\b(yuan|rmb|renminbi)\b/i, ['CNY']], [/(^|[^\p{L}])s?fr(?!\p{L})|\bfrancs?\b|פרנק/iu, ['CHF']], [/z[lł](?!\p{L})|z[lł]ot/iu, ['PLN']], [/\bbahts?\b/i, ['THB']], [/\d\s*won\b/i, ['KRW']], [/\breais\b/i, ['BRL']], [/\bquid\b|פאונד|לירות? שטרלינג/i, ['GBP']], [/\bfranken\b/i, ['CHF']], [/(^|[^\p{L}])руб/iu, ['RUB']], [/(^|[^\p{L}])грн/iu, ['UAH']], [/זלוטי/, ['PLN']], [/\bdhs?\b/i, ['AED', 'MAD']], [/\bpesos?\b/i, ['MXN', 'PHP', 'ARS', 'CLP', 'COP', 'UYU']], [/\brubles?\b|\broubles?\b|רובל/i, ['RUB']], [/\bdirhams?\b/i, ['AED', 'MAD']], [/\briyals?\b/i, ['SAR', 'QAR']], [/\bdollars?\b|דולר/i, DOLLARS]];
  function written(text) { const s = String(text == null ? '' : text), m = KNOWN.exec(s.toUpperCase()); if (m) return [m[1]]; const name = /[a-zא-ת]/i.test(s) && NAMES.find(([re]) => re.test(s)); if (name) return name[1]; const hit = SIGNS.filter(([g]) => g.length > 1 && s.includes(g))[0] || SIGNS.find(([g]) => s.includes(g)); return hit ? hit[1] : []; }
  const contradicts = (text, currency) => { if (text == null || /^-?[\d.,]*$/.test(text)) return false; const one = /^-?([₪€£$])-?[\d.,]*\d$/.exec(text); if (one) return !SIGNS.find(([g]) => g === one[1])[1].includes(code(currency)); const w = written(text); return w.length > 0 && !w.includes(code(currency)); };
  const cents = (v) => (v == null ? null : Math.round((v + Math.sign(v) * 1e-9) * 100) / 100);

  const API = { code, major, isCode, book, rate, convert, total, written, contradicts, days, cents };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakMoney = API;
})(typeof window !== 'undefined' ? window : globalThis);

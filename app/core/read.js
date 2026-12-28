/* Arnak · numbers and dates as people, banks and Sheets write them → a number or 'YYYY-MM-DD'. Pure functions.
   What can't be read for certain is null (a number) or '' (a date): never 0, never a guess. */
(function (root) {
  'use strict';
  /* '(1,234.50)', '1.234,56 €', '−50', "CHF 1'234.50". o.decimal: ',' or '.', for the one case the text can't settle: 1.234 */
  const USUAL = /^(?!-.*-)(-?)(?:(\d+(?:\.\d+)?)|[₪$€£]-?((?:[1-9]\d{0,2}(?:,\d{3})+|\d+)(?:\.\d+)?))$/;
  function number(v, o) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    /* most cells: digits, a point, perhaps a currency sign and thousands. The same answer as below, without the search for everything else */
    if (typeof v === 'string' && !(o && o.decimal === ',')) { const q = USUAL.exec(v); if (q) return Number(q[2] || q[3].replace(/,/g, '')) * (q[1] || q[0].includes('-') ? -1 : 1) || 0; }
    let s = String(v == null ? '' : v).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\u2010-\u2015\u2212\ufe58\ufe63\uff0d]/g, '-').trim();
    if (!/\d/.test(s) || /^#/.test(s) || /\b(cr|dr)\b/i.test(s)) return null;          // CR and DR mean in and out on one statement, and the opposite on another
    if (/^[-+]?\d*\.?\d+e[-+]?\d+$/i.test(s)) return Number(s);
    if (/\d\s?(k|m|b|t|mn|mm|bn|tn|mln|mio|mrd|thousand|million|billion|אלף|אלפים|מיליון|מיליארד)(?!\p{L})/iu.test(s) || /\d[oOlI]+(?=[\d.,]|$)/.test(s)) return null;          // 1.2M is not 1.2, and 1oo is not 1
    /* a number in brackets is below zero, wherever its currency or % stands: ($5), $(5), (5) USD, (5)%, <5>. A minus as well says the same once more. Other words around it, one bracket, or a plus: not certain */
    let neg = false; const w = /^([^()<>\d]*)([(<])([^()<>]*\d[^()<>]*)([)>])([^()<>\d]*)$/.exec(s);
    if (w) { if ((w[2] === '(') !== (w[4] === ')') || /\+/.test(s) || /\p{L}{4,}/u.test(w[1] + ' ' + w[5]) || (s.match(/-/g) || []).length > 1) return null; neg = true; s = (w[1] + ' ' + w[3] + ' ' + w[5]).replace('-', ' ').trim(); }
    else { s = s.replace(/\([^()\d]*\)/g, ' ').trim(); if (/[()<>[\]{}]/.test(s)) return null; }
    s = s.replace(/(\p{L})\.(?=\d)/gu, '$1 ').replace(/[.,]?-+$/, (m) => (/[.,]/.test(m) ? '' : m)).replace(/(\p{L})-(?=\p{L})/gu, '$1 ');          // Rs.500, CHF 50.- and bi-weekly: neither a decimal point nor a minus
    s = s.replace(/[^\d.,\-+'’ /:\u00a0\u202f\u2009]/g, ' ').trim();                        // signs and names of currencies, %
    if (/^[-+]/.test(s) || /-$/.test(s)) { if (/^-|-$/.test(s)) neg = true; s = s.replace(/^[-+]|-$/g, '').trim(); }
    if (/^-/.test(s)) return null;
    s = s.replace(/^[.,]\s|\s[.,]$|(?<=\d)[.,]$/g, '').trim().replace(/(?<=\d)[ '’\u00a0\u202f\u2009](?=\d{3}(?:\D|$))/g, '');
    if (!/^[\d.,]+$/.test(s)) return null;
    const dots = s.split('.').length - 1, commas = s.split(',').length - 1; let mark = '';
    if (dots && commas) { mark = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ','; if ((mark === '.' ? dots : commas) > 1) return null; }
    else if (dots + commas === 1) { const c = dots ? '.' : ',', [a, b] = s.split(c), grouped = b.length === 3 && /^[1-9]\d{0,2}$/.test(a); mark = !grouped ? c : (o && o.decimal) ? (o.decimal === c ? c : '') : c === '.' ? '.' : ''; }
    const [whole, part = ''] = mark ? s.split(mark) : [s], groups = whole.split(/[.,]/);
    /* groups of three; Indian grouping (1,00,000) has pairs before the last three */
    if (groups.length > 1 && !(groups[0].length >= 1 && groups[0].length <= 3 && groups.at(-1).length === 3 && (groups.slice(1).every((g) => g.length === 3) || (groups[0].length <= 2 && groups.slice(1, -1).every((g) => g.length === 2))))) return null;
    const n = Number((groups.join('') || '0') + '.' + (part || '0')); return Number.isFinite(n) ? (neg && n ? -n : n) : null;
  }
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const two = (n) => (n < 10 ? '0' + n : '' + n), real = (y, m, d) => { y = +y; m = +m; d = +d; if (y < 100) y += 2000; return y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= (m === 2 ? (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31) ? y + '-' + two(m) + '-' + two(d) : ''; };
  const slashed = (s) => /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4}|\d{2})(?:[ T,].*)?$/.exec(s);
  /* order: 'DMY', 'MDY' or '' when nobody said. 03/04/2026 without an order is not a date anyone can be sure of */
  function date(v, order) {
    const s = String(v == null ? '' : v).replace(/[\u200e\u200f]/g, '').trim(); let m;
    if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/.exec(s)) || (m = /^((?:19|20)\d\d)(\d\d)(\d\d)$/.exec(s))) return real(m[1], m[2], m[3]);
    if ((m = /^(\d{1,2})[ \-]([a-z]{3})[a-z]*\.?[ \-,]+(\d{4}|\d{2})\b/i.exec(s)) && MONTHS.includes(m[2].toLowerCase())) return real(m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, m[1]);
    if ((m = /^([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})\b/i.exec(s)) && MONTHS.includes(m[1].toLowerCase())) return real(m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, m[2]);
    if (!(m = slashed(s))) return '';
    if (order === 'MDY') return real(m[3], m[1], m[2]); if (order === 'DMY') return real(m[3], m[2], m[1]);
    const a = real(m[3], m[1], m[2]), b = real(m[3], m[2], m[1]); return a && b && a !== b ? '' : a || b;
  }
  /* the order of a whole column: a row that can be read one way only decides for the others */
  function order(list) {
    let md = false, dm = false, iso = false;
    for (const v of list) { const s = String(v == null ? '' : v).trim(), m = slashed(s); if (/^\d{4}[-/.]/.test(s)) iso = true; if (!m) continue; if (+m[1] > 12) dm = true; if (+m[2] > 12) md = true; }
    return md && dm ? '' : md ? 'MDY' : dm ? 'DMY' : iso ? 'YMD' : '';
  }
  /* the decimal mark of a whole column: ',' '.' or '' when no row shows it, or rows disagree */
  function decimal(list) {
    const seen = new Set();
    for (const v of list) { const s = String(v == null ? '' : v), d = s.lastIndexOf('.'), c = s.lastIndexOf(','); if (d < 0 && c < 0) continue; if (d >= 0 && c >= 0) { seen.add(d > c ? '.' : ','); continue; } const k = d >= 0 ? '.' : ',', p = s.split(k), tail = p.at(-1).replace(/\D/g, ''); if (p.length > 2) seen.add(k === '.' ? ',' : '.'); else if (tail.length !== 3) seen.add(k); }
    return seen.size === 1 ? [...seen][0] : '';
  }
  const API = { number, date, order, decimal };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakRead = API;
})(typeof window !== 'undefined' ? window : globalThis);

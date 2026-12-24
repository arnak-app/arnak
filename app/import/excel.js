/* Arnak · import, before step 1: an Excel file (.xlsx) → its sheets as text, so that everything after it is the same as for a CSV file. No page, no storage, no network, no library.
   A cell is taken as it is stored: a number stays a number, a date becomes 2026-12-24. Row 7 of the sheet is line 7 of the text. What can't be read for certain isn't guessed: a formula without a result, and an error, stay visible as such.
   An old file (.xls), a locked one or a damaged one can't be read here: { error: 'excel' } */
(function (root) {
  'use strict';
  const MOST = 60e6, ROWS = 100000, COLS = 200, NO = () => { throw new Error('excel'); };          // a file that unpacks to more than this isn't a statement
  const is = (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4;
  /* the files inside, from the list at the end of the zip */
  function list(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = b.length - 22; while (e >= 0 && e > b.length - 65558 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0 || v.getUint32(e, true) !== 0x06054b50) NO();
    const out = new Map(), n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true); if (n === 0xffff || p === 0xffffffff) NO();
    for (let i = 0; i < n; i++) { if (v.getUint32(p, true) !== 0x02014b50) NO(); const l = v.getUint16(p + 28, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + l)); out.set(name.replace(/\\/g, '/').replace(/^\//, '').toLowerCase(), { flags: v.getUint16(p + 8, true), how: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) }); p += 46 + l + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
    return out;
  }
  async function unpack(b, f, left) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength); if (f.flags & 1 || v.getUint32(f.at, true) !== 0x04034b50) NO(); const from = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = b.subarray(from, from + f.size); if (raw.length !== f.size) NO();
    let got; if (f.how === 0) got = raw; else if (f.how === 8) { const r = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > left.n) { r.cancel().catch(() => 0); NO(); } parts.push(value); } got = new Uint8Array(n); let k = 0; for (const x of parts) { got.set(x, k); k += x.length; } } else NO();
    left.n -= got.length; if (left.n < 0) NO(); const s = new TextDecoder(got[0] === 0xff && got[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(got); return s.replace(/<!--[\s\S]*?-->/g, '').replace(/<(\/?)[\w.-]+:(?=[\w.-]+[\s/>])/g, '<$1');          // <x:row> is <row>
  }
  const plain = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>|&(#x[\da-f]+|#\d+|\w+);/gi, (m, c, e) => (c != null ? c : e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e] || m)).replace(/_x([\dA-F]{4})_/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
  const attr = (tag, k) => { const m = new RegExp('\\s(?:[\\w.-]+:)?' + k + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')').exec(tag); return m ? plain(m[1] ?? m[2]) : ''; }, tags = (x, n) => x.match(new RegExp('<' + n + '(?=[\\s/>])[^>]*>', 'g')) || [];
  /* the words of a text cell; how to pronounce them (rPh) isn't part of them */
  const words = (x) => [...x.replace(/<rPh[\s>][\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => plain(m[1])).join('');
  /* 'date', 'time' or '' for a number format */
  function kind(id, code) { if (code == null) return (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58) ? 'date' : (id >= 18 && id <= 21) || (id >= 45 && id <= 47) ? 'time' : ''; const c = code.split(';')[0].replace(/"[^"]*"|\\.|_.|\*./g, '').replace(/\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, ''); return /general/i.test(c) || /[#?]|0(?!0*$)/.test(c.replace(/s\.0+/gi, 's')) ? '' : /[yd]/i.test(c) || /m{3}/i.test(c) ? 'date' : /[hs]/i.test(c) ? 'time' : ''; }
  const two = (n) => String(n).padStart(2, '0');
  /* a day is counted from 1900 (with a 29 February 1900 that never was) or, in some files from a Mac, from 1904 */
  function day(n, k, mac) { const s = Math.round((n - Math.floor(n)) * 86400), time = two(Math.floor(s / 3600) % 24) + ':' + two(Math.floor(s / 60) % 60); if (k === 'time' && n < 1) return time; let d = Math.floor(n) + (s === 86400 ? 1 : 0); if (n < 0 || d > 200000 || (!mac && d === 60)) return ''; if (mac) d += 1462; else if (d < 60) d++; const t = new Date(Date.UTC(1899, 11, 30) + d * 864e5); return t.getUTCFullYear() + '-' + two(t.getUTCMonth() + 1) + '-' + two(t.getUTCDate()) + (s && s !== 86400 ? ' ' + time : ''); }
  /* the shortest writing of the stored number: 0.1 + 0.2 is stored as 0.30000000000000004. Three decimals get a 0 behind them, because 1.234 could also be read as 1,234 */
  function number(v) { const n = Number(v); if (v.trim() === '' || !Number.isFinite(n)) return null; let s = String(+n.toPrecision(15)); if (/e/.test(s)) s = Math.abs(n) < 1 ? n.toFixed(12).replace(/\.?0+$/, '') : String(BigInt(Math.round(n))); return /\.\d{3}$/.test(s) ? s + '0' : s; }
  const column = (r) => { let n = 0; for (const c of r) { const k = c.charCodeAt(0) - 64; if (k < 1 || k > 26) break; n = n * 26 + k; } return n - 1; }, quoted = (s) => '"' + s.replace(/\s+/g, ' ').trim().replace(/"/g, '""') + '"';
  function sheet(x, shared, styles, mac) {
    const rows = []; let r = 0, width = 0, filled = 0;
    for (const m of x.matchAll(/<row(?=[\s/>])((?:"[^"]*"|'[^']*'|[^>"'])*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      r = +attr(' ' + m[1], 'r') || r + 1; if (r > ROWS) NO(); const cells = []; let c = -1;
      for (const q of (m[2] || '').matchAll(/<c(?=[\s/>])((?:"[^"]*"|'[^']*'|[^>"'])*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const a = ' ' + q[1], at = attr(a, 'r'), t = attr(a, 't') || 'n', body = q[2] || '', v = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(body); c = at ? column(at.toUpperCase()) : c + 1; if (c < 0 || c >= COLS) { if (c < 0 || body) NO(); continue; } let s = '';
        if (t === 'inlineStr') s = words(body); else if (!v) s = /<f[\s/>]/.test(body) ? '#?' : ''; else if (t === 's') { s = shared[+v[1]]; if (s == null) NO(); } else if (t === 'n' && !v[1].trim()) s = /<f[\s/>]/.test(body) ? '#?' : ''; else if (t === 'n') { const k = styles[+attr(a, 's') || 0], n = Number(v[1]); s = k && Number.isFinite(n) ? day(n, k, mac) || '#?' : number(v[1]) ?? plain(v[1]); } else if (t === 'd') s = plain(v[1]).replace(/T00:00(:00(\.0+)?)?Z?$/, ''); else s = plain(v[1]);
        s = String(s).replace(/\s+/g, ' ').trim(); if (s) { cells[c] = s; width = Math.max(width, c + 1); }
      }
      if (cells.length) { rows[r - 1] = cells; filled++; }
    }
    return { rows: filled, width, text: Array.from(rows, (l) => (l ? Array.from({ length: width }, (_, i) => quoted(l[i] || '')).join('\t') : '')).join('\n') + '\n' };
  }
  /* → { sheets: [{ name, rows, text }] }, only sheets the owner can see and that hold a table, or { error } */
  async function read(bytes) {
    try {
      const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); if (!is(b)) NO(); const files = list(b), left = { n: MOST }, get = async (n) => { const f = files.get(n.toLowerCase()); return f ? unpack(b, f, left) : ''; };
      const top = await get('_rels/.rels'), main = tags(top, 'Relationship').find((t) => /\/officeDocument$/.test(attr(t, 'Type'))), book = (main ? attr(main, 'Target') : 'xl/workbook.xml').replace(/^\//, ''), dir = book.slice(0, book.lastIndexOf('/') + 1), w = await get(book); if (!/<workbook[\s>]/.test(w)) NO();
      const path = (t) => { if (t[0] === '/') return t.slice(1); const l = []; for (const p of (dir + t).split('/')) if (p === '..') l.pop(); else if (p !== '.') l.push(p); return l.join('/'); }, links = tags(await get(dir + '_rels/' + book.slice(dir.length) + '.rels'), 'Relationship').map((t) => ({ id: attr(t, 'Id'), type: attr(t, 'Type').split('/').pop(), to: path(attr(t, 'Target')) })), of = (type) => { const l = links.find((k) => k.type === type); return l ? get(l.to) : ''; };
      const shared = [...(await of('sharedStrings')).matchAll(/<si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => words(m[1] || '')), st = await of('styles'), own = new Map(tags(st, 'numFmt').map((t) => [+attr(t, 'numFmtId'), attr(t, 'formatCode')])), xfs = /<cellXfs[\s>][\s\S]*?<\/cellXfs>/.exec(st), styles = xfs ? tags(xfs[0], 'xf').map((t) => { const i = +attr(t, 'numFmtId') || 0; return kind(i, own.get(i)); }) : [];
      const mac = tags(w, 'workbookPr').some((t) => /^(1|true)$/.test(attr(t, 'date1904'))), out = []; let any = false;
      for (const t of tags(w, 'sheet')) { const l = links.find((k) => k.id === attr(t, 'id')); if (!l || l.type !== 'worksheet' || /hidden/i.test(attr(t, 'state'))) continue; const x = await get(l.to); if (!/<worksheet[\s>]/.test(x)) NO(); const s = sheet(x, shared, styles, mac); if (s.rows) any = true; if (s.rows > 1 && s.width > 1) out.push({ name: attr(t, 'name'), rows: s.rows, text: s.text }); }
      return out.length ? { sheets: out } : { error: any ? 'table' : 'empty' };
    } catch (e) { return { error: 'excel' }; }
  }
  const API = { is, read, kind, day, number };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakImportExcel = API;
})(typeof window !== 'undefined' ? window : globalThis);

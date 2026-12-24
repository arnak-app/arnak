/* Arnak · import, step 1: a file's bytes → its lines and cells. Pure functions: no page, no storage, no network.
   Nothing is repaired in silence. A line that can't be split for certain is kept and marked broken, and the lines after it are still read. */
(function (root) {
  'use strict';
  const starts = (b, ...x) => x.every((v, i) => b[i] === v);
  /* hebrew: what an old file without Unicode is taken for */
  function decode(bytes, o) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); if (starts(b, 0x50, 0x4b, 3, 4) || starts(b, 0xd0, 0xcf, 0x11, 0xe0)) return { error: 'excel' }; if (starts(b, 0x25, 0x50, 0x44, 0x46)) return { error: 'pdf' };
    const as = (n, fatal) => new TextDecoder(n, { fatal: !!fatal }).decode(b); let text;
    if (starts(b, 0xff, 0xfe)) text = as('utf-16le'); else if (starts(b, 0xfe, 0xff)) text = as('utf-16be'); else { if (b.subarray(0, 4000).includes(0)) return { error: 'binary' }; try { text = as('utf-8', true); } catch (e) { text = as(o && o.hebrew ? 'windows-1255' : 'windows-1252'); } }
    return check(text);
  }
  /* pasted text takes the same way */
  function check(text) { const t = String(text || '').replace(/^\ufeff/, ''); return !t.trim() ? { error: 'empty' } : /^\s*(<!doctype|<html|<\?xml|<table)/i.test(t) ? { error: 'page' } : { text: t }; }

  /* one pass with one separator → [{ line, cells, broken }] */
  function split(text, sep) {
    const out = []; let i = 0, line = 1; const N = text.length;
    while (i < N) {
      const from = i, first = line, cells = []; let broken = '', done = false;
      while (!done) {
        let j = i; while (text[j] === ' ') j++; let cell;
        if (text[j] === '"') {
          let k = j + 1, v = '', nl = 0, closed = false; while (k < N && nl <= 20) { const c = text[k]; if (c === '"') { if (text[k + 1] === '"') { v += '"'; k += 2; continue; } closed = true; k++; break; } if (c === '\n') nl++; v += c; k++; }
          while (text[k] === ' ') k++; if (!closed || (k < N && text[k] !== sep && text[k] !== '\n' && text[k] !== '\r')) { broken = 'quote'; break; } cell = v; i = k; line += nl;
        } else { let k = i; while (k < N && text[k] !== sep && text[k] !== '\n' && text[k] !== '\r') k++; cell = text.slice(i, k); i = k; }
        cells.push(cell.replace(/[\u200e\u200f\ufeff]/g, '').replace(/\s+/g, ' ').trim());
        if (text[i] === sep) { i++; continue; } if (text[i] === '\r') i++; if (text[i] === '\n') i++; line++; done = true;
      }
      /* a quote that never closes: only its own line is lost to reading, not the rest of the file */
      if (broken) { const e = text.indexOf('\n', from), stop = e < 0 ? N : e; out.push({ line: first, cells: [text.slice(from, stop).trim()], broken }); i = stop + 1; line = first + 1; continue; }
      if (cells.some((c) => c !== '')) out.push({ line: first, cells });
    }
    return out;
  }
  const usual = (lines) => { const n = {}; for (const l of lines) if (!l.broken) n[l.cells.length] = (n[l.cells.length] || 0) + 1; const w = Object.keys(n).sort((a, b) => n[b] * (b - 1) - n[a] * (a - 1))[0]; return w ? { width: +w, n: n[w] } : { width: 0, n: 0 }; };
  /* the separator that cuts most lines into the same number of cells */
  function parse(text) {
    const t = String(text).replace(/^\ufeff/, '').replace(/\r(?!\n)/g, '\n'), sample = t.slice(0, 60000); let best = ',', top = 0;
    for (const s of [',', ';', '\t', '|']) { const u = usual(split(sample, s)), score = u.n * (u.width - 1); if (score > top) { top = score; best = s; } }
    const lines = split(t, best); return { separator: best, lines, width: usual(lines).width, signature: hash(t.trim()) };
  }
  /* a short, steady code for a text. Not a secret and not a proof: it only tells equal from different */
  function hash(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
  const API = { decode, check, parse, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakImportFile = API;
})(typeof window !== 'undefined' ? window : globalThis);

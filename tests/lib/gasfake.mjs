// A small fake of the Google Apps Script services, enough to run apps-script/*.gs end to end on synthetic sheets.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import crypto from 'node:crypto';
import { ROOT } from './build.mjs';
const colN = (s) => s.split('').reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
export function makeEnv({ sheets, now = '2026-12-21T10:00:00Z', failAfterWrites = Infinity, lockFree = true, files = {}, maxCols = {}, props = {} }) {
  let writes = 0; const log = [], triggers = [];
  const hit = () => { if (++writes > failAfterWrites) throw new Error('INTERRUPTED (test)'); };
  const disp = (v) => (v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).replace(/^'/, ''));
  function sheet(name) {
    const d = sheets[name];
    const grow = (r, c) => { while (d.length < r) d.push([]); d.forEach((row) => { while (row.length < c) row.push(''); }); };
    /* a real tab has a fixed width: asking for a column past its edge is an error until columns are inserted */
    const range = (r, c, nr, nc) => { if (maxCols[name] && c + nc - 1 > maxCols[name]) throw new Error('The coordinates of the range are outside the dimensions of the sheet.'); return ({
      getValues: () => { grow(r + nr - 1, c + nc - 1); return d.slice(r - 1, r - 1 + nr).map((x) => x.slice(c - 1, c - 1 + nc)); },
      getDisplayValues: () => { grow(r + nr - 1, c + nc - 1); return d.slice(r - 1, r - 1 + nr).map((x) => x.slice(c - 1, c - 1 + nc).map(disp)); },
      setValues: (v) => { hit(); grow(r + v.length - 1, c + v[0].length - 1); v.forEach((row, i) => row.forEach((x, j) => { d[r - 1 + i][c - 1 + j] = x; })); log.push(['set', name, r, c]); },
      setValue: (x) => { hit(); grow(r, c); d[r - 1][c - 1] = x; log.push(['set', name, r, c]); },
      getFormulas: () => { grow(r + nr - 1, c + nc - 1); return d.slice(r - 1, r - 1 + nr).map((x) => x.slice(c - 1, c - 1 + nc).map((v) => (typeof v === 'string' && v[0] === '=' ? v : ''))); },
      setNumberFormat() { return this; },
    }); };
    return {
      getName: () => name,
      getMaxColumns: () => maxCols[name] || Math.max(26, ...d.map((x) => x.length)), getMaxRows: () => Math.max(1000, d.length),
      insertColumnsAfter: (at, n) => { hit(); if (maxCols[name]) maxCols[name] += n; }, insertRowsAfter: () => { hit(); },
      getRange(a, b, nr = 1, nc = 1) {
        if (typeof a === 'string') { const m = /^([A-Z]+)(\d*):([A-Z]+)(\d*)$/.exec(a); const c1 = colN(m[1]), c2 = colN(m[3]); const r1 = +m[2] || 1, r2 = +m[4] || Math.max(d.length, 1); return range(r1, c1, r2 - r1 + 1, c2 - c1 + 1); }
        return range(a, b, nr, nc);
      },
      getDataRange: () => range(1, 1, Math.max(d.length, 1), Math.max(1, ...d.map((x) => x.length))),
      getLastRow: () => { for (let i = d.length - 1; i >= 0; i--) if (d[i].some((x) => x !== '' && x != null)) return i + 1; return 0; },
      getLastColumn: () => Math.max(0, ...d.map((r) => { let n = r.length; while (n && (r[n - 1] === '' || r[n - 1] == null)) n--; return n; })),
      clearContents: () => { hit(); d.length = 0; }, deleteRow: (r) => { hit(); d.splice(r - 1, 1); },
    };
  }
  const ss = { getId: () => 'PROD', getSheetByName: (n) => (sheets[n] ? sheet(n) : null), insertSheet: (n) => { sheets[n] = []; return sheet(n); }, getSheets: () => Object.keys(sheets).map(sheet) };
  const fmt = (dt, tz, pat) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(dt).map((x) => [x.type, x.value]));
    return pat.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second).replace(/'T'/, 'T'); };
  const RealDate = Date;
  const ctx = {
    SpreadsheetApp: { getActive: () => ss, openById: (id) => (files[id] && files[id].ss) || null },
    Utilities: { formatDate: fmt, computeDigest: (a, s) => [...crypto.createHash('sha256').update(String(s), 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)), DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' } },
    LockService: { getScriptLock: () => ({ tryLock: () => (typeof lockFree === 'function' ? lockFree() : lockFree), releaseLock() {} }) },
    ScriptApp: { getProjectTriggers: () => triggers.map((h) => ({ getHandlerFunction: () => h })), deleteTrigger: (t) => { const i = triggers.indexOf(t.getHandlerFunction()); if (i >= 0) triggers.splice(i, 1); }, newTrigger: (h) => { const b = new Proxy({}, { get: (_, k) => (k === 'create' ? () => { triggers.push(h); } : () => b) }); return b; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; } }) }, Logger: { log() {} },
    Math, Number, String, isFinite, Object, Array, RegExp, Error, JSON, console,
    Date: class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static parse(s) { return RealDate.parse(s); } static UTC(...a) { return RealDate.UTC(...a); } },
  };
  vm.createContext(ctx);
  return { ctx, ss, log, triggers, props, load: (f) => vm.runInContext(fs.readFileSync(path.join(ROOT, 'apps-script', f), 'utf8'), ctx), writes: () => writes };
}

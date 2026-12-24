// Runs apps-script/snapshot.gs against the synthetic fixtures with a fake SpreadsheetApp (no Google access at all).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT } from './build.mjs';
const CODE = fs.readFileSync(path.join(ROOT, 'apps-script', 'snapshot.gs'), 'utf8');
function fakeSheet(name, rows) {
  const data = rows.map((r) => r.slice());
  const pad = () => { const w = Math.max(9, ...data.map((r) => r.length)); data.forEach((r) => { while (r.length < w) r.push(''); }); };
  return {
    data,
    getDataRange: () => ({ getDisplayValues: () => data.map((r) => r.map((c) => (c == null ? '' : String(c)))) }),
    getLastRow: () => data.length,
    getRange(row, col, nr = 1, nc = 1) {
      return {
        getDisplayValues: () => data.slice(row - 1, row - 1 + nr).map((r) => r.slice(col - 1, col - 1 + nc).map((c) => (c == null ? '' : String(c)))),
        setValues: (vals) => { vals.forEach((v, i) => { while (data.length < row + i) data.push([]); const r = data[row - 1 + i]; v.forEach((c, j) => { r[col - 1 + j] = c; }); }); pad(); },
        setValue: (v) => { while (data.length < row) data.push([]); data[row - 1][col - 1] = v; pad(); },
      };
    },
  };
}
export function runSnapshot(fix, isoNow, existing) {
  const sheets = {};
  for (const [k, v] of Object.entries(fix.tabs)) sheets[k] = fakeSheet(k, v);
  sheets['Net worth history'] = existing || fakeSheet('Net worth history', [['Snapshot date', 'Taken at', 'Component', 'Group', 'Value (₪)', 'Status', 'As of', 'Source', 'Note']]);
  if (!sheets.Health) sheets.Health = fakeSheet('Health', [['Key', 'Name', 'Last attempt', 'Last finished', 'Last success', 'Status', 'Error', 'Expected every (hours)', 'Note'], ['nw_snapshot', 'Net worth snapshot', '', '', '', '', '', '26', '']]);
  const fmt = (d, tz, pattern) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
    return pattern.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); };
  const ctx = {
    SpreadsheetApp: { getActive: () => ({ getSheetByName: (n) => sheets[n] || null }) },
    Utilities: { formatDate: fmt }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    ScriptApp: {}, Date: class extends Date { constructor(...a) { super(...(a.length ? a : [isoNow])); } static UTC(...a) { return Date.UTC(...a); } },
    String, Number, Math, isFinite, Object, Error,
  };
  vm.createContext(ctx); vm.runInContext(CODE, ctx);
  ctx.snapshotNetWorth();
  return { out: sheets['Net worth history'], health: sheets.Health.data.find((r) => r[0] === 'nw_snapshot') };
}

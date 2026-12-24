// Loads apps-script/sms-log.gs into node (no Google services needed for the pure logic).
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { ROOT } from './build.mjs';
export function loadSmsLog() {
  const ctx = { Utilities: { formatDate: (d) => d.toISOString().slice(0, 19) }, Date, Math, Number, String, isFinite, Object, Array, RegExp };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'apps-script', 'sms-log.gs'), 'utf8'), ctx); return ctx;
}

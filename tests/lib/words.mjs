// The calculation files used on their own, without a page, still name things: this gives them the Hebrew texts.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { ROOT } from './build.mjs';
const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'app', 'text', 'he.js'), 'utf8'), Object.assign(box, { ARNAK_TEXT: undefined }));
const he = box.window.ARNAK_TEXT.he; globalThis.$t = (k, v) => String(he[k] ?? k).replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (a, n, one, many) => (one === undefined ? v[n] : String(v[n]) === '1' ? one : many));

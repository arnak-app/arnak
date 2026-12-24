// Makes the pictures of the iPhone steps in docs/iphone-shortcut.md from real screenshots (iOS 27, 1206 x 2622): node tools/shortcut-pictures.mjs FOLDER   (needs the tests' Playwright)
// The screenshots themselves stay out of the repository. The status bar is cut off, personal things are covered with a solid color, and the new files hold no details of the phone. Look at every picture before it goes public.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), { chromium } = createRequire(path.join(ROOT, 'tests', 'x.js'))('playwright'), FROM = process.argv[2];
if (!FROM) { console.log('Name the folder with the screenshots.'); process.exit(1); }
const TOP = 172, W = 1206, H = 2622, SCALE = 300 / W, tile = (col, row, color) => [48 + col * 570, 676 + row * 369, 540, 338, color, 74];
/* the Form's own link, and the number of its field */
const form = (link, field) => [[88, link, 1010, 184, '#2b333c', 0], ...(field ? [[322, field, 166, 74, '#2c2c2e', 0]] : [])];
/* one picture: screens side by side. mark: [number, x, y, width, height, corner, number's place: 1 = under it, 2 = left of it]; cover: [x, y, width, height, color, corner], all in the screenshot's own points */
const PICTURES = [
  [{ shot: 6485, mark: [[1, 500, 2316, 206, 206, 103]], cover: [tile(0, 0, '#ecc93a'), tile(1, 0, '#f0a552'), tile(0, 1, '#5cc75f'), tile(1, 1, '#4590f5'), tile(0, 2, '#bba384'), tile(1, 2, '#bba384'), tile(0, 3, '#bba384'), tile(1, 3, '#bba384')] },
    { shot: 6486, mark: [[2, 960, 184, 188, 136, 68, 1]], cover: [[20, 1650, 1166, 126, '#2a2a2a', 30]] }],
  [{ shot: 6487, mark: [[1, 72, 1520, 418, 124, 62]] }, { shot: 6489, mark: [[2, 58, 1620, 1090, 186, 80]] }],
  [{ shot: 6490, mark: [[1, 304, 530, 92, 92, 46, 1]] }, { shot: 6491, mark: [[2, 30, 934, 1146, 128, 40], [3, 116, 2236, 970, 142, 70]] }],
  [{ shot: 6502, mark: [[1, 60, 838, 1090, 482, 30], [2, 524, 1226, 96, 96, 48, 1], [3, 956, 1376, 174, 110, 40, 2], [4, 956, 1642, 174, 110, 40, 2]], cover: form(1040, 1792) }],
  [{ shot: 6502, mark: [[1, 180, 1778, 316, 104, 30, 1], [2, 524, 1778, 480, 104, 30, 1]], cover: form(1040, 1792) }, { shot: 6503, mark: [[3, 74, 1544, 400, 112, 56]], cover: form(538, 1292) }],
  [{ shot: 6504, mark: [[1, 416, 1346, 376, 110, 40]], cover: form(1730, 0) }, { shot: 6507, mark: [[2, 524, 1850, 486, 106, 30, 1]], cover: form(1114, 1866) }]
];
const css = `body{margin:0}.pic{display:inline-flex;gap:24px;padding:22px;background:#e3e7ef;border-radius:14px}.screen{position:relative;width:300px;height:${(H - TOP) * SCALE}px;border-radius:26px;overflow:hidden;background:#000}.in{position:absolute;left:0;top:${-TOP * SCALE}px;width:${W}px;height:${H}px;transform:scale(${SCALE});transform-origin:0 0}.in img{position:absolute;inset:0;width:${W}px;height:${H}px}.in div,.in i{position:absolute}.mark{border:13px solid #ff6b1a;box-shadow:0 0 0 5px #0006}.in i{width:96px;height:96px;border-radius:50%;background:#ff6b1a;color:#fff;font:700 56px/96px Arial,"Liberation Sans",sans-serif;text-align:center}`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 760, height: 700 }, deviceScaleFactor: 2 }), box = (x, y, w, h, r) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${r}px`;
for (const [i, screens] of PICTURES.entries()) {
  await p.setContent(`<style>${css}</style><div class="pic">${screens.map((s) => `<div class="screen"><div class="in"><img src="data:image/png;base64,${fs.readFileSync(path.join(FROM, s.shot + '.png')).toString('base64')}">${(s.cover || []).map(([x, y, w, h, c, r]) => `<div style="${box(x, y, w, h, r)};background:${c}"></div>`).join('')}${s.mark.map(([n, x, y, w, h, r, under]) => `<div class="mark" style="${box(x - 18, y - 18, w + 36, h + 36, r + 18)};box-sizing:border-box"></div><i style="left:${under === 2 ? x - 130 : Math.min(x + w - 30, W - 110)}px;top:${under === 2 ? y + h / 2 - 48 : under ? y + h - 20 : y - 70}px">${n}</i>`).join('')}</div></div>`).join('')}</div>`);
  await p.locator('.pic').screenshot({ path: path.join(ROOT, 'docs', 'images', 'shortcuts', (i + 1) + '.png'), omitBackground: true });
}
await b.close();

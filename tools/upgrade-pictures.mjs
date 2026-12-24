// Logos, fonts and pictures an owner's AI put inside the code: finds what the release never had and gives them back as files for the personal folder, where no upgrade touches them.
// It reads the code as text and never runs it. Used by upgrade-stage.mjs.
const TYPE = { 'svg+xml': 'svg', jpeg: 'jpg', 'x-icon': 'ico' }, PAIR = /(\w+):\s*(?:'([^']*)'|"([^"]*)"|(\w+)\.(\w+))/g;
const safe = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'picture', attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const bytes = (url) => { const i = url.indexOf(','), h = url.slice(0, i), d = url.slice(i + 1); return /;base64$/i.test(h) ? Buffer.from(d, 'base64') : Buffer.from(decodeURIComponent(d)); };
/* a drawing in the code → an svg of the whole tile. A drawing that doesn't fill its tile takes 54% of it, as on the screen */
function tile(shapes, bg, box, full) {
  const [x, y, w, h] = box.split(/\s+/).map(Number), W = full ? w : w / 0.54, H = full ? h : h / 0.54, X = x - (W - w) / 2, Y = y - (H - h) / 2, n = (v) => +v.toFixed(3), at = [X, Y, W, H].map(n);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${at.join(' ')}">${bg ? `<rect x="${at[0]}" y="${at[1]}" width="${at[2]}" height="${at[3]}" fill="${attr(bg)}"/>` : ''}${shapes.map((s) => `<${s.c || 'path'}${Object.entries(s).filter(([k]) => k !== 'c').map(([k, v]) => ` ${k}="${attr(v)}"`).join('')}/>`).join('')}</svg>`);
}
/* texts: [name, installed text]. had: everything the original release said. → { logo, holdings, shops, files: [[name, bytes]], fonts: [css], loose: [[file, what]] } */
export function pictures(texts, had) {
  const R = { logo: '', holdings: {}, shops: {}, files: [], fonts: [], loose: [] }, used = new Set(), keep = (key, ext, data) => { let n = safe(key), i = 2; while (used.has(n + '.' + ext)) n = safe(key) + '-' + i++; n += '.' + ext; used.add(n); R.files.push([n, data]); return n; };
  for (const [file, t] of texts) {
    const inFont = []; for (const [face] of t.matchAll(/@font-face\s*\{[^}]*\}/g)) if (!had.includes(face)) inFont.push(face); R.fonts.push(...inFont.map((face) => [file, face]));
    for (const m of t.matchAll(/data:image\/([\w+.-]+)[;,]/g)) {
      const open = t[m.index - 1], end = open === '(' ? ')' : /["'`]/.test(open) ? open : '', to = end ? t.indexOf(end, m.index) : -1; if (to < 0) continue; const url = t.slice(m.index, to); if (url.length < 150 || had.includes(url) || inFont.some((f) => f.includes(url.slice(0, 200)))) continue;
      const before = t.slice(Math.max(0, m.index - 400), m.index - 1), ext = TYPE[m[1]] || m[1]; let data; try { data = bytes(url); } catch { R.loose.push([file, 'a picture that could not be read']); continue; }
      let key = (/(?:^|[{,\s])(?:([\w$]+)|"([^"]+)"|'([^']+)')\s*:\s*$/.exec(before) || []).slice(1).find(Boolean), obj = '';
      if (key) { const names = [...t.slice(0, m.index).matchAll(/([\w$]+)\s*=\s*\{/g)]; obj = names.length ? names.at(-1)[1] : ''; } else { const a = /([\w$]+)(?:\.([\w$]+)|\[["']([^"']+)["']\])\s*=\s*$/.exec(before); if (a) { obj = a[1]; key = a[2] || a[3]; } }
      if (/flags/i.test(obj)) continue;          // the map's flags go to personal/maps.js
      if (key && /logo/i.test(obj) && key === key.toUpperCase()) R.holdings[key] = keep(key, ext, data);
      else if (key && !/^(src|image|photo|icon|background|url)$/i.test(key)) { const bg = new RegExp('\\(\\s*' + obj.replace(/\$/g, '\\$') + '\\.' + key.replace(/[^\w]/g, '\\$&') + "\\s*,\\s*'([^']+)'").exec(t), n = keep(key, ext, data); R.shops[key] = bg ? [n, bg[1]] : n; }
      else if (!R.logo && /class="mn-lo"[^>]*>\s*<img\b[^>]*$/.test(before)) R.logo = keep('logo', ext, data);
      else R.loose.push([file, 'a picture (' + ext + ', ' + Math.round(data.length / 1024) + ' KB)' + (key ? ' called ' + key : '')]);
    }
    /* drawings: case 'steam': path(P.steam, '#171A21') · svgLogo([{ fill, d }], null, { box }) · SI = {"zara":{"d","bg","fill"}} */
    const word = (o, k) => (new RegExp('[{,\\s]' + k + "\\s*:\\s*'([^']*)'").exec(t.slice(Math.max(0, t.search(new RegExp('\\b' + o + '\\s*=\\s*\\{'))))) || [])[1];
    for (const [line, key] of t.matchAll(/^[ \t]*case '([\w-]+)':.*$/gm)) {
      if (had.includes(line.trim()) || key in R.shops || !/\.(?:style|append|classList)\b|\bpath\(|\bimg\(/.test(line)) continue; const p = /\bpath\((\w+)\.(\w+),\s*'([^']+)'(?:,\s*'([^']+)')?\)/.exec(line), s = /svgLogo\(\[(.*?)\]\s*[,)]/.exec(line), bg = (/style\.background\s*=\s*'([^']+)'/.exec(line) || [])[1] || ''; let shapes = null;
      if (p) { const d = word(p[1], p[2]); if (d) shapes = [{ d, fill: p[4] || '#fff' }]; } else if (s) { shapes = [...s[1].matchAll(/\{([^{}]*)\}/g)].map(([, o]) => Object.fromEntries([...o.matchAll(PAIR)].map(([, k, a, b, x, y]) => [k, a ?? b ?? word(x, y)]))); if (!shapes.length || shapes.some((x) => Object.values(x).some((v) => v === undefined) || (!x.c || x.c === 'path') && !x.d || !/^(path|circle|rect|ellipse|polygon|line|g)$/.test(x.c || 'path'))) shapes = null; }
      if (shapes) R.shops[key] = keep(key, 'svg', tile(shapes, p ? p[3] : bg, (/box:\s*'([^']+)'/.exec(line) || [])[1] || '0 0 24 24', /classList\.add\('full'\)/.test(line))); else R.loose.push([file, 'the tile "' + key + '", letters or a drawing']);
    }
    for (const [, json] of t.matchAll(/=\s*(\{"[\w-]+":\s*\{"d":.*\});/g)) if (!had.includes(json)) { let o; try { o = JSON.parse(json); } catch { R.loose.push([file, 'a list of drawings']); continue; } for (const [k, v] of Object.entries(o)) if (v && typeof v.d === 'string' && !(k in R.shops)) R.shops[k] = keep(k, 'svg', tile([{ d: v.d, fill: v.fill || '#fff' }], v.bg || '#3A3B40', '0 0 24 24', false)); }
  }
  return R;
}
const q = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'", list = (o) => (Object.keys(o).length ? '{\n' + Object.entries(o).map(([k, v]) => `    ${q(k)}: ${Array.isArray(v) ? '[' + v.map(q).join(', ') + ']' : q(v)},`).join('\n') + '\n  }' : '{}');
export const write = (R, icon = '') => `/* This owner's own logos, taken out of the code of an earlier version at an upgrade. How it works: ../personal.example/pictures.js */\nwindow.ARNAK_PICTURES = {\n  logo: ${q(R.logo)},\n  icon: ${q(icon)},\n  holdings: ${list(R.holdings)},\n  shops: ${list(R.shops)},\n};\n`;

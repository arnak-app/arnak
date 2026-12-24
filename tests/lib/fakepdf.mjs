// Builds synthetic brokerage statements (invented numbers) as real PDF files in the same layout the importer reads:
// flate-compressed text blocks, one Latin font and one Identity-H Hebrew font with a ToUnicode map, Hebrew stored back to front.
import zlib from 'node:zlib';
const rev = (s) => [...s].reverse().join('');
export const he = (s) => rev(s).replace(/[A-Za-z0-9&][A-Za-z0-9&.,:/]*(?: [A-Za-z0-9&][A-Za-z0-9&.,:/]*)*/g, (w) => rev(w)).replace(/[()]/g, (c) => (c === '(' ? ')' : '('));
const num = (n) => { const a = Math.abs(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); return n < 0 ? '-' + a : a; };
export const dm = (iso, y4) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + (y4 ? iso.slice(0, 4) : iso.slice(2, 4));
export function pdf(cells) {
  const chars = [...new Set(cells.flatMap((c) => [...c.t]))], id = new Map(chars.map((c, i) => [c, i + 3])), hex = (n) => n.toString(16).padStart(4, '0');
  const body = 'q 0.6 0 0 0.6 0 0 cm\n' + cells.map((c) => {
    const latin = /^[\x20-\x7e]+$/.test(c.t);
    return 'BT\n' + c.x + ' ' + c.y + ' Td\n' + (latin ? '/R1 9 Tf\n[(' + c.t.replace(/[\\()]/g, '\\$&') + ')]TJ' : '/R2 9 Tf\n[<' + [...c.t].map((x) => hex(id.get(x))).join('') + '>]TJ') + '\nET';
  }).join('\n') + '\nQ';
  const cmap = 'begincmap\n' + chars.map((c) => '1 beginbfchar\n<' + hex(id.get(c)) + '> <' + hex(c.charCodeAt(0)) + '>\nendbfchar').join('\n') + '\nendcmap';
  const st = (s) => { const z = zlib.deflateSync(Buffer.from(s, 'latin1')); return ['<</Length ' + z.length + '/Filter/FlateDecode>>\nstream\n', z, '\nendstream']; };
  const objs = [['<</Type/Catalog/Pages 2 0 R>>'], ['<</Type/Pages/Count 1/Kids[3 0 R]>>'], ['<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</R1 5 0 R/R2 6 0 R>>>>>>'], st(body),
    ['<</Type/Font/Subtype/TrueType/BaseFont/Test/Encoding/WinAnsiEncoding>>'], ['<</Type/Font/Subtype/Type0/BaseFont/Test/Encoding/Identity-H/ToUnicode 7 0 R>>'], st(cmap)];
  const parts = [Buffer.from('%PDF-1.4\n')]; objs.forEach((o, i) => { parts.push(Buffer.from((i + 1) + ' 0 obj\n')); o.forEach((p) => parts.push(Buffer.from(p))); parts.push(Buffer.from('\nendobj\n')); });
  parts.push(Buffer.from('trailer\n<</Root 1 0 R>>\n%%EOF')); return Buffer.concat(parts);
}
/* s: { account, asOf, usdRate, positions: [{code,name,units,price,cost,usd}], cash, moves: [{date,settle,code,name,type,units,price,amount,fee}], cashOpen, unitsOpen } */
export function statement(s, tweak = (c) => c) {
  const cells = [], add = (y, list) => list.forEach(([x, t]) => cells.push({ x, y: -y, t: String(t) })); let y = 100, total = s.cash;
  add(60, [[400, dm(s.asOf, true) + ' :'], [500, rev('נכון לתאריך')]].map(([x, t]) => [x, t])); cells.splice(0, 2, { x: 400, y: -60, t: dm(s.asOf, true) + ' :' + rev('לתאריך') });
  add(80, [[400, s.account + ' : ' + rev('חשבון מספר')]]);
  add(y, [[800, rev('פירוט יתרות')]]);
  for (const p of s.positions) { const v = Math.round(p.units * p.price / 100 * (p.usd ? s.usdRate : 1) * 100) / 100; total += v; add(y += 14, [[234, '1.00'], [290, num(v)], [367, num(p.cost || 0)], [448, num(p.price)], [515, num(p.units)], [650, p.he ? he(p.name) : p.name], [740, p.code]]); }
  add(y += 14, [[234, '1.00'], [290, num(s.cash)], [383, '0.00'], [457, '0.00'], [531, '0.00'], [658, rev('יתרה כספית')]]);
  add(y += 14, [[225, '100.00'], [284, num(s.total ?? total)], [745, rev('סה"כ')]]);
  add(y += 30, [[844, rev('פירוט תנועות')]]); add(y += 14, [[48, rev('יתרת כמות')], [158, rev('יתרה כספית')]]);
  let c = s.cashOpen || 0; const u = { ...(s.unitsOpen || {}) };
  for (const m of s.moves) {
    c = Math.round((c + (m.amount || 0)) * 100) / 100; if (m.code !== '0') u[m.code] = (u[m.code] || 0) + (m.units || 0);
    const row = [[72, num(m.code === '0' ? 0 : u[m.code])], ...(m.code === '0' ? [] : [[110, dm(m.settle || m.date)]]), [192, num(c)], [254, '0.00'], [313, num(m.fee || 0)], [388, num(m.amount || 0)], [445, num(m.price || 0)], [514, num(m.units || 0)], [588, he(m.type)], [700, he(m.name)], [790, m.code], ...(m.code === '0' ? [] : [[877, dm(m.date)]])];
    add(y += 14, row);
  }
  return pdf(tweak(cells));
}

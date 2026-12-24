// A small writer of invented Excel files for the tests: a zip with the few parts a sheet needs. No library, so the reader is not checked against itself.
import zlib from 'node:zlib';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function zip(files, { store = false, flags = 0 } = {}) {
  const local = [], central = []; let at = 0;
  for (const [name, text] of Object.entries(files)) { const n = Buffer.from(name), raw = Buffer.from(text), d = store ? raw : zlib.deflateRawSync(raw), crc = zlib.crc32 ? zlib.crc32(raw) : 0, h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(flags, 6); h.writeUInt16LE(store ? 0 : 8, 8); h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); h.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42); local.push(h, n, d); central.push(c, n); at += 30 + n.length + d.length; }
  const dir = Buffer.concat(central), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(central.length / 2, 8); e.writeUInt16LE(central.length / 2, 10); e.writeUInt32LE(dir.length, 12); e.writeUInt32LE(at, 16); return new Uint8Array(Buffer.concat([...local, dir, e]));
}
/* a day as Excel stores it */
export const serial = (day, time = 0) => (Date.parse(day) - Date.UTC(1899, 11, 30)) / 864e5 + time;
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', letter = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
/* sheets: [{ name, state, rows }]. A cell: a string, a number, null, { d: '2026-12-24' } (a date), { t: 0.5 } (added to a date: { d, t }), { f: 'A1+A2', v }, { e: '#REF!' }, { raw: '<c .../>' }. prefix: 'x:' writes <x:row> as some programs do */
export function xlsx(sheets, { formats = ['dd/mm/yyyy'], prefix = '', mac = false, ...o } = {}) {
  const shared = [], str = (s) => { let i = shared.indexOf(s); if (i < 0) i = shared.push(s) - 1; return i; }, p = prefix, ns = p ? `xmlns:${p.slice(0, -1)}` : 'xmlns', MAIN = `${ns}="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"`;
  const cell = (v, r, c) => { const at = `r="${letter(c)}${r}"`; if (v == null) return ''; if (typeof v === 'number') return `<${p}c ${at}><${p}v>${v}</${p}v></${p}c>`; if (typeof v === 'string') return `<${p}c ${at} t="s"><${p}v>${str(v)}</${p}v></${p}c>`; if (v.raw) return v.raw; if (v.d) return `<${p}c ${at} s="${v.s || 1}"><${p}v>${serial(v.d, v.t) - (mac ? 1462 : 0)}</${p}v></${p}c>`; if (v.e) return `<${p}c ${at} t="e"><${p}v>${v.e}</${p}v></${p}c>`; return `<${p}c ${at}><${p}f>${esc(v.f)}</${p}f>${v.v == null ? '' : `<${p}v>${v.v}</${p}v>`}</${p}c>`; };
  const pages = sheets.map((s) => `<?xml version="1.0"?><${p}worksheet ${MAIN}><${p}sheetData>${s.rows.map((r, i) => (r && r.length ? `<${p}row r="${i + 1}">${r.map((v, c) => cell(v, i + 1, c)).join('')}</${p}row>` : '')).join('')}</${p}sheetData></${p}worksheet>`);
  const T = 'http://schemas.openxmlformats.org/package/2006/relationships', files = {
    '_rels/.rels': `<Relationships xmlns="${T}"><Relationship Id="r1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<${p}workbook ${MAIN}><${p}workbookPr${mac ? ' date1904="1"' : ''}/><${p}sheets>${sheets.map((s, i) => `<${p}sheet name="${esc(s.name)}" sheetId="${i + 1}"${s.state ? ` state="${s.state}"` : ''} r:id="s${i + 1}"/>`).join('')}</${p}sheets></${p}workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${T}">${sheets.map((s, i) => `<Relationship Id="s${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="t" Type="${REL}/sharedStrings" Target="/xl/sharedStrings.xml"/><Relationship Id="y" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<${p}styleSheet ${MAIN}><${p}numFmts>${formats.map((f, i) => `<${p}numFmt numFmtId="${200 + i}" formatCode="${esc(f)}"/>`).join('')}</${p}numFmts><${p}cellStyleXfs><${p}xf numFmtId="14"/></${p}cellStyleXfs><${p}cellXfs><${p}xf numFmtId="0"/>${formats.map((f, i) => `<${p}xf numFmtId="${200 + i}"/>`).join('')}</${p}cellXfs></${p}styleSheet>` };
  pages.forEach((x, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = x; }); files['xl/sharedStrings.xml'] = `<${p}sst ${MAIN}>${shared.map((s) => `<${p}si><${p}t xml:space="preserve">${esc(s)}</${p}t></${p}si>`).join('')}</${p}sst>`; return zip(files, o);
}

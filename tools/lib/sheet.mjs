// The starter Sheet: an Excel file that Google turns into a Sheet with every tab ready, and a comparison of an existing Sheet with it.
// What the tabs are is in starter/sheet.json only. No libraries: an xlsx is a zip of small XML files.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const STARTER = JSON.parse(fs.readFileSync(path.join(ROOT, 'starter', 'sheet.json'), 'utf8'));
/* the tab that says what this Sheet is. Its two examples show how this Sheet writes numbers and dates */
export const ABOUT = 'Arnak', CHECK_NUMBER = 1234.5, CHECK_DATE = '2026-12-31';
export const about = (currency, setup) => ({ name: ABOUT, hidden: true, columns: [{ h: 'Arnak' }, { h: 'Leave this tab: an upgrade recognizes the Sheet by it' }], rows: [['Sheet version', STARTER.version], ['Currency', currency], ['Number', { v: CHECK_NUMBER, as: 'money' }], ['Date', { v: CHECK_DATE, as: 'date' }], ['Setup', { v: setup, as: 'text' }]] });

/* Google gives a row it adds under the headings the look of the heading above it. So a heading has the format of its column and nothing else: a bold or text heading would make the first dates and amounts unreadable (seen in a real Sheet) */
const STYLE = { date: 1, money: 2, text: 3, title: 4, step: 5, note: 6, titleRight: 7, stepRight: 8, noteRight: 9 };          // the last six: the steps in the ready-made Sheet, and the same for Hebrew, from the right
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letter = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
const serial = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5) + 25569;      // Excel counts days

function cell(value, as, x, y) {
  const o = value && typeof value === 'object' ? value : { v: value, as }, at = letter(x) + y, s = STYLE[o.as] ? ` s="${STYLE[o.as]}"` : '';
  if (o.f) return `<c r="${at}"><f>${esc(o.f)}</f></c>`;
  if (o.v === '' || o.v == null) return '';
  if (typeof o.v === 'number') return `<c r="${at}"${s}><v>${o.v}</v></c>`;
  if (!o.text && o.as === 'date' && /^\d{4}-\d\d-\d\d$/.test(o.v)) return `<c r="${at}"${s}><v>${serial(o.v)}</v></c>`;
  return `<c r="${at}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(o.v)}</t></is></c>`;
}
const OFFICE = 'http://schemas.openxmlformats.org/';
function worksheet(tab, NS) {
  const cols = tab.columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.w || Math.max(12, Math.min(28, c.h.length + 4))}" customWidth="1"${STYLE[c.as] ? ` style="${STYLE[c.as]}"` : ''}/>`).join('');
  const rows = [...(tab.bare ? [] : [tab.columns.map((c) => ({ v: c.h, as: c.as, text: true }))]), ...(tab.rows || [])], view = (tab.plain ? ' showGridLines="0"' : '') + (tab.right ? ' rightToLeft="1"' : ''), top = tab.bare ? `<sheetView${view} workbookViewId="0"/>` : '<sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView>';
  return `<worksheet xmlns="${NS}"><sheetViews>${top}</sheetViews><cols>${cols}</cols><sheetData>${rows.map((r, y) => `<row r="${y + 1}"${tab.heights?.[y] ? ` ht="${tab.heights[y]}" customHeight="1"` : ''}>${r.map((v, x) => cell(v, tab.columns[x]?.as, x, y + 1)).join('')}</row>`).join('')}</sheetData>${tab.pictures ? '<drawing r:id="rId1"/>' : ''}</worksheet>`.replace('<worksheet ', tab.pictures ? `<worksheet xmlns:r="${OFFICE}officeDocument/2006/relationships" ` : '<worksheet ');
}
/* pictures: [{ row, column, file, w, h }], in pixels, each at the start of its cell */
const drawing = (pictures) => `<xdr:wsDr xmlns:xdr="${OFFICE}drawingml/2006/spreadsheetDrawing" xmlns:a="${OFFICE}drawingml/2006/main" xmlns:r="${OFFICE}officeDocument/2006/relationships">${pictures.map((p, i) => `<xdr:oneCellAnchor><xdr:from><xdr:col>${p.column}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${p.row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${p.w * 9525}" cy="${p.h * 9525}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 2}" name="Step ${i + 1}" descr="${esc(p.says)}"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${i + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${p.w * 9525}" cy="${p.h * 9525}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`).join('')}</xdr:wsDr>`;
function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), raw = Buffer.isBuffer(text) ? text : Buffer.from('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + text), z = zlib.deflateRawSync(raw, { level: 9 }), h = Buffer.alloc(26);
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(8, 4); h.writeUInt16LE(0x21, 8); h.writeUInt32LE(zlib.crc32(raw), 10); h.writeUInt32LE(z.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(n.length, 22);
    const where = Buffer.alloc(14); where.writeUInt32LE(at, 10);
    parts.push(Buffer.from('PK\x03\x04', 'latin1'), h, n, z); dir.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), h, where, n); at += 30 + n.length + z.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(18), k = Object.keys(files).length; end.writeUInt16LE(k, 4); end.writeUInt16LE(k, 6); end.writeUInt32LE(d.length, 8); end.writeUInt32LE(at, 12);
  return Buffer.concat([...parts, d, Buffer.from('PK\x05\x06', 'latin1'), end]);
}
/* the bytes of the starter Sheet. more: further tabs, such as those that hold the app itself */
export function workbook({ currency = '', setup = '', before = [], more = [] } = {}) {
  const tabs = [...before, ...STARTER.tabs, about(currency, setup), ...more], M = 'http://schemas.openxmlformats.org/', NS = M + 'spreadsheetml/2006/main', R = M + 'officeDocument/2006/relationships', PR = M + 'package/2006/relationships', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const files = {
    '[Content_Types].xml': `<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="${CT}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}styles+xml"/>${tabs.map((t, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${CT}worksheet+xml"/>${t.pictures ? `<Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>` : ''}`).join('')}</Types>`,
    '_rels/.rels': `<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${NS}" xmlns:r="${R}"><sheets>${tabs.map((t, i) => `<sheet name="${esc(t.name)}" sheetId="${i + 1}"${t.hidden ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PR}">${tabs.map((t, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${tabs.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    /* dates as 2026-12-31 whatever the owner's country; amounts without a currency sign, which the app adds */
    'xl/styles.xml': `<styleSheet xmlns="${NS}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="4"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="22"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font><font><sz val="11"/><color rgb="FF5F6368"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="10"><xf/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="49" applyNumberFormat="1"/><xf numFmtId="49" fontId="1" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="2" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="3" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="1" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf><xf numFmtId="49" fontId="2" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf><xf numFmtId="49" fontId="3" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  tabs.forEach((t, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = worksheet(t, NS); if (!t.pictures) return;
    files[`xl/worksheets/_rels/sheet${i + 1}.xml.rels`] = `<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${R}/drawing" Target="../drawings/drawing${i + 1}.xml"/></Relationships>`; files[`xl/drawings/drawing${i + 1}.xml`] = drawing(t.pictures);
    files[`xl/drawings/_rels/drawing${i + 1}.xml.rels`] = `<Relationships xmlns="${PR}">${t.pictures.map((p, n) => `<Relationship Id="rId${n + 1}" Type="${R}/image" Target="../media/${i + 1}-${path.basename(p.file)}"/>`).join('')}</Relationships>`; for (const p of t.pictures) files[`xl/media/${i + 1}-${path.basename(p.file)}`] = fs.readFileSync(p.file); });
  return zip(files);
}

/* An existing Sheet against the starter. found: { tab: [its first row] }. Changes nothing.
   missing: tabs to add. columns: headings to add at the right end. differs: a heading that reads differently in a tab the app reads by position; only a person can say whether it means the same */
export function compare(found) {
  const { column } = createRequire(import.meta.url)('../../app/core/records.js'), out = { missing: [], columns: [], differs: [], extra: [] };
  const plain = (s) => String(s ?? '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  for (const t of STARTER.tabs) {
    const head = found[t.name]; if (!head) { out.missing.push(t.name); continue; }
    if (t.book) { const lack = t.columns.map((c) => c.h).filter((h) => column(head, h) < 0); if (lack.length) out.columns.push([t.name, lack]); continue; }
    t.columns.forEach((c, i) => { if (!c.h) return; const has = String(head[i] ?? '').trim(); if (!has) out.columns.push([t.name, [c.h], letter(i)]); else if (plain(has) !== plain(c.h)) out.differs.push([t.name, letter(i), has, c.h]); });
  }
  const known = new Set([...STARTER.tabs.map((t) => t.name), ABOUT]); out.extra = Object.keys(found).filter((n) => !known.has(n));
  return out;
}

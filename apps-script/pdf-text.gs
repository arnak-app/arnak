/**
 * Arnak · tiny PDF text reader (plain JavaScript, no services, no AI). Runs the same in Apps Script and in node (tests).
 * pdfCells(bytes) → [{ page, x, y, text }] : every text block with its position, Hebrew in visual (left-to-right) order.
 * Handles what the Excellence statements use: FlateDecode streams, simple fonts, and Identity-H fonts with a ToUnicode map.
 * Anything it doesn't know throws an error, so a changed file is quarantined by the importer instead of being half-read.
 */
function pdfInflate_(src, at) {                                       // zlib stream starting at src[at] → byte array
  var pos = at + 2, bit = 0, nb = 0, out = [];
  if ((src[at] & 15) !== 8 || ((src[at] << 8) + src[at + 1]) % 31) throw new Error('pdf: not a zlib stream');
  function bits(n) { while (nb < n) { if (pos >= src.length) throw new Error('pdf: stream cut short'); bit |= src[pos++] << nb; nb += 8; } var v = bit & ((1 << n) - 1); bit >>>= n; nb -= n; return v; }
  function tree(len) {
    var count = [], next = [], code = 0, i, map = {};
    for (i = 0; i < 16; i++) count[i] = 0;
    for (i = 0; i < len.length; i++) count[len[i]]++;
    count[0] = 0;
    for (i = 1; i < 16; i++) { code = (code + count[i - 1]) << 1; next[i] = code; }
    for (i = 0; i < len.length; i++) if (len[i]) map[(1 << len[i]) | next[len[i]]++] = i;
    return map;
  }
  function sym(t) { var c = 1; for (var i = 0; i < 16; i++) { c = (c << 1) | bits(1); if (t[c] !== undefined) return t[c]; } throw new Error('pdf: bad code'); }
  var LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  var DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  var last, type, i, s, n, d, lt, dt;
  do {
    last = bits(1); type = bits(2);
    if (type === 0) { bit = 0; nb = 0; n = src[pos] | (src[pos + 1] << 8); pos += 4; for (i = 0; i < n; i++) out.push(src[pos++]); continue; }
    if (type === 3) throw new Error('pdf: bad block');
    var len = [];
    if (type === 1) { for (i = 0; i < 288; i++) len[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8; lt = tree(len); len = []; for (i = 0; i < 30; i++) len[i] = 5; dt = tree(len); }
    else {
      var hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, ord = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15], cl = [];
      for (i = 0; i < 19; i++) cl[i] = 0;
      for (i = 0; i < hc; i++) cl[ord[i]] = bits(3);
      var ct = tree(cl);
      while (len.length < hl + hd) { s = sym(ct); if (s < 16) len.push(s); else { n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); var v = s === 16 ? len[len.length - 1] : 0; while (n--) len.push(v); } }
      lt = tree(len.slice(0, hl)); dt = tree(len.slice(hl));
    }
    while ((s = sym(lt)) !== 256) {
      if (s < 256) { out.push(s); continue; }
      n = LB[s - 257] + bits(LX[s - 257]); s = sym(dt); d = DB[s] + bits(DX[s]);
      if (d > out.length) throw new Error('pdf: bad distance');
      for (i = 0; i < n; i++) out.push(out[out.length - d]);
    }
  } while (!last);
  return out;
}

function pdfStr_(b, from, to) { var p = [], i; for (i = from || 0, to = to === undefined ? b.length : to; i < to; i += 8192) p.push(String.fromCharCode.apply(null, b.slice(i, Math.min(to, i + 8192)))); return p.join(''); }

function pdfCells(raw) {
  var b = [], i; for (i = 0; i < raw.length; i++) b.push(raw[i] & 255);         // Apps Script bytes are signed
  var s = pdfStr_(b);
  if (s.slice(0, 5) !== '%PDF-') throw new Error('pdf: not a PDF');
  if (/\/Encrypt\b/.test(s)) throw new Error('pdf: encrypted');
  if (/\/Type\s*\/ObjStm/.test(s)) throw new Error('pdf: object streams are not supported');
  /* objects: the last definition of a number wins (PDF updates append) */
  var obj = {}, re = /(?:^|[\r\n\s])(\d+)\s+0\s+obj\b/g, m, starts = [];
  while ((m = re.exec(s))) starts.push([+m[1], m.index + m[0].length]);
  starts.forEach(function (o, k) {
    var end = k + 1 < starts.length ? starts[k + 1][1] : s.length, body = s.slice(o[1], end), st = /stream\r?\n/.exec(body);
    obj[o[0]] = { dict: st ? body.slice(0, st.index) : body.replace(/endobj[\s\S]*$/, ''), at: st ? o[1] + st.index + st[0].length : -1 };
  });
  var ref = function (d, k) { var r = new RegExp('/' + k + '\\s+(\\d+)\\s+0\\s+R').exec(d); return r ? +r[1] : null; };
  var data = function (n) {
    var o = obj[n]; if (!o || o.at < 0) throw new Error('pdf: stream ' + n + ' missing');
    if (!/\/Filter\s*\[?\s*\/FlateDecode\s*\]?/.test(o.dict)) throw new Error('pdf: unknown stream filter');
    return pdfStr_(pdfInflate_(b, o.at));
  };
  /* pages in order */
  var root = null, pages = [];
  for (var on in obj) if (/\/Type\s*\/Catalog\b/.test(obj[on].dict)) root = +on;
  if (!root) throw new Error('pdf: no catalog');
  (function walk(n) { var d = obj[n].dict; if (/\/Type\s*\/Pages/.test(d)) (/\/Kids\s*\[([^\]]*)\]/.exec(d)[1].match(/\d+(?=\s+0\s+R)/g) || []).forEach(function (k) { walk(+k); }); else pages.push(d); })(ref(obj[root].dict, 'Pages'));
  /* fonts */
  var fonts = {};
  var font = function (n) {
    if (fonts[n]) return fonts[n];
    var d = obj[n].dict, f = { wide: /\/Identity-H/.test(d), map: {} }, tu = ref(d, 'ToUnicode');
    if (f.wide) {
      if (!tu) throw new Error('pdf: font without a text map');
      var t = data(tu), hx = function (h) { return h.match(/.{4}/g).map(function (q) { return String.fromCharCode(parseInt(q, 16)); }).join(''); }, q, z;
      (t.match(/beginbfchar[\s\S]*?endbfchar/g) || []).forEach(function (blk) { var r = /<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi; while ((q = r.exec(blk))) f.map[parseInt(q[1], 16)] = hx(q[2]); });
      (t.match(/beginbfrange[\s\S]*?endbfrange/g) || []).forEach(function (blk) { var r = /<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi; while ((q = r.exec(blk))) for (z = parseInt(q[1], 16); z <= parseInt(q[2], 16); z++) f.map[z] = String.fromCharCode(parseInt(q[3], 16) + z - parseInt(q[1], 16)); });
    }
    return (fonts[n] = f);
  };
  var out = [];
  pages.forEach(function (pg, pi) {
    var res = ref(pg, 'Resources'), rd = res ? obj[res].dict : pg, fr = ref(rd, 'Font'), fd = fr ? obj[fr].dict : (/\/Font\s*<<([\s\S]*?)>>/.exec(rd) || [])[1] || '', names = {}, q;
    var fre = /\/(\w+)\s+(\d+)\s+0\s+R/g; while ((q = fre.exec(fd))) names[q[1]] = +q[2];
    var cs = /\/Contents\s*\[([^\]]*)\]/.exec(pg), list = cs ? cs[1].match(/\d+(?=\s+0\s+R)/g).map(Number) : [ref(pg, 'Contents')];
    var txt = list.map(data).join('\n'), cur = null, fnt = null, st = [], line = null;
    var tok = /\((?:\\[\s\S]|[^\\()])*\)|<[0-9a-fA-F\s]*>|\[|\]|\/[^\s\/\[\]()<>]+|-?\d*\.?\d+|[A-Za-z'"*]+|<<|>>/g, t;
    var show = function (tk) {
      if (!fnt || !cur) throw new Error('pdf: text without a font');
      var r = '', k;
      if (tk.charAt(0) === '<') {
        var h = tk.slice(1, -1).replace(/\s/g, '');
        for (k = 0; k < h.length; k += fnt.wide ? 4 : 2) { var c = parseInt(h.substr(k, fnt.wide ? 4 : 2), 16), u = fnt.wide ? fnt.map[c] : String.fromCharCode(c); if (u === undefined) throw new Error('pdf: unknown character'); r += u; }
      } else {
        var raw2 = tk.slice(1, -1).replace(/\\([nrtbf()\\]|[0-7]{1,3}|\r?\n)/g, function (_, e) { return /^[0-7]/.test(e) ? String.fromCharCode(parseInt(e, 8)) : ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' })[e] || (/\n/.test(e) ? '' : e); });
        if (fnt.wide) for (k = 0; k < raw2.length; k += 2) { var c2 = raw2.charCodeAt(k) * 256 + raw2.charCodeAt(k + 1); if (fnt.map[c2] === undefined) throw new Error('pdf: unknown character'); r += fnt.map[c2]; }
        else r = raw2;
      }
      cur.text += r;
    };
    while ((t = tok.exec(txt))) {
      var w = t[0], c0 = w.charAt(0);
      if (c0 === '(' || (c0 === '<' && w !== '<<') || c0 === '/' || c0 === '[' || c0 === ']' || /^-?\d*\.?\d+$/.test(w)) { st.push(w); continue; }
      if (w === 'BT') { cur = { page: pi + 1, x: 0, y: 0, text: '' }; }
      else if (w === 'ET') { if (cur && cur.text.trim()) { cur.text = cur.text.replace(/\u00a0/g, ' '); out.push(cur); } cur = null; }
      else if (w === 'Tf') { var fnm = st[st.length - 2].slice(1); if (!names[fnm]) throw new Error('pdf: unknown font'); fnt = font(names[fnm]); }
      else if (w === 'Td' || w === 'TD') { if (cur.text.trim()) { out.push(cur); cur = { page: cur.page, x: cur.x, y: cur.y, text: '' }; } cur.x += +st[st.length - 2]; cur.y += +st[st.length - 1]; }
      else if (w === 'Tm') { if (cur.text.trim()) { out.push(cur); cur = { page: cur.page, x: 0, y: 0, text: '' }; } cur.x = +st[st.length - 2]; cur.y = +st[st.length - 1]; }
      else if (w === 'TJ' || w === 'Tj') st.forEach(function (z) { if (/^[(<]/.test(z)) show(z); });
      st = [];
    }
  });
  return out;
}
if (typeof module !== 'undefined') module.exports = { pdfCells: pdfCells };

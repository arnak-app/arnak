/* The owner's own logos, from personal/pictures.js. mnPicture('holdings', 'SPY') or mnPicture('shops', 'WOLT TLV') → { src, bg }, or null when there is none.
   A shop fits when one of the owner's words stands in its name as a whole word; a name that is the same to the letter comes first */
(function () {
  const P = window.ARNAK_PICTURES || {}, low = (s) => String(s == null ? '' : s).trim().toLowerCase();
  const one = (v) => { const [src, bg] = Array.isArray(v) ? v : [v]; if (typeof src !== 'string' || !src) return null; return { src: /^(data|https?|blob):|\//i.test(src) ? src : 'personal/' + src, bg: typeof bg === 'string' ? bg : '' }; };
  const list = (o) => Object.entries(o && typeof o === 'object' ? o : {}).map(([k, v]) => [low(k), one(v)]).filter(([k, v]) => k && v), H = list(P.holdings), S = list(P.shops), mark = (c) => !c || !/[\p{L}\p{N}]/u.test(c);
  const exact = (l, n) => (l.find(([k]) => k === n) || [])[1] || null, word = (l, n) => (l.find(([k]) => { for (let i = n.indexOf(k); i >= 0; i = n.indexOf(k, i + 1)) if (mark(n[i - 1]) && mark(n[i + k.length])) return true; return false; }) || [])[1] || null;
  window.mnPicture = (kind, name) => { if (kind === 'logo' || kind === 'icon') return one(P[kind]); const n = low(name); if (!n) return null; return kind === 'holdings' ? exact(H, n) || exact(S, n) : exact(S, n) || word(S, n); };
})();

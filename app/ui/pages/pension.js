/* ---------- pension ---------- */
(function () {
  const SRC = String((window.ARNAK_ME || {}).pensionSource || '').toLowerCase();
  const M = window.MN;
  const skel = (e) => e.classList.remove('dash-skeleton');
  const num1 = (e, id, f, fmt) => { const d = dash.data(id); if (d.status === 'loading') return; skel(e); e.textContent = d.status === 'ok' && d.data[0] ? fmt(d.data[0][f]) : '—'; };

  dash.draw('p_total', (e) => { num1(e, 'pension_sum', 'total', (v) => { const r = dash.data('pension_rows'); return r.status === 'ok' && !r.data.length ? '—' : M.ils(v); }); const d = dash.data('pension_sum'), gone = d.status === 'ok' && d.data[0] && d.data[0].missing; M.lost(e, 0, gone ? $t('phone.partialMissing', { x: gone.join(', ') }) : ''); });          // no account is no data, not ₪0
  dash.draw('p_upd', (e) => num1(e, 'pension_sum', 'updated', (v) => (v ? M.dayHe(v) : '—')));
  dash.draw('ph_gain', (el) => {
    const d = dash.data('pension_history'); if (d.status !== 'ok' || !d.data.length) { el.textContent = '—'; return; }
    const l = d.data[d.data.length - 1], g = l.value - (l.deposited || 0);
    el.textContent = $t('pension.aboveWhatWasPaidIn', { amount: (g >= 0 ? '+' : '−') + M.ils(Math.abs(g)) });
  });
  dash.draw('ph_chart', (box) => {
    const d = dash.data('pension_history'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('pension.yourPensionHistory')); return; }
    if (d.status !== 'ok' || d.data.length < 2) return;
    const pts = d.data.map((r) => ({ t: new Date(r.date + 'T00:00:00Z'), v: r.value, dep: r.deposited, src: r.source }));
    const w = box.clientWidth || 600, h = Math.max(160, box.clientHeight || 220), padB = 22, padL = 44, padR = 10;
    const x = d3.scaleUtc(d3.extent(pts, (p) => p.t), [padL, w - padR]);
    const y = d3.scaleLinear([0, d3.max(pts, (p) => Math.max(p.v, p.dep || 0)) * 1.08], [h - padB, 8]).nice();
    const svg = d3.select(box).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', $t('pension.harelPensionValueOverTime'));
    const yt = y.ticks(4);
    svg.append('g').selectAll('line').data(yt).join('line').attr('x1', padL).attr('x2', w - padR).attr('y1', y).attr('y2', y).attr('stroke', '#26272B');
    svg.append('g').selectAll('text').data(yt).join('text').attr('x', padL - 6).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', '#8C8F94').attr('class','mn-amt').text((v) => (v ? Math.round(v / 1000) + 'K' : '0'));
    const fmtT = $d({ month: 'short', year: 'numeric', timeZone: 'UTC' });
    const xt = x.ticks(Math.max(2, Math.min(6, Math.floor(w / 120))));
    svg.append('g').selectAll('text').data(xt).join('text').attr('x', x).attr('y', h - 4).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', '#8C8F94').text((t) => fmtT.format(t));
    const gid = 'phg' + Math.random().toString(36).slice(2, 7);
    const gr = svg.append('defs').append('linearGradient').attr('id', gid).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    gr.append('stop').attr('offset', 0).attr('stop-color', '#3DD68C').attr('stop-opacity', 0.28); gr.append('stop').attr('offset', 1).attr('stop-color', '#3DD68C').attr('stop-opacity', 0);
    svg.append('path').attr('d', d3.area().x((p) => x(p.t)).y0(h - padB).y1((p) => y(p.v))(pts)).attr('fill', `url(#${gid})`);
    svg.append('path').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.dep))(pts.filter((p) => p.dep != null))).attr('fill', 'none').attr('stroke', '#8C8F94').attr('stroke-width', 1.5).attr('stroke-dasharray', '4 4');
    svg.append('path').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.v))(pts)).attr('fill', 'none').attr('stroke', '#3DD68C').attr('stroke-width', 2.2).attr('stroke-linejoin', 'round');
    svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (p) => x(p.t)).attr('cy', (p) => y(p.v)).attr('r', 3).attr('fill', '#3DD68C').attr('stroke', '#141518').attr('stroke-width', 1.5);
    const mark = svg.append('g'), tip = M.el('div', 'mn-tip'); tip.hidden = true; box.append(tip);
    const show = (p) => {
      mark.selectAll('*').remove();
      mark.append('line').attr('x1', x(p.t)).attr('x2', x(p.t)).attr('y1', 6).attr('y2', h - padB).attr('stroke', '#3DD68C').attr('stroke-opacity', 0.5);
      mark.append('circle').attr('cx', x(p.t)).attr('cy', y(p.v)).attr('r', 5.5).attr('fill', '#3DD68C').attr('stroke', '#141518').attr('stroke-width', 2);
      const g = p.v - (p.dep || 0), when = SRC && String(p.src).toLowerCase().includes(SRC) ? $t('pension.todayCover') : $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(p.t);
      const b = Object.assign(M.el('b'), { textContent: M.ils(p.v) });
      const sub = M.el('div', 'ph-sub', $t('pension.paidIn', { amount: M.ils(p.dep || 0), x: (g >= 0 ? $t('pension.profit') : $t('pension.loss')), amount2: M.ils(Math.abs(g)) }));
      tip.replaceChildren(document.createTextNode(when), b, sub);
      tip.hidden = false; tip.style.left = Math.min(Math.max(x(p.t), 90), w - 90) + 'px'; tip.style.transform = 'translateX(-50%)'; tip.style.top = Math.max(y(p.v) - 78, -10) + 'px';
    };
    svg.append('rect').attr('x', padL).attr('width', w - padL).attr('height', h).attr('fill', 'transparent').on('pointermove', (ev) => {
      const [mx] = d3.pointer(ev), t = x.invert(mx); show(pts.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)));
    }).on('pointerleave', () => { tip.hidden = true; mark.selectAll('*').remove(); });
  });
  /* which funds are in the total, and whose history the chart shows */
  dash.draw('p_names', (e) => { const n = [...new Set((dash.data('pension_rows').data || []).map((r) => r.name))]; e.textContent = n.length && n.length < 4 ? new Intl.ListFormat(window.ArnakText.lang, { type: 'conjunction' }).format(n) : n.length ? $t('pension.nFunds', { n: n.length }) : ''; });
  dash.draw('ph_title', (e) => { e.textContent = (dash.data('pension_rows').data || []).some((r) => r.key === 'harel') ? $t('common.harelPensionOverTime') : $t('phone.pensionOverTime'); });
  dash.draw('p_cards', (box) => {
    const d = dash.data('pension_rows'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('pension.yourPension')); return; }
    if (d.status !== 'ok') return;
    for (const r of d.data) {
      const c = M.el('section', 'mn-card');
      c.dataset.k = ['harel', 'menora', 'study'].includes(r.key) ? r.key : String(r.account || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'fund'; for (let n = 2, k = c.dataset.k; [...box.children].some((x) => x.dataset.k === c.dataset.k); n++) c.dataset.k = k + '-' + n;
      const name = r.name;
      const th = M.el('div', 'mn-th'); const nm = M.el('div'); nm.append(M.el('div', 'mn-t1', name), M.el('div', 'mn-t2', r.own ? M.typeName(r.type) : r.inactive ? $t('pension.inactiveNoContributions') : $t('pension.active')));
      nm.title = name; th.append(M.brand(r.account), nm);
      c.append(th, M.el('div', 'mn-px n', M.ils(r.value)));
      const row = (k, v) => { const x = M.el('div', 'row'); x.append(M.el('span', null, k), M.el('b', 'n', v)); return x; };
      c.append(row($t('common.feeOnBalance'), r.fee == null ? '—' : (r.fee * 100).toFixed(2).replace(/0$/, '') + '%'), row($t('common.yearlyReturn'), r.yearly == null ? '—' : (r.yearly * 100).toFixed(2) + '%'), row($t('common.updated'), r.updated ? M.dayHe(r.updated) : '—'));
      if (r.lower) c.append(M.el('div', 'mn-call', $t('pension.accordingToCoverTheFee')));
      box.append(c);
    }
  });
})();

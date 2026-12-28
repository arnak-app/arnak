/* ---------- insurance ---------- */
(function () {
  const M = window.MN;
  const skel = (e) => e.classList.remove('dash-skeleton');
  const num1 = (e, id, f, fmt) => { const d = dash.data(id); if (d.status === 'loading') return; skel(e); e.textContent = d.status === 'ok' && d.data[0] ? fmt(d.data[0][f]) : '—'; };

  const part = (e) => { const d = dash.data('ins_summary'); M.lost(e, 0, d.status === 'ok' && d.data[0] ? M.unknown(d.data[0]) : ''); };
  dash.draw('i_pm', (e) => { num1(e, 'ins_summary', 'per_month', (v) => M.ils(v)); part(e); });
  dash.draw('i_py', (e) => { num1(e, 'ins_summary', 'per_year', (v) => M.ils(v)); part(e); });
  dash.draw('i_n', (e) => num1(e, 'ins_summary', 'policies', (v) => String(v)));
  dash.draw('i_rows', (tb) => {
    const d = dash.data('insurance'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (d.status !== 'ok') return;
    for (const r of d.data) {
      const tr = M.el('tr'); tr.dataset.key = r.policy;
      const he = (/\(([^)]+)\)/.exec(r.policy) || [])[1] || r.policy;
      const note = /not shown in Cover/i.test(r.note) ? $t('insurance.companyDetailsArentInCover') : r.note;
      tr.append(M.el('td', null, he), M.el('td', 'n', M.ils(r.per_month)), M.el('td', null, r.updated ? M.dayHe(r.updated) : '—'), M.el('td', 'mn-sub', note));
      tb.append(tr);
    }
  });
})();

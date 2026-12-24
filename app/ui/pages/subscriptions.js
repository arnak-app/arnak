/* ---------- subscriptions ---------- */
(function () {
  const M = window.MN;
  const skel = (e) => e.classList.remove('dash-skeleton');
  const num1 = (e, id, f, fmt) => { const d = dash.data(id); if (d.status === 'loading') return; skel(e); e.textContent = d.status === 'ok' && d.data[0] ? fmt(d.data[0][f]) : '—'; };

  dash.draw('s_pm', (e) => num1(e, 'subs_summary', 'per_month', (v) => M.ils(v, true)));
  dash.draw('s_py', (e) => num1(e, 'subs_summary', 'per_year', (v) => M.ils(v)));
  dash.draw('s_n', (e) => num1(e, 'subs_summary', 'active', (v) => String(v)));
  dash.draw('s_groups', (box) => {
    const d = dash.data('subscriptions'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('common.yourSubscriptions')); return; }
    if (d.status !== 'ok') return;
    const groups = [[$t('common.youPay'), (s) => s.status === 'Active'], [$t('common.familyIncludedOrFree'), (s) => /Family|Included|Free/i.test(s.status)], [$t('common.ended2'), (s) => s.status === 'Ended']];
    const st = { 'Family plan': $t('common.familyPlan'), Included: $t('common.includedInIcloud'), Free: $t('common.free'), Ended: $t('common.ended') };
    for (const [title, f] of groups) {
      const rows = d.data.filter(f); if (!rows.length) continue;
      box.append(M.el('div', 'mn-h3', title + ' · ' + rows.length));
      for (const s of rows) {
        const row = M.el('div', 'mn-bill');
        const t = M.el('div', 'mn-bt', s.service.replace(/\s*\(.*?\)\s*/g, ' ').trim());
        t.append(M.el('small', null, s.status === 'Active' ? (/^\d{4}-\d{2}-\d{2}$/.test(s.next_renewal) ? $t('common.renews', { date: M.dayHe(s.next_renewal) }) : $t('common.renews2')) : st[s.status] || s.status));
        const a = M.el('div', 'mn-ba n', s.status === 'Active' && s.price != null ? M.ils(s.price, true) : '—');
        a.append(M.el('small', null, s.status === 'Active' ? (s.billing === 'Yearly' ? $t('common.yearly') : $t('common.monthly')) : $t('common.notPaidByYou')));
        row.append(M.brand(s.service, 'Subscriptions'), t, a); box.append(row);
      }
    }
  });
})();

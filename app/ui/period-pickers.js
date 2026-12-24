/* ---------- period pickers: summary month, year page period ---------- */
(function () {
  const M = window.MNH;
  dash.draw('sum_month', (sel) => {
    const d = dash.data('buy_months'), cur = M.thisMonth();
    const months = new Set([cur, ...(d.status === 'ok' ? d.data.map((r) => r.month) : [])]);
    sel.replaceChildren(...[...months].filter((m) => m <= cur).sort().reverse().map((m) => new Option(M.monthName(m), m === cur ? '' : m)));
    sel.value = M.selMonth() === cur ? '' : M.selMonth();
    sel.onchange = () => dash.setParams({ month: sel.value || null });
  });
  dash.draw('year_pick', (sel) => {
    const d = dash.data('buy_months'), cur = M.thisMonth().slice(0, 4);
    const years = new Set([cur, ...(d.status === 'ok' ? d.data.map((r) => r.month.slice(0, 4)) : [])]);
    sel.replaceChildren(new Option($t('common.last12Months'), ''), ...[...years].filter((y) => y <= cur).sort().reverse().map((y) => new Option(y, y)));
    sel.value = M.yearPick();
    sel.onchange = () => { if (window.MN_VIEW) window.MN_VIEW.cat = null; dash.setParams({ year: sel.value || null }); };
  });
  dash.draw('y_total_k', (e) => { const y = M.yearPick(); e.textContent = y ? $t('common.spendingIn', { x: y }) : $t('common.spendingOver12Months'); });
})();

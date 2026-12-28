/* ---------- drawings: bank ---------- */
(function () {
  const M = window.MN;
  dash.draw('bank_name', (e) => { const d = dash.data('bank_head'); e.textContent = d.status !== 'ok' ? '' : d.data[0] ? d.data[0].name : (window.ARNAK_ME || {}).bankName || ''; e.style.display = e.textContent ? '' : 'none'; });
  /* other bank accounts and deposits, each a row of the Investments tab */
  dash.draw('bal_more', (box) => {
    const d = dash.data('holdings'), l = d.status === 'ok' ? d.data.filter((h) => h.kind === 'bank' && M.besides(h)) : [];          // the one account there is, is the headline
    const line = (name, v) => { const r = M.el('div'), s = M.el('span', null, name); s.title = name; s.dir = 'auto'; r.append(s, M.el('b', 'n', M.ils(v))); return r; };
    const rest = l.length > 4 && !box.dataset.all ? l.splice(3) : [], sum = rest.length && rest.every((h) => h.value != null) ? rest.reduce((a, h) => a + h.value, 0) : null;
    box.replaceChildren(...l.map((h) => line(h.name, h.value)));
    if (rest.length) { const r = M.el('button'); r.type = 'button'; r.append(...line($t('bank.andMore', { n: rest.length }), sum).children); r.setAttribute('aria-expanded', 'false'); r.onclick = () => { box.dataset.all = '1'; dash.draw('bal_more'); }; box.append(r); }
    if (window.mnPageGrid) window.mnPageGrid.room('bank', 'balance', box.childElementCount ? Math.ceil((box.childElementCount * 27 + 10) / 20) : 0);

  });
  dash.draw('bal_value', (e) => {
    const d = dash.data('bank_head'); if (d.status === 'loading' || ((d.data || [])[0] || {}).wait) return;
    e.classList.remove('dash-skeleton'); e.classList.toggle('mn-part', d.status === 'ok' && !!d.data[0] && d.data[0].partial); e.textContent = d.status === 'ok' && d.data[0] ? M.ils(d.data[0].balance) : '—';
  });
  dash.draw('bal_at', (e) => {
    const d = dash.data('bank_now'); e.parentElement.style.display = d.status === 'ok' && !d.data[0] ? 'none' : '';
    e.textContent = d.status === 'ok' && d.data[0] ? M.dayHe(d.data[0].at) + (d.data[0].at.length > 10 ? ', ' + d.data[0].at.slice(11) : '') : '—';
  });
  dash.draw('bal_note', (e) => {
    const d = dash.data('bank_now');
    e.textContent = d.status === 'ok' && d.data[0] && d.data[0].note ? d.data[0].note : '';
  });
  dash.draw('bank_in_total', (e) => {
    const d = dash.data('earn_now'); if (d.status === 'loading') return;
    e.classList.remove('dash-skeleton'); e.textContent = d.status === 'ok' && d.data[0] ? M.ils(d.data[0].total, true) : '—';
  });
  dash.draw('bank_in_list', (box) => {
    const d = dash.data('income_now'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('common.yourIncome')); return; }
    if (d.status !== 'ok' || !d.data.length) { box.append(M.el('div', 'mn-empty', $t('bank.noMoneyInThisMonth'))); return; }
    for (const r of d.data) {
      const row = M.el('div', 'mn-bill');
      const lg = M.el('span', 'mn-lg'); lg.style.background = '#12301F'; lg.style.color = '#3DD68C'; lg.textContent = '+';
      const heFrom = /reserve/i.test(r.from) ? $t('common.reserveDutyPay') : r.from; const heType = { 'Reserve duty': $t('common.reserveDuty'), Salary: $t('bank.salary'), Scholarship: $t('bank.scholarship'), Refund: $t('common.refund'), Other: $t('bank.other') }[r.type] || r.type;
      const t = M.el('div', 'mn-bt', heFrom); t.append(M.el('small', null, M.dayHe(r.date) + (heType ? ' · ' + heType : '')));
      row.append(lg, t, M.el('div', 'mn-ba n up', '+' + M.ils(r.amount, true)));
      box.append(row);
    }
  });
  dash.draw('moves_rows', (tb) => {
    const d = dash.data('bank_moves'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (d.status !== 'ok') return;
    for (const r of d.data.slice(0, 5)) { // the 5 newest, so the card stays short
      const tr = M.el('tr'); tr.dataset.key = String(r.row);
      const inn = /^in/i.test(r.dir) || r.amount > 0 && !/^out/i.test(r.dir);
      tr.append(M.el('td', null, r.what), M.el('td', null, M.dayHe(r.date) + (r.time ? ', ' + r.time : '')), M.el('td', 'n ' + (inn ? 'up' : 'dn'), (inn ? '+' : '−') + M.ils(Math.abs(r.amount), true)), M.el('td', 'n', r.balance == null ? '—' : M.ils(r.balance)));
      tb.append(tr);
    }
  });
  dash.draw('moves_empty', (p) => {
    const d = dash.data('bank_moves');
    const empty = d.status === 'ok' && !d.data.length;
    p.textContent = empty ? $t('bank.noActivityYetOnceText', { bank: M.bankName() }) : '';
    p.hidden = !empty;
  });
})();

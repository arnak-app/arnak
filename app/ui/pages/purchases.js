/* ---------- the list of purchases (bank page) ---------- */
(function () {
  const M = window.MN;
  const HE_CAT = window.ArnakText.cats;

  /* bank: all purchases by month */
  dash.draw('buy_month', (sel) => {
    const d = dash.data('buy_months');
    sel.replaceChildren(...(d.status === 'ok' ? d.data : []).map((m) => new Option($d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m.month + '-01T00:00:00Z')), m.month)));
    if (d.status === 'ok' && d.data.length) { if (!window.MN_VIEW.buyMonth) window.MN_VIEW.buyMonth = window.mnLatest(d.data); sel.value = window.MN_VIEW.buyMonth; }
    sel.onchange = () => { window.MN_VIEW.buyMonth = sel.value; window.MN_VIEW.bankCat = null; ['bank_cards', 'buy_rows', 'buy_count', 'buy_filter', 'bank_cats', 'bank_month_pick', 'bk_cat_month', 'bk_cat_total', 'bk_in_month', 'bk_in_total', 'bk_in_list'].forEach((n) => dash.draw(n)); };
  });
  /* the page opens on the newest month that has begun: an instalment of next month is in the list already */
  window.mnLatest = (l) => (l.find((r) => r.month <= window.MNH.thisMonth()) || l[0]).month;
  /* the card a purchase was made with: its last 4 digits; the bank page can show one card at a time */
  window.mnCardOf = (t) => window.ArnakAccounts.card(t && t.card);
  window.mnCardOk = (t) => { const c = window.MN_VIEW && window.MN_VIEW.card; if (t && t.tab === 'Bank') return !c; /* what left the bank directly is on no card: only the list of everything has it */ return !c || window.mnCardOf(t) === c; };
  const month = (d) => window.MN_VIEW.buyMonth || (d.data.length ? window.mnLatest([...new Set(d.data.map((t) => t.date.slice(0, 7)))].sort().reverse().map((month) => ({ month }))) : '');
  const buyRows = () => { const d = dash.data('spent_rows'); if (d.status !== 'ok') return null; const m = month(d); const c = window.MN_VIEW.bankCat; return d.data.filter((t) => (!c || (t.category || 'Other') === c) && window.mnCardOk(t) && t.date.slice(0, 7) === m && t.category !== 'Investing').sort((a, b) => b.date.localeCompare(a.date) || b.row - a.row); };
  const buyLost = () => { const V = window.MN_VIEW, m = month(dash.data('spent_rows')) || window.MNH.thisMonth(); return window.mnLost('spending', (t) => (!V.bankCat || t.why === 'bill' || (t.category || 'Other') === V.bankCat) && window.mnCardOk(t) && t.date.slice(0, 7) === m); };
  dash.draw('buy_count', (e) => { const r = buyRows(), gone = r ? buyLost() : []; e.textContent = r && dash.data('spent_rows').data.length && (r.length || !gone.length) ? $t('purchases.total', { n: r.length, amount: M.ils(r.reduce((s, t) => s + t.amount, 0), true) }) : '—'; M.lost(e, gone, r ? M.spentOf(month(dash.data('spent_rows'))).words : ''); });
  dash.draw('buy_rows', (tb) => {
    const d = dash.data('spent_rows'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (d.status === 'error') { const tr = M.el('tr'); const td = M.el('td', 'mn-err', $t('common.couldntLoadYourPurchases')); td.colSpan = 4; tr.append(td); tb.append(tr); return; }
    const more = (n) => (b) => { const tr = M.el('tr'), td = M.el('td'); td.colSpan = n; td.append(b); tr.append(td); tb.append(tr); return tr; };
    M.parts(buyRows() || [], (r) => {
      const tr = M.el('tr'); tr.dataset.key = String(r.row);
      const a = M.el('span', 'mn-act'); const nm = M.el('span', null, r.merchant); const sm = M.el('small', null, HE_CAT[r.category] || r.category); sm.append(M.el('span', 'mn-dt-m', ' · ' + M.dayShort(r.date))); nm.append(sm);
      a.append(M.brand(r.merchant, r.category), nm); const td = M.el('td'); td.append(a);
      tr.append(td, M.el('td', null, M.dayShort(r.date)), M.el('td', 'mn-sub', r.what), M.el('td', 'n', M.ils(-r.amount, true)));
      tb.append(tr);
    }, more(4));
  });
})();

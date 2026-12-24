/* ---------- ArnakDeposits: money moved in/out of Excellence ----------
   From the sheet: 'Earlier history' (before July 2024) + 'Ledger' + bank transfers still on their way. The original record in the
   app's shared database (data/deposits) is kept as it was and is used only until the sheet has answered, or if it has no ledger.
   Nothing is kept on the device: amounts are financial data. The copy earlier versions left in this browser is removed. */
(function () {
  let list = [];
  try { localStorage.removeItem('arnak.deposits'); } catch (e) { /* private window */ }
  const clean = (a) => (Array.isArray(a) ? a : []).filter((r) => r && /^\d{4}-\d\d-\d\d$/.test(String(r.d)) && isFinite(r.a)).map((r) => ({ d: String(r.d), a: Number(r.a) }));
  /* new deposits change the charts and the cash flow (bank transfers into the account are not spending): recompute everything */
  const redraw = () => { if (window.dash) { try { window.dash.setParams({}); } catch (e) {} } };
  const fromSheet = () => {
    if (!window.dash || !window.ArnakInvest) return null;
    const L = window.dash.data('ledger'), E = window.dash.data('earlier'), B = window.dash.data('bank'), S = window.dash.data('st_positions');
    if (L.status !== 'ok' || !L.data.length || E.status !== 'ok') return null;
    const last = S.status === 'ok' && S.data.length ? S.data.reduce((m, r) => (r.date > m ? r.date : m), '') : '';
    const way = B.status === 'ok' && last ? window.ArnakInvest.inTransit(B.data, L.data, last) : [];
    return [...E.data.map((r) => ({ d: r.date, a: r.amount, q: r.status })), ...window.ArnakInvest.flows(L.data).concat(way).map((r) => ({ d: r.date, a: r.amount, q: r.status }))].sort((x, y) => (x.d < y.d ? -1 : 1));
  };
  window.ArnakDeposits = { list: () => fromSheet() || list };
  (async () => {
    const doc = await window.ArnakPlatform.record('deposits').catch(() => null); if (!doc) return;
    const snap = await Promise.race([doc.get(), new Promise((res) => setTimeout(() => res(null), 8000))]).catch(() => null);
    if (!snap || !snap.exists) return;
    const next = clean((snap.data() || {}).list);
    if (JSON.stringify(next) === JSON.stringify(list)) return;
    list = next;
    redraw();
  })();
})();

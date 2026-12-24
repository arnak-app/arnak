/* Arnak · what the accounts of a file will hold once it is imported, to compare with what the broker says. Reads only: the Sheet's rows and the new ones go through the same reader and engine as the investment book.
   → [{ id, name, currency, cash: [{ currency, amount }], holdings: [{ symbol, quantity }] }] */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, M = node ? require('../core/money.js') : root.ArnakMoney, R = node ? require('../core/records.js') : root.ArnakRecords, B = node ? require('../core/book.js') : root.ArnakBook, P = node ? require('./plan.js') : root.ArnakImportPlan;
  function after({ plan, tabs, read, today }) {
    const accs = plan.accounts.map((a) => ({ type: '', tax: '', value: null, date: '', ...a })), tab = plan.kind === 'positions' ? 'Positions' : 'Activity', plain = { decimal: '.', order: 'YMD' };
    const fresh = [P.heads(tab, plan.kind), ...(plan.write[tab] || []).map((r) => r.map((c) => String(c == null ? '' : c).replace(/^'/, '')))], all = (name, how) => [...how((tabs || {})[name] || [], accs, { ...read, all: true }).rows, ...(name === tab ? how(fresh, accs, { ...plain, all: true }).rows : [])];
    const activity = all('Activity', R.activity), held = all('Positions', R.positions).filter((p) => p.date <= today), last = {}; for (const p of held) if (!(last[p.account] >= p.date)) last[p.account] = p.date;
    const positions = held.filter((p) => p.date === last[p.account]);
    return accs.map((a) => { const x = B.build({ accounts: [a], activity: activity.filter((r) => r.account === a.id), positions: positions.filter((p) => p.account === a.id), rates: M.book([]), base: a.currency, day: today, today }).accounts[0]; return { id: a.id, name: a.name, currency: a.currency, known: !x.unknown, cash: x.cash.map((c) => ({ currency: c.currency, amount: c.amount })), holdings: x.holdings.map((h) => ({ symbol: h.symbol, quantity: h.quantity })) }; });
  }
  if (node) module.exports = { after }; else root.ArnakImportAfter = after;
})(typeof window !== 'undefined' ? window : globalThis);

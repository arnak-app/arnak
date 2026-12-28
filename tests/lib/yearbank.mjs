// The Year page counts what left the bank directly (rent, a standing order) since the version after 2026.12.8. An older version's year, with those lines added by hand:
// everything else of the year must stay exactly as it was. Runs in the page. The new version is asked nothing: its own figure is compared.
const YEAR = `(() => {
  const D = (id) => (window.dash.data(id) || {}).data || [], months = window.MNH.yearMonths(), cur = window.MNH.thisMonth(), at = (r) => String(r.date).slice(0, 7);
  const bank = window.mnFlows(D('transactions'), D('income'), D('bank')).direct.map((b) => ({ date: b.date, amount: b.amount, category: 'Other' })), rows = D('transactions').filter((t) => t.category !== 'Investing').concat(bank).filter((t) => months.includes(at(t))), sum = (f) => rows.filter(f).reduce((s, t) => s + t.amount, 0);
  const total = sum(() => true), travel = sum((t) => t.category === 'Travel'), days = months.filter((m) => m !== cur).map((m) => sum((t) => at(t) === m && t.category !== 'Travel' && t.category !== 'Subscriptions')).filter((v) => v > 0);
  return [{ total, travel, hobbies: sum((t) => t.category === 'Hobbies'), travel_share: total ? travel / total : 0, avg_everyday: days.length ? days.reduce((a, b) => a + b, 0) / days.length : 0 }];
})()`;
export const oldYear = (p) => p.evaluate(`(() => { let has = false; try { has = window.dash.data('spent_rows').status === 'ok'; } catch (e) { /* an older version doesn't know it */ } return has ? null : JSON.stringify(${YEAR}); })()`);

// sold: two more securities that were bought and sold completely, one with a profit and one with a loss
// The invented US household as the tabs of the investment book, made from its CSV files. debts: rows for the Debts tab
import fs from 'node:fs'; import path from 'node:path'; import { ROOT } from './build.mjs';
const csv = (f) => fs.readFileSync(path.join(ROOT, 'demo/us/investments', f), 'utf8').trim().split(/\r?\n/).map((l) => l.split(','));
export function bookTabs({ debts = null, method = 'average', drop = [], sold = false } = {}) {
  const retire = ['northway-roth', 'keystone-401k'], cur = csv('securities.csv'), px = csv('prices.csv'), n = px[0].length;
  const tabs = {
    Accounts: [['Account ID', 'Name', 'Institution', 'Type', 'Group', 'Currency', 'Tax', 'Detail', 'Status', 'Cost method', 'Value', 'As of', 'Note'], ...csv('accounts.csv').slice(1).map(([id, name, inst, type, c, tax]) => [id, name, inst, type, retire.includes(id) ? 'retirement' : 'investments', c, tax, 'movements', 'Open', method, '', '', '']),
      ['savings', 'Clearwater Bank · high-yield savings', 'Clearwater Bank', 'Savings account', 'bank', 'USD', '', 'value', 'Open', '', '$24,137.38', '2026-12-18', '']],
    Activity: [['Date', 'Account', 'Type', 'Symbol', 'Quantity', 'Price', 'Amount', 'Currency', 'Fee', 'Tax', 'Link', 'Import', 'Fingerprint', 'Status', 'Note'], ...csv('activity.csv').slice(1).map(([acc, date, type, sym, qty, price, c, amount, fee, ...note]) => [date, acc, type, sym, qty, price, amount, c, fee, '', '', '', '', '', note.join(',')])],
    Securities: [['Symbol', 'Name', 'Type', 'Currency', 'Google symbol', 'Price now', 'Price date', 'Typed price', 'Typed date'], ...cur.slice(1).map((r) => [...r, '', '', '', '', ''])],
    Rates: px.map((r, i) => (i ? [r[0], r[n - 2], r[n - 1]] : ['Date', 'GBP/USD', 'EUR/USD'])), Prices: px.map((r) => r.slice(0, n - 2)),
  };
  if (sold) {
    const I = 'northway-individual', act = (d, t, s, q, p, a) => tabs.Activity.push([d, I, t, s, q, p, a, 'USD', '0', '', '', '', '', '', '']); act('2025-03-07', 'deposit', '', '', '', '2100'); act('2025-03-10', 'buy', 'VERD', '20', '48.20', '-964'); act('2025-09-15', 'dividend', 'VERD', '', '', '18'); act('2026-03-16', 'sell', 'VERD', '-20', '63.75', '1275'); act('2025-06-12', 'buy', 'QUIL', '15', '72.40', '-1086'); act('2026-02-10', 'sell', 'QUIL', '-15', '58.20', '873');
    tabs.Securities.push(['VERD', 'Verdant Water Systems', 'Stock', 'USD', '', '', '', '', ''], ['QUIL', 'Quillon Retail Group', 'Stock', 'USD', '', '', '', '', '']); const go = (d, a, p, b, q) => (p + (q - p) * (Date.parse(d) - Date.parse(a)) / (Date.parse(b) - Date.parse(a))).toFixed(2); tabs.Prices = tabs.Prices.map((r, i) => (i ? [...r, go(r[0], '2025-03-10', 48.2, '2026-03-16', 63.75), Math.max(20, go(r[0], '2025-06-12', 72.4, '2026-02-10', 58.2)).toFixed(2)] : [...r, 'VERD', 'QUIL']));
  }
  if (debts) tabs.Debts = [['ID', 'Name', 'Type', 'Currency', 'Balance', 'As of', 'Cards', 'Payment words', 'Status', 'Note'], ...debts]; for (const d of drop) delete tabs[d]; return tabs;
}

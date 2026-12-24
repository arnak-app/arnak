// Read only, offline. Shows how this release will understand another owner's accounts, cards and bank lines, before anything is installed.
// Input: one private JSON file made for this check. Output: row numbers and decisions, never names or numbers from the file.
import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { resolve } from 'node:path'; import { pathToFileURL } from 'node:url';
const A = createRequire(import.meta.url)('../app/core/accounts.js');
export const EXAMPLE = {
  accounts: [{ account: 'Second bank', type: 'Bank account' }, { account: 'Old policy', type: '' }],       // every row of the Investments tab
  bankWriters: 1,                                                                                         // how many bank accounts write to the Bank tab
  cardsUsed: ['0000', 2222],                                                                              // the different values of the Card column
  bankLines: ['VISA CAL', 'Rent'],                                                                        // the different texts of the Bank tab
  cardBillLines: ['VISA CAL'],                                                                            // those of them that are a card's monthly bill, by the owner's word
  settings: { cards: ['0000', '1111'], cardOrder: ['0000'], hiddenCards: [], accounts: {}, removedPages: [] },
  pagesInUse: ['summary', 'bank', 'stocks', 'year', 'subs', 'ins', 'pension'],                            // what the owner sees today, menus and "More" together
  movedPages: [],                                                                                         // pages whose content now sits inside another page, for example ['summary']
  purchases: 1200,
};
const PAGES = ['summary', 'bank', 'stocks', 'year', 'globe', 'subs', 'ins', 'pension'], WORDS = /bank|account|deposit|pension|provident|kupa|gemel|hishtalmut|study|insur|broker|excellence|stock|fund|etf|בנק|עו["״]ש|עובר ושב|פיקדון|פנסיה|גמל|השתלמות|ביטוח|מנהלים|השקעות|מניות|קרן|ברוקר/i;
export function assess(p) {
  const out = [], s = p.settings || {}, say = (level, text) => out.push([level, text]), list = (a) => a.join(', ');
  const me = { accounts: s.accounts || {}, cardOrder: s.cardOrder, hiddenCards: s.hiddenCards, cards: Object.fromEntries((s.cards || []).map((c) => [c, {}])) };
  const rows = p.accounts || [], kinds = {}; rows.forEach((r, i) => (kinds[A.kind(r, me)] ??= []).push(i + 1));
  for (const [k, n] of Object.entries(kinds)) say('READ', 'Investments rows counted as ' + { main: 'the detailed broker account', invest: 'other investments', bank: 'bank accounts', pension: 'pension and savings' }[k] + ': ' + list(n));
  const unsure = rows.map((r, i) => (!(me.accounts[r.account]) && !WORDS.test((r.account || '') + ' ' + (r.type || '')) ? i + 1 : 0)).filter(Boolean);
  if (unsure.length) say('ASK', 'No known word in Investments rows ' + list(unsure) + ': counted as savings unless the owner says otherwise (settings key "accounts")');
  const exc = (r) => /^Excellence/i.test(String(r.account || '').trim()), at = (f) => rows.map((r, i) => (f(r) ? i + 1 : 0)).filter(Boolean);
  const second = at((r) => exc(r) && A.kind(r, me) !== 'main'); if (second.length) say('ASK', 'Rows that start with Excellence but are read as a separate account, by their value only: ' + list(second) + '. Right? Their trades and statements must never enter the Ledger: they would count twice');
  const whole = at((r) => A.kind(r, me) === 'main' && !A.holding(r)); if (whole.length) say('ASK', 'Rows that start with Excellence and name no security: ' + list(whole) + '. They count in the main account. If one is a whole second account, write it as "invest" in the settings key "accounts"; if the Ledger already lists what is in it, it would count twice');
  const kept = at((r) => A.holding(r) && me.accounts[String(r.account).trim()]); if (kept.length) say('STOP', 'The settings key "accounts" can\'t move rows ' + list(kept) + ': they are holdings of the main account, which the Ledger lists. Remove the setting, or give a holding of another account a name like "Excellence 2 · …"');
  const names = rows.map((r) => r.account), twice = names.map((n, i) => (names.indexOf(n) !== i ? i + 1 : 0)).filter(Boolean); if (twice.length) say('ASK', 'Investments rows with a name used before: ' + list(twice) + '. Two accounts, or one counted twice?');
  if (p.bankWriters > 1) say('STOP', 'More than one account writes to the Bank tab: only the newest balance would show. Keep one there and give the others a row in Investments. See docs/accounts-proposal.md');
  const shown = A.cards(me, Object.fromEntries((p.cardsUsed || []).map((c) => [A.card(c), '9999']).filter((x) => x[0])), ''), order = (s.cardOrder || []).map(A.card), added = shown.filter((c) => order.length && !order.includes(c.id)).length;
  say('READ', 'Cards that will show: ' + shown.length); if (added) say('ASK', added + ' of them are not in the owner\'s card order. Older releases left such cards out on the phone. Add them to cardOrder, or to hiddenCards if they were left out on purpose');
  const cfg = (s.cards || []).map(A.card), lost = order.filter((c) => !cfg.includes(c)).length; if (lost) say('INFO', lost + ' in the card order are not in the card list: skipped safely, unless they appear in purchases');
  const lines = p.bankLines || [], bills = new Set(p.cardBillLines || []), miss = lines.map((l, i) => (bills.has(l) && !A.cardBill(l, me) ? i + 1 : 0)).filter(Boolean), wrong = lines.map((l, i) => (!bills.has(l) && A.cardBill(l, me) ? i + 1 : 0)).filter(Boolean);
  if (miss.length) say('STOP', 'Card bills that would be counted as spending a second time, bank lines ' + list(miss) + ': add their words to the settings key "cardBills"');
  if (wrong.length) say('ASK', 'Bank lines read as card bills and left out of spending: ' + list(wrong) + '. Is that right?');
  const moved = p.movedPages || [];
  if (moved.length) say('STOP', 'Pages whose content was moved into another page: ' + list(moved) + '. No setting does this. Port the owner\'s own code, show the content once, and keep the start page');
  if ((p.pagesInUse || PAGES).indexOf('summary') < 0 || (s.removedPages || []).includes('summary')) say('STOP', 'The owner has no separate Summary page. This release always has one, and removedPages can\'t take it out: it needs the owner\'s own code');
  const gone = (s.removedPages || []).map(String), off = PAGES.filter((x) => x !== 'summary' && !moved.includes(x) && !(p.pagesInUse || PAGES).includes(x) && !gone.includes(x)); if (off.length) say('STOP', 'Pages the owner does not have today and this release would bring: ' + list(off) + '. Add them to removedPages, unless the owner asks for them');
  const extra = (p.pagesInUse || []).filter((x) => !PAGES.includes(x)).length; if (extra) say('STOP', extra + ' of the owner\'s pages do not exist in this release: port them before upgrading');
  if (p.purchases > 100000) say('INFO', 'More than 100,000 purchases: not tested'); else if (p.purchases > 15000) say('INFO', 'The pages handle this many purchases. The first load depends on the connector, and the assistant may not take the whole list');
  return out;
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv[2] === '--example') console.log(JSON.stringify(EXAMPLE, null, 2));
  else try {
    const r = assess(JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''))); for (const [l, t] of r) console.log(l.padEnd(5), t);
    console.log('Nothing was changed. This does not authorize an upgrade.'); process.exitCode = r.some((x) => x[0] === 'STOP') ? 2 : 0;
  } catch { console.error('Usage: node tools/profile-check.mjs PRIVATE_PROFILE.json   (or --example for the format). Keep the file outside the repository.'); process.exitCode = 1; }
}

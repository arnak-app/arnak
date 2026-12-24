// One conversation with the assistant, played by a pretend AI: greeting, suggestions, every tool, an approved change, errors. Records what is said, shown and written.
import { openPage } from './browser.mjs';
const SAY = (lang) => (lang === 'en' ? 'Here is the answer.\n>> What next?\n>> And then?' : 'הנה התשובה.\n>> מה עכשיו?\n>> ואז?');
export async function talk(browser, file, { phone = false, lang = 'he', state = {}, shot = null } = {}) {
  const { page: p, ctx, errors } = await openPage(browser, file, { phone, state: { ...state }, init: `window.__AI = { asked: [], results: [], answers: [] };` }); p.setDefaultTimeout(5000);
  const out = {}, text = (s) => p.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetWidth).map((e) => e.innerText.trim()), s), wait = (ms) => p.waitForTimeout(ms);
  await p.evaluate(() => window.akApi.open()); await wait(500); out.hello = await text('.ak-panel'); out.labels = await p.evaluate(() => [...document.querySelectorAll('.ak-panel [aria-label],.ak-panel [title],.ak-panel textarea')].map((e) => [e.getAttribute('aria-label'), e.title, e.placeholder].join('|'))); if (shot) await shot(p, 'hello');
  const row = await p.evaluate(() => { const t = window.dash.data('transactions').data.at(-1); return { row: t.row, merchant: t.merchant }; });
  const ask = async (q, step, ms = 700) => { await p.evaluate((s) => { window.__AI.answers.push(s); }, step); await p.fill('.ak-in', q); await p.evaluate(() => document.querySelector('.ak-form').requestSubmit()); await wait(ms); };
  await ask('a question', { text: SAY(lang), tools: [['show_chart', { type: 'bars', title: 'Chart', labels: ['a', 'b'], values: [5, 9] }], ['market_news', { objective: 'news', queries: ['x'] }], ['read_article', { url: 'https://example.com/a' }]] }); out.answer = await text('.ak-msg'); out.follow = await text('.ak-follow button');
  await ask('change it', { text: SAY(lang), tools: [['change_purchase', { ...row, changes: [{ field: 'category', value: 'Travel' }, { field: 'amount', value: 12 }] }]] }); out.card = await text('.ak-change'); if (shot) await shot(p, 'change');
  await p.evaluate(() => { window.__SHEET.fail = false; [...document.querySelectorAll('.ak-tyes')].at(-1).click(); }); await wait(300); out.done = await text('.ak-change'); out.writes = await p.evaluate(() => window.__WRITES.map((w) => [w.tool, w.input.range, w.input.values]));
  for (const e of ['rate_limited', 'cancelled', 'something_else']) await ask('again', { error: e }, 350); out.errors = await text('.ak-msg.note');
  await ask('show me', { text: SAY(lang), tools: [['highlight', { section: 'worth', text: 'Look' }], ['open_page', { page: 'bank' }]] }, 1500); out.page = await p.evaluate(() => [...document.querySelectorAll('.mn-page')].find((x) => !x.hidden).id);
  out.ai = await p.evaluate(() => ({ asked: window.__AI.asked, results: window.__AI.results })); out.pageErrors = errors.slice(); await ctx.close(); return out;
}

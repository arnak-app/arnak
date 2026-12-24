// Opens a test page in a headless browser with the clock frozen and every network request blocked.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
function loadPlaywright() {
  for (const p of ['playwright', '/opt/npm-tools/node_modules/playwright']) { try { return require(p); } catch (e) {} }
  throw new Error('playwright not found: run "npm install" in tests/');
}
export const { chromium } = loadPlaywright();
export const NOW = '2026-12-21T10:00:00+02:00';
export async function openPage(browser, file, { phone = false, init = null, w, h, state = {}, early = null } = {}) {
  const ctx = await browser.newContext(phone ? { viewport: { width: w || 390, height: h || 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'Asia/Jerusalem', locale: 'he-IL' }
    : { viewport: { width: w || 1440, height: h || 900 }, timezoneId: 'Asia/Jerusalem', locale: 'he-IL' });
  const blocked = [];
  await ctx.route('**/*', (route) => { const u = route.request().url(); if (u.startsWith('file:')) return route.continue(); blocked.push(u); return route.abort(); });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(NOW));
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((s) => { try { localStorage.clear(); localStorage.setItem('arnak.state', JSON.stringify({ greetLast: '2099-01-01', ...s })); } catch (e) {} }, state);
  if (init) await page.addInitScript(init);
  await page.goto('file://' + file);
  if (early) await early(page);
  await page.waitForFunction(() => window.dash && window.dash.data('worth').status !== 'loading', null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  /* SLOW=10: the page runs ten times slower, to see that a test doesn't depend on the computer's speed */
  if (process.env.SLOW) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOW) });
  return { page, ctx, errors, blocked };
}

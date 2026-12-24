// Arnak Bank: read-only access to Bank Hapoalim and Isracard for Claude.
// Based on israeli-bank-mcp (github.com/mottibec/israeli-bank-mcp), reviewed and trimmed:
// - only Hapoalim and Isracard; no two-factor or phone-number tool
// - logins come only from the Claude app's extension settings (never from the chat)
// - uses the Mac's own Google Chrome, hidden; nothing is downloaded at run time
// - account numbers are shortened to their last 4 digits before anything reaches the chat
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CompanyTypes, createScraper } from 'israeli-bank-scrapers';
import { z } from 'zod';

const SOURCES = {
  hapoalim: { company: CompanyTypes.hapoalim, label: 'Bank Hapoalim', creds: { userCode: 'HAPOALIM_USERCODE', password: 'HAPOALIM_PASSWORD' } },
  isracard: { company: CompanyTypes.isracard, label: 'Isracard', creds: { id: 'ISRACARD_ID', card6Digits: 'ISRACARD_CARD6', password: 'ISRACARD_PASSWORD' } },
  amex: { company: CompanyTypes.amex, label: 'American Express', creds: { id: 'AMEX_ID', card6Digits: 'AMEX_CARD6', password: 'AMEX_PASSWORD' } },
};
const env = (k) => (process.env[k] || '').trim();
const isSet = (v) => v && !/^\$\{/.test(v);
const secrets = () => Object.values(SOURCES).flatMap((s) => Object.values(s.creds).map(env)).filter((v) => isSet(v) && v.length >= 3);
const scrub = (msg) => { let m = String(msg || ''); for (const v of secrets()) m = m.split(v).join('•••'); return m.slice(0, 400); };
const mask = (n) => (n ? '••' + String(n).slice(-4) : '');
// hide ID-like numbers (7+ digits) that banks put in transfer notes
const hideIds = (t) => (t == null ? t : String(t).replace(/\d{7,}/g, '•••').replace(/\s{2,}/g, ' ').trim());
const fail = (code, message) => ({ content: [{ type: 'text', text: JSON.stringify({ ok: false, error: code, message: scrub(message) }) }], isError: true });

function credsFor(key) {
  const s = SOURCES[key], out = {}, missing = [];
  for (const [field, name] of Object.entries(s.creds)) { const v = env(name); if (isSet(v)) out[field] = v; else missing.push(field); }
  // Amex and Isracard share one account on Isracard's website: with no separate Amex login, reuse the Isracard one.
  if (key === 'amex' && missing.length) {
    const iso = credsFor('isracard');
    if (!iso.missing.length) return { out: { ...iso.out, ...out }, missing: [], shared: true };
  }
  return { out, missing };
}

const server = new McpServer({ name: 'Arnak Bank', version: '1.1.1' });

server.registerTool(
  'list-accounts',
  {
    title: 'Which accounts are set up',
    description: 'Shows whether the Bank Hapoalim, Isracard and American Express logins are filled in. Never shows the logins themselves.',
    inputSchema: {},
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  async () => ({ content: [{ type: 'text', text: JSON.stringify(Object.fromEntries(Object.entries(SOURCES).map(([k, s]) => [k, { name: s.label, ready: credsFor(k).missing.length === 0 }]))) }] })
);

server.registerTool(
  'fetch-transactions',
  {
    title: 'Get transactions and balance',
    description: 'Logs in to Bank Hapoalim, Isracard or American Express in a hidden Chrome window and reads transactions (and the bank balance) since a date. Read-only: it cannot move money or change anything. Takes 20–90 seconds.',
    inputSchema: {
      account: z.enum(['hapoalim', 'isracard', 'amex']).describe('Which account to read'),
      since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Start date YYYY-MM-DD. Default: 30 days ago. At most one year back.'),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
  },
  async ({ account, since }) => {
    const s = SOURCES[account];
    const { out, missing } = credsFor(account);
    if (missing.length) return fail('NOT_SET_UP', `${s.label} login is not filled in${account === 'amex' ? ' (and the Isracard login is not filled in either)' : ''}. Open Claude → Settings → Extensions → Arnak Bank → Configure.`);
    const set = env('CHROME_PATH');
    const pf = process.env.PROGRAMFILES || 'C:\\Program Files', pf86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', lad = process.env.LOCALAPPDATA || '';
    const guesses = process.platform === 'win32'
      ? [pf + '\\Google\\Chrome\\Application\\chrome.exe', pf86 + '\\Google\\Chrome\\Application\\chrome.exe', lad + '\\Google\\Chrome\\Application\\chrome.exe']
      : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', (process.env.HOME || '') + '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
    const chrome = [isSet(set) ? set : null, ...guesses].find((x) => x && fs.existsSync(x));
    if (!chrome) return fail('NO_CHROME', 'Google Chrome was not found on this computer. Install Chrome, or put its location in the extension settings.');
    const yearAgo = new Date(Date.now() - 365 * 864e5);
    let start = since ? new Date(since + 'T00:00:00Z') : new Date(Date.now() - 30 * 864e5);
    if (isNaN(start)) return fail('BAD_DATE', 'Use a date like 2026-11-01.');
    if (start < yearAgo) start = yearAgo;
    try {
      const scraper = createScraper({ companyId: s.company, startDate: start, combineInstallments: false, showBrowser: false, executablePath: chrome, defaultTimeout: 60000, verbose: false });
      const r = await scraper.scrape(out);
      if (!r.success) return fail(r.errorType || 'LOGIN_FAILED', (r.errorMessage || `${s.label} did not accept the login or the page changed.`) + (account === 'amex' && credsFor('amex').shared ? ' (Tried your Isracard login on the Amex site. If it keeps failing, fill in the 6 digits of the Amex card in the American Express fields.)' : ''));
      const accounts = (r.accounts || []).map((a) => ({
        account: mask(a.accountNumber),
        balance: a.balance ?? null,
        transactions: (a.txns || []).map((t) => ({
          date: (t.date || '').slice(0, 10),
          charged_date: (t.processedDate || '').slice(0, 10),
          description: hideIds(t.description),
          amount: t.chargedAmount,
          original_amount: t.originalAmount,
          original_currency: t.originalCurrency,
          installment: t.installments ? `${t.installments.number}/${t.installments.total}` : null,
          status: t.status,
          memo: hideIds(t.memo) || null,
          // stable per-transaction reference: a short hash of source + account + the bank's own id (no raw ids leave the computer)
          ref: t.identifier != null && String(t.identifier).trim() !== '' ? createHash('sha256').update(account + '|' + a.accountNumber + '|' + String(t.identifier)).digest('hex').slice(0, 12) : null,
        })),
      }));
      return { content: [{ type: 'text', text: JSON.stringify({ ok: true, source: s.label, since: start.toISOString().slice(0, 10), accounts }) }] };
    } catch (e) {
      return fail('SCRAPER_ERROR', e && e.message);
    }
  }
);

await server.connect(new StdioServerTransport());

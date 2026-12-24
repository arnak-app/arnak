// Based on israeli-bank-mcp (github.com/mottibec/israeli-bank-mcp), reviewed and trimmed:
// - logins come only from the Claude app's extension settings (never from the chat)
// - uses the computer's own Google Chrome, hidden; nothing is downloaded at run time
// - account numbers are shortened to their last 4 digits before anything reaches the chat
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CompanyTypes, createScraper } from 'israeli-bank-scrapers';
import { z } from 'zod';

const SOURCES = {
  leumi: { company: CompanyTypes.leumi, label: 'Bank Leumi', creds: {"username":"EXTRA_LEUMI_USERNAME","password":"EXTRA_LEUMI_PASSWORD"} },
  mizrahi: { company: CompanyTypes.mizrahi, label: 'Mizrahi Bank', creds: {"username":"EXTRA_MIZRAHI_USERNAME","password":"EXTRA_MIZRAHI_PASSWORD"} },
  discount: { company: CompanyTypes.discount, label: 'Discount Bank', creds: {"id":"EXTRA_DISCOUNT_ID","password":"EXTRA_DISCOUNT_PASSWORD","num":"EXTRA_DISCOUNT_NUM"} },
  mercantile: { company: CompanyTypes.mercantile, label: 'Mercantile Bank', creds: {"id":"EXTRA_MERCANTILE_ID","password":"EXTRA_MERCANTILE_PASSWORD","num":"EXTRA_MERCANTILE_NUM"} },
  max: { company: CompanyTypes.max, label: 'Max', creds: {"username":"EXTRA_MAX_USERNAME","password":"EXTRA_MAX_PASSWORD"} },
  visaCal: { company: CompanyTypes.visaCal, label: 'Visa Cal', creds: {"username":"EXTRA_VISACAL_USERNAME","password":"EXTRA_VISACAL_PASSWORD"} },
  beinleumi: { company: CompanyTypes.beinleumi, label: 'Beinleumi', creds: {"username":"EXTRA_BEINLEUMI_USERNAME","password":"EXTRA_BEINLEUMI_PASSWORD"} },
  otsarHahayal: { company: CompanyTypes.otsarHahayal, label: 'Otsar Hahayal', creds: {"username":"EXTRA_OTSARHAHAYAL_USERNAME","password":"EXTRA_OTSARHAHAYAL_PASSWORD"} },
  massad: { company: CompanyTypes.massad, label: 'Massad', creds: {"username":"EXTRA_MASSAD_USERNAME","password":"EXTRA_MASSAD_PASSWORD"} },
  yahav: { company: CompanyTypes.yahav, label: 'Bank Yahav', creds: {"username":"EXTRA_YAHAV_USERNAME","nationalID":"EXTRA_YAHAV_NATIONALID","password":"EXTRA_YAHAV_PASSWORD"} },
};
const env = (k) => (process.env[k] || '').trim();
const isSet = (v) => v && !/^\$\{/.test(v);
const secrets = () => Object.values(SOURCES).flatMap((s) => Object.values(s.creds).map(env)).filter((v) => isSet(v) && v.length >= 3);
const scrub = (msg) => { let m = String(msg || ''); for (const v of secrets()) m = m.split(v).join('•••'); return m.slice(0, 400); };
const mask = (n) => (n && String(n).length > 4 ? '••' + String(n).slice(-4) : '');
// hide ID-like numbers (7+ digits) that banks put in transfer notes
const hideIds = (t) => (t == null ? t : scrub(t).replace(/\d{7,}/g, '•••').replace(/\s{2,}/g, ' ').trim());
const fail = (code, message) => ({ content: [{ type: 'text', text: JSON.stringify({ ok: false, error: code, message: scrub(message) }) }], isError: true });

function credsFor(key) {
  const s = SOURCES[key], out = {}, missing = [];
  for (const [field, name] of Object.entries(s.creds)) { const v = env(name); if (isSet(v)) out[field] = v; else missing.push(field); }
  return { out, missing };
}

const server = new McpServer({ name: 'Arnak Extra Banks', version: '0.1.0' });

server.registerTool(
  'list-extra-accounts',
  {
    title: 'Which accounts are set up',
    description: 'Shows whether extra provider logins are filled in. Never shows the logins themselves.',
    inputSchema: {},
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  async () => ({ content: [{ type: 'text', text: JSON.stringify(Object.fromEntries(Object.entries(SOURCES).map(([k, s]) => [k, { name: s.label, ready: credsFor(k).missing.length === 0 }]))) }] })
);

server.registerTool(
  'fetch-extra-transactions',
  {
    title: 'Get transactions and balance',
    description: 'Logs in to one selected provider in a hidden Chrome window and reads transactions (and the bank balance) since a date. Read-only: it cannot move money or change anything. Takes 20–90 seconds.',
    inputSchema: {
      account: z.enum(Object.keys(SOURCES)).describe('Which account to read'),
      since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Start date YYYY-MM-DD. Default: 30 days ago. At most one year back.'),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
  },
  async ({ account, since }) => {
    const s = SOURCES[account];
    const { out, missing } = credsFor(account);
    if (missing.length) return fail('NOT_SET_UP', `${s.label} login is not filled in. Open Claude → Settings → Extensions → Arnak Extra Banks → Configure.`);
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
      if (!r.success) return fail('LOGIN_FAILED', 'Check the provider website before retrying.');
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
    } catch {
      return fail('SCRAPER_ERROR', 'Provider unavailable. Check the website before retrying.');
    }
  }
);

await server.connect(new StdioServerTransport());

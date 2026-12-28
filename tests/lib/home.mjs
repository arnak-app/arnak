// An owner's own Arnak on a pretend Google Sheet, for tests of whole screens: open({ extra: { Accounts: [{…}], Activity: […] }, phone, vp, country, currency, language, prefs }). All data is invented.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { chromium } from './browser.mjs'; import { google, visit } from './fake-google.mjs'; import { STARTER } from '../../tools/lib/sheet.mjs'; import { pack, inside, script } from '../../tools/lib/google.mjs';
import { ROOT } from './build.mjs'; const R = ROOT + '/';
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-')); fs.cpSync(R + 'app', T + '/app', { recursive: true, filter: (x) => path.relative(R + 'app', x) !== 'personal' });
const ver=/2026\.\d+\.\d+/.exec(fs.readFileSync(R+'app/core/version.js','utf8'))[0];
const P = pack({ app: T+'/app', version: ver, tabs: STARTER.tabs, settings: false });
const plain = (c) => (c && c.f ? '=' + c.f : c && c.v !== undefined ? c.v : c);
export const today = new Date().toISOString().slice(0,10);
export const heads = Object.fromEntries(STARTER.tabs.map(t=>[t.name,t.columns.map(c=>c.h)]));
// rows as objects by heading
export const rowsOf=(tab,list)=>list.map(o=>Array.isArray(o)?o:heads[tab].map(h=>o[h]??''));
export const sheet=(extra={})=>[...STARTER.tabs.map(t=>({name:t.name,rows:[t.name in {Rates:1,Prices:1}&&extra[t.name]?extra[t.name][0]:t.columns.map(c=>c.h),...(extra[t.name]?(t.name in {Rates:1,Prices:1}?extra[t.name].slice(1):rowsOf(t.name,extra[t.name])):(t.rows||[]).map(r=>r.map(plain)))]})),{name:'Arnak',rows:[['Arnak'],[],['Currency',''],['x',extra.decimal===','?'1.234,50':'1,234.50']]},...inside(P).map(t=>({name:t.name,hidden:true,cols:Math.max(26,t.columns.length),rows:t.rows.map(r=>r.map(plain))}))];
export const b = await chromium.launch();
export const DESK={device:{viewport:{width:1440,height:900},isMobile:false,hasTouch:false,deviceScaleFactor:1}}, PHONE={device:{}};
export async function open(o={}){ // o: extra, country, currency, language, track, phone, prefs
  const T=sheet(o.extra),away=T.filter(t=>t.name===o.without); away.forEach(t=>T.splice(T.indexOf(t),1)); const G=o.G||google(script(),T); G.day=today; if(!o.G){ G.bring=()=>T.push(...away.splice(0)); // without: a tab that isn't there until bring()
  G.html(); // packet
  G.call('apiSetup',{name:'Sam',country:o.country||'US',language:o.language||'en',currency:o.currency||'USD',timeZone:o.tz||'America/New_York'});
  G.call('apiPrefs',{setup:{v:1,done:true,track:o.track||['bank','cards','invest','savings','pension','loans','subs','ins'],ideas:[],start:null},...(o.prefs||{})},false);
  } // o.G: the Sheet of an earlier open(), on another device
  if(o.fail){ const c=G.call,bad=new RegExp(`^'?${o.fail}'?!`); G.call=(f,...a)=>{ const r=c(f,...a); if(f==='apiRead') a[0].forEach((x,i)=>{ if(bad.test(x)) r.values[i]={error:'Service Spreadsheets failed'}; }); return r; }; } // fail: a tab that can't be read
  const v=await visit(b,G,{device:{...(o.phone?{}:DESK.device),timezoneId:o.tz||'America/New_York',locale:o.language==='he'?'he-IL':'en-US',...(o.vp?{viewport:o.vp}:{})}}); v.G=G;
  if(o.fail) await v.page.evaluate(()=>{window.__may=true}); await v.page.waitForFunction(()=>window.dash&&['worth','transactions'].every(i=>window.__may?dash.data(i).status!=='loading':dash.data(i).status==='ok'),null,{timeout:20000}).catch(async e=>{console.log('NOT READY',v.errors, await v.page.evaluate(()=>document.body.innerText.slice(0,300)))});
  await v.top.waitForTimeout(1200); return v; }
export const D=(v,...ids)=>v.page.evaluate(ids=>Object.fromEntries(ids.map(i=>[i,dash.data(i).data])),ids);
export const issues=v=>v.page.evaluate(()=>mnBookIssues());
export const go=async(v,p)=>{await v.page.evaluate(p=>{const e=document.getElementById('nav-'+p)||document.querySelector(`[data-go="${p}"]`);e&&e.click()},p);await v.top.waitForTimeout(700)};
export const shot = (v, n) => { fs.mkdirSync(R + 'tests/.out', { recursive: true }); return v.top.screenshot({ path: R + 'tests/.out/' + n + '.png' }); };
export const text=(v,s='body')=>v.page.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent||s==='body').map(e=>e.innerText.replace(/\s*\n\s*/g,' | ')).join('\n'),s);

export const prefs = (G) => { const r = (G.rows('App data') || []).find((x) => x[0] === 'prefs'); return r ? JSON.parse(r.slice(1).map((x) => String(x).slice(1)).join('')) : {}; };
/* the same Sheet opened once more: as a second device (keep), or after the first was closed */
export const again = async (v, keep) => { if (!keep) await v.top.close(); const x = await visit(b, v.G, { context: v.context }); x.G = v.G; await x.page.waitForFunction(() => window.dash && dash.data('transactions').status === 'ok', null, { timeout: 20000 }); await x.top.waitForTimeout(1200); return x; };
export const fresh = () => google(script(), sheet());
export const enter = (G, dev = DESK) => visit(b, G, dev);
let bad = 0; export const ok = (n, p, i = '') => { console.log((p ? 'PASS ' : 'FAIL ') + n + (p || i === '' ? '' : '  — ' + JSON.stringify(i).slice(0, 700))); if (!p) bad++; };
export const end = async () => { await b.close(); console.log(bad ? bad + ' failed' : 'All passed.'); process.exit(bad ? 1 : 0); };

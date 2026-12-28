/**
 * Arnak in your own Google Sheet. This script serves the app from this Sheet and reads and writes only this Sheet.
 * Only you can open the page: every function it can call checks that again.
 * The app itself is kept in the hidden tab "App code"; a newer version is installed from a file, in the app's Settings. This script stays the same.
 *
 * @OnlyCurrentDoc
 */
var AD = 'App data', AC = 'App code', CELL = 45000, KEEP = 2;
/* the only places the page may write to. Everything else is read-only for it */
var MAY_ADD = /^(Accounts|Activity|Positions|Securities|Imports|Prices|Rates|Debts)!/;
var MAY_WRITE = [/^(Imports|Securities|Accounts|Activity|Positions|Prices|Rates|Debts)![A-Z]+\d+(:[A-Z]+\d+)?$/, /^Watchlist!A(\d+):(AA|B)\1$/, /^'?Watchlist chart'?!A1(:A1)?$/, /^'Alert settings'!B[2-5]$/];
/* a dark status bar. Not all of these are on Google's list of allowed tags: each is tried, and used only where Google accepts it */
var TAGS = { 'viewport': 'width=device-width,initial-scale=1,viewport-fit=cover', 'apple-mobile-web-app-capable': 'yes', 'mobile-web-app-capable': 'yes', 'theme-color': '#0B0B0D', 'apple-mobile-web-app-status-bar-style': 'black', 'color-scheme': 'dark' };

function onOpen() {
  var he = hebrew_(); SpreadsheetApp.getUi().createMenu(he ? 'ארנק' : 'Arnak').addItem(he ? 'פתיחת ארנק' : 'Open Arnak', 'menuOpen').addSeparator().addItem(he ? 'חזרה לגרסה הקודמת' : 'Go back to the previous version', 'menuBack').addToUi();
}
/* the language of the person's Google account */
function hebrew_() { try { return /^(he|iw)/i.test(Session.getActiveUserLocale()); } catch (e) { return false; } }
function own_() {
  var a = Session.getActiveUser().getEmail(), e = Session.getEffectiveUser().getEmail();
  if (!a || a !== e) throw new Error('This Arnak is private');
}
function page_(html) {
  var out = HtmlService.createHtmlOutput(html).setTitle('Arnak'); Object.keys(TAGS).forEach(function (n) { try { out.addMetaTag(n, TAGS[n]); } catch (e) { /* not allowed by Google */ } }); return out;
}
function json_(v) { return JSON.stringify(v).replace(/</g, '\\u003c'); }
/* the page: a small loader with the owner's choices, and the Summary's figures as they were read last, with their time. The page shows those at once and asks for new ones.
   All of it comes from what this script keeps (see "a quick opening"), so the Sheet isn't opened here. Google tells browsers not to store the page */
function doGet() {
  try { own_(); } catch (e) { return HtmlService.createHtmlOutput('<p style="font:16px sans-serif">This Arnak is private.</p>'); }
  var p = PropertiesService.getScriptProperties().getProperties(), t = kept_(p, 'open'), b = null; try { b = t && JSON.parse(unzip_(t)); } catch (e) { /* made again below */ }
  if (!b) { b = packet_(SpreadsheetApp.getActive()); if (!b) return page_(FIRST.replace('__URL__', json_(address_(p)))); }
  var boot = { version: b.version, previous: b.previous, sha: b.sha, groups: b.groups, setup: b.setup, used: b.used, settings: b.settings, decimal: b.decimal, prefs: b.prefs, url: address_(p) || b.url, last: b.settings ? kept_(p, 'last') : '', ask: !!b.ask };
  return page_('<!DOCTYPE html><html lang="en"><head><style>' + b.shell + '</style></head><body><div id="wait" role="status" aria-label="Opening Arnak"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><i class="d"></i><i class="n"></i></div><script>window.__BOOT=' + json_(boot) + ';</scr' + 'ipt>' + app_(b) + '<script>' + b.loader + '</scr' + 'ipt></body></html>');
}
/* the app's own files come with the page when this script has them at hand: an iPhone that opens the page from its icon doesn't keep them, and asking for them afterwards costs a second and a half. Not during the setup, which should appear first */
function app_(b) { var x = b.settings ? fast_(b.version) || filed_(b.version) : ''; return x ? '<script>window.__APP=' + json_(x) + ';</scr' + 'ipt>' : ''; }
function url_() { try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; } }
/* the owner's address. Google tells it rightly only to the page itself: asked from the Sheet's menu it gave another address, which opens nothing (seen on 28 December 2026). So the page keeps it here at each opening, and the menu shows only that one */
var MENU = false;
function address_(kept) {
  var was = '', now = MENU ? '' : url_(); try { was = (kept || PropertiesService.getScriptProperties().getProperties()).address || ''; } catch (e) { /* asked again at the next opening */ }
  if (/\/exec$/.test(now) && now !== was) { try { PropertiesService.getScriptProperties().setProperty('address', now); } catch (e) { /* shown, not kept */ } } return now || was;
}
/* how this Sheet writes amounts, 1,234.50 or 1.234,50: from the example in the tab Arnak */
function decimal_(ss) { var s = ss.getSheetByName('Arnak'), m = s && /1\D?234([.,])5/.exec(s.getRange(4, 2).getDisplayValue()); return m ? m[1] : '.'; }

/* ---------- what the page may call ---------- */
/* many ranges in one request. The hidden tab Index says, by formula, which tabs hold only headings: those are not opened at all */
function apiRead(ranges, withPrefs, keep) {
  own_(); var ss = SpreadsheetApp.getActive(); if (ranges.some(function (r) { return /^Transactions!/.test(r); })) pays_(ss); var tabs = index_(ss, ranges);
  var values = ranges.map(function (r) { try { return { rows: rows_(ss, r, tabs) }; } catch (e) { return { error: String(e && e.message || e).slice(0, 120) }; } });
  if (keep) last_(ranges, values);
  return { values: values, prefs: withPrefs ? packet_(ss).prefs : null };
}
function apiWrite(range, values) {
  own_(); if (!MAY_WRITE.some(function (re) { return re.test(range); })) throw new Error('not allowed: ' + String(range).slice(0, 40)); drop_('last');
  return locked_(function (ss) { var p = split_(range); put2_(tab_(ss, p.tab), p.a1, values); return true; });
}
/* null leaves a cell as it is, like in Google's own interface, which the page is written for. setValues would empty it: on 28 December 2026 that took the headings of Prices and Rates. So only the other cells are written, in blocks. Missing rows and columns are added */
function put2_(s, a1, values) {
  var m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(a1), num = function (t) { return t.split('').reduce(function (n, x) { return n * 26 + x.charCodeAt(0) - 64; }, 0); }, c = num(m[1]), r = +m[2], h = values.length, w = values.reduce(function (n, x) { return Math.max(n, x.length); }, 0);
  if (h > (m[4] ? +m[4] - r : 0) + 1 || w > (m[3] ? num(m[3]) - c : 0) + 1) throw new Error('more values than cells');
  var wide = s.getMaxColumns(), cols = c + w - 1 - wide, rows = r + h - 1 - s.getMaxRows(); if (rows > 0) s.insertRowsAfter(s.getMaxRows(), rows);
  if (cols > 0) s.insertColumnsAfter(wide, cols);
  /* a new column takes over the look of the one before it, and dates would then show as 45649.99 and not be read (clearFormat doesn't help, seen on 28 December 2026).
     So a history of prices or rates gets its look here: the day, and the number beside it */
  if (r === 1 && /^(Prices|Rates)$/.test(s.getName())) values[0].forEach(function (x, i) { if (/^(Date$|=QUERY\(GOOGLEFINANCE)/.test(x)) { s.getRange(1, c + i, s.getMaxRows(), 1).setNumberFormat('yyyy-mm-dd'); if (i + 1 < w) s.getRange(1, c + i + 1, s.getMaxRows(), 1).setNumberFormat('General'); } });
  var kept = values.map(function (x) { var t = ''; for (var i = 0; i < w; i++) t += x[i] == null ? '-' : 'x'; return t; });
  for (var i = 0, j; i < h; i = j) {
    for (j = i + 1; j < h && kept[j] === kept[i];) j++;
    for (var re = /x+/g, k; (k = re.exec(kept[i]));) s.getRange(r + i, c + k.index, j - i, k[0].length).setValues(values.slice(i, j).map(function (x) { return x.slice(k.index, k.index + k[0].length); }));
  }
}
/* rows below the last one, for an import. Read as typed, like a person's own typing */
function apiAppend(range, values) {
  own_(); if (!MAY_ADD.test(range)) throw new Error('not allowed: ' + String(range).slice(0, 40)); drop_('last');
  return locked_(function (ss) { var s = tab_(ss, split_(range).tab), r = s.getLastRow() + 1, more = r + values.length - 1 - s.getMaxRows(); if (more > 0) s.insertRowsAfter(s.getMaxRows(), more); s.getRange(r, 1, values.length, values[0].length).setValues(values); return true; });
}
/* one or more choices: merged into what is stored, so two devices don't undo each other. all: the whole set. was: what the page thinks is stored for some of them. If another device was earlier, nothing is saved and the page hears what is there now */
function apiPrefs(patch, all, was) { own_(); return locked_(function (ss) { var now = data_(ss).prefs || {}; if (was && Object.keys(was).some(function (k) { return flat_(now[k]) !== flat_(JSON.parse(was[k])); })) return { behind: true, prefs: now }; var next = all ? patch : merge_(now, patch); put_(ss, 'prefs', next); packet_(ss); return next; }); }
/* the app's own files, still packed: the page unpacks them. Kept for a few hours in Google's fast memory, because reading them from the Sheet takes longer. plain: for a browser that can't unpack. fresh: from the Sheet, after a damaged one */
function apiCode(version, plain, fresh) {
  own_(); var b64 = fresh ? '' : fast_(version) || filed_(version);
  if (!b64) {
    var s = SpreadsheetApp.getActive().getSheetByName(AC), r = s ? codeRow_(s, String(version)) : 0; if (!r) throw new Error('version not found'); b64 = stored_(s, r).b64;
    try { var c = CacheService.getScriptCache(), key = 'app ' + version + ' ', o = {}, m = 0; for (var i = 0; i < b64.length; i += 90000) o[key + m++] = b64.slice(i, i + 90000); c.putAll(o, 21600); c.put(key, String(m), 21600); } catch (e) { /* only slower */ }
  }
  return plain ? unpack_({ b64: b64 }).html : b64;
}
/* what the fast memory has of a version: all of it, or '' */
function fast_(version) {
  try { var c = CacheService.getScriptCache(), key = 'app ' + version + ' ', n = +c.get(key), got = n ? c.getAll(numbers_(key, n)) : {}; return n && Object.keys(got).length === n ? numbers_(key, n).map(function (k) { return got[k]; }).join('') : ''; } catch (e) { return ''; }
}
/* the same for good, because the fast memory forgets after some hours: half in each of the script's two other stores, which hold 500 KB each. Reading takes a tenth of a second, writing some seconds, so the page asks for it once it is open. again: after a damaged one */
function stores_() { return [PropertiesService.getDocumentProperties(), PropertiesService.getUserProperties()]; }
function filed_(version) {
  try {
    var out = ''; return stores_().every(function (s) { var p = s.getProperties(), m = /^(\S+) (\d+) (\d+)$/.exec(p.app || ''), t = ''; if (!m || m[1] !== String(version)) return false; for (var i = 0; i < +m[2]; i++) t += p['app' + i] || ''; out += t; return t.length === +m[3]; }) ? out : '';
  } catch (e) { return ''; }
}
function apiKeep(version, again) {
  own_(); if (!again && filed_(version)) return true; var b64 = apiCode(version, false, again), half = Math.ceil(b64.length / 2); if (half > 480000) return false;
  stores_().forEach(function (s, k) {
    var t = b64.slice(k * half, (k + 1) * half), o = {}, n = 0; for (var i = 0; i < t.length; i += 9000) o['app' + n++] = t.slice(i, i + 9000);
    s.deleteProperty('app'); s.getKeys().forEach(function (x) { var m = /^app(\d+)$/.exec(x); if (m && +m[1] >= n) s.deleteProperty(x); }); s.setProperties(o); s.setProperty('app', version + ' ' + n + ' ' + t.length);
  });
  return true;
}
function numbers_(key, n) { var o = []; for (var i = 0; i < n; i++) o.push(key + i); return o; }
/* a new owner's answers (a name isn't needed). Only once: later the choices are changed in the app or by their own files */
function apiSetup(o) {
  own_(); return locked_(function (ss) {
    var d = data_(ss); if (d.settings) return d.settings; var name = String(o && o.name || '').trim().slice(0, 60), ok = o && /^[A-Z]{2}$/.test(o.country) && /^(en|he)$/.test(o.language) && /^[A-Z]{3}$/.test(o.currency); if (!ok) throw new Error('something is missing');
    var me = { name: name, firstName: name.split(/\s+/)[0], nameEn: name.split(/\s+/)[0], email: Session.getEffectiveUser().getEmail(), photo: '', region: { language: o.language, currency: o.currency, country: o.country, timeZone: String(o.timeZone || ss.getSpreadsheetTimeZone()).slice(0, 60) }, book: true, cardOrder: [], cards: {}, alerts: [], ai: { owner: "the owner's" } };
    var he = o.language === 'he'; me.bankName = he ? 'הבנק שלי' : 'My bank'; me.brokerName = he ? 'הברוקר שלי' : 'My broker';
    var text = 'window.ARNAK_ME = ' + JSON.stringify(me) + ';', about = ss.getSheetByName('Arnak'); put_(ss, 'settings', text); if (about && !about.getRange(3, 2).getDisplayValue()) about.getRange(3, 2).setValue(o.currency); packet_(ss); return text;
  });
}
/* the file "Arnak app": the first installation in an empty or existing Sheet, and every newer version. Checked before anything is written.
   Tabs that are missing are added. A tab that is there is never changed, moved or deleted */
function apiInstall(text) {
  own_(); var h = String(text).split('\n'); if (h[0].trim() !== 'ARNAK APP 1' || h.length < 4) throw new Error('This isn\'t an Arnak app file');
  var row = { version: h[1].trim(), sha: h[2].trim(), b64: h[3].trim() }, p; try { p = unpack_(row, true); } catch (e) { throw new Error('The file is damaged or not complete. Get it again'); }
  return locked_(function (ss) {
    var s = ss.getSheetByName(AC) || hidden_(ss, AC), parts = [row.version, row.sha, ''].concat(cut_(row.b64)); parts[2] = String(parts.length - 3);
    var r = codeRow_(s, row.version) || s.getLastRow() + 1; wide_(s, parts.length); s.getRange(r, 1, 1, parts.length).setNumberFormat('@').setValues([parts]);
    var added = tabs_(ss, p.tabs, p.currency); index_make_(ss, p.index); if (p.settings) put_(ss, 'settings', p.settings); activate_(ss, row.version, p);
    /* the present version and the one before stay; older ones make room */
    var b = data_(ss).boot, n = s.getLastRow(); for (r = n; r > 0 && n > KEEP; r--) { var v = s.getRange(r, 1).getDisplayValue(); if (v !== b.version && v !== b.previous) { s.deleteRow(r); n--; } }
    drop_('last'); packet_(ss); return { version: row.version, added: added };
  });
}
/* back to the version before. Data and choices are never touched */
function apiBack() { own_(); return locked_(function (ss) { var b = data_(ss).boot; if (!b || !b.previous) throw new Error('There is no previous version'); var v = activate_(ss, b.previous); drop_('last'); packet_(ss); return { version: v }; }); }

/* ---------- optional: short answer tabs for the owner's own AI. Off until the owner switches it on in Settings; switching it off deletes them.
   The page works the answers out with the app's own calculations. Here they are only written: these eight tabs and nothing else, and never a tab with such a name that isn't Arnak's ---------- */
var ASK = { Ask: 'ARNAK ANSWERS', AskMonths: 'Month', AskLines: 'Date', AskPaidTo: 'Paid to', AskTrips: 'Date', AskRegular: 'What', AskInvestments: 'HELD NOW', AskCheck: 'Tab' };
function apiAsk(what, o) {
  own_(); var ss = SpreadsheetApp.getActive(), on = !!data_(ss).ask, lock = LockService.getDocumentLock();
  if (what === 'look') return ask_look_(ss, on);
  if (what !== 'on' && what !== 'off' && !on) throw new Error('not allowed: the answers are off');
  lock.waitLock(25000);                                                                         // its own lock: an import or a choice never waits for the answers
  try {
    if (what === 'on') { Object.keys(ASK).forEach(function (n) { ask_tab_(ss, n); }); locked_(function () { put_(ss, 'ask', true); packet_(ss); }); }
    else if (what === 'off') { locked_(function () { put_(ss, 'ask', false); packet_(ss); }); Object.keys(ASK).forEach(function (n) { var s = ss.getSheetByName(n); if (s && ask_ours_(s)) ss.deleteSheet(s); }); on = false; }
    else if (what === 'start') return ask_start_(ss, o.tabs);
    else if (what === 'write') { if (!data_(ss).ask) throw new Error('not allowed: the answers are off'); ask_write_(ss, o); }
    else throw new Error('not allowed');
    SpreadsheetApp.flush(); return ask_look_(ss, what === 'on' || on);
  } finally { lock.releaseLock(); }
}
function ask_look_(ss, on) {
  var f = on && ss.getSheetByName('Ask'), c = on && ss.getSheetByName('AskCheck'); if (!f || !c || !ask_ours_(f) || !ask_ours_(c) || f.getLastRow() < 4) return { on: on, status: '', prepared: '', id: '', sheet: ss.getUrl() };
  var r = f.getRange(2, 2, 2, 1).getDisplayValues(); return { on: true, status: r[0][0], prepared: r[1][0], id: c.getRange(1, 4).getDisplayValue(), sheet: ss.getUrl() };
}
function ask_ours_(s) { var v = String(s.getRange(1, 1).getDisplayValue()); return v === '' ? s.getLastRow() === 0 : v.indexOf(ASK[s.getName()]) === 0; }
function ask_tab_(ss, n) { var s = ss.getSheetByName(n); if (s && !ask_ours_(s)) throw new Error('This Sheet already has a tab named ' + n + '. Rename it first'); return s; }
/* a number that changes when a cell, its place or its length changes. The Sheet works it out by itself, also when Arnak is closed */
function ask_print_(tab, cols) {
  var c = '', n = cols; while (n) { c = String.fromCharCode(65 + (n - 1) % 26) + c; n = Math.floor((n - 1) / 26); } var g = "'" + tab.replace(/'/g, "''") + "'!A1:" + c;
  return '=SUMPRODUCT((LEN(' + g + ')*7+IFERROR(CODE(MID(' + g + ',INT(LEN(' + g + ')/2)+1,1)),0)*19+IFERROR(CODE(LEFT(' + g + ',1)),0)*13+IFERROR(CODE(RIGHT(' + g + ',1)),0)*17+IFERROR(MOD(ROUND(VALUE(' + g + ')*100,0),99991),0))*(ROW(' + g + ')*31+COLUMN(' + g + ')))';
}
/* with commas or, where the Sheet's country needs it, semicolons */
function ask_formulas_(r, rows) { r.setNumberFormat('General').setValues(rows); SpreadsheetApp.flush(); if (r.getDisplayValues()[0][0][0] === '#') { r.setValues(rows.map(function (x) { return x.map(function (f) { return f.replace(/,/g, ';'); }); })); SpreadsheetApp.flush(); } }
/* first the fingerprints, then the page reads the cells: a change in between shows as a difference */
function ask_start_(ss, tabs) {
  var f = ask_tab_(ss, 'Ask'), c = ask_tab_(ss, 'AskCheck') || hidden_(ss, 'AskCheck'), list = tabs.map(String).filter(function (n, i) { return tabs.indexOf(n) === i && !ASK[n] && n !== AD && n !== AC && ss.getSheetByName(n); });
  if (f && f.getLastRow()) f.getRange(2, 2).setNumberFormat('@').setValue('NOT CURRENT: new answers are being prepared');
  c.clearContents(); c.getRange(1, 1, 1, 4).setValues([['Tab', 'Fingerprint now', 'Fingerprint of the answers', '']]); c.getRange(2, 1, list.length, 1).setValues(list.map(function (n) { return [n]; }));
  ask_formulas_(c.getRange(2, 2, list.length, 1), list.map(function (n) { return [ask_print_(n, Math.max(1, ss.getSheetByName(n).getLastColumn()))]; }));
  return c.getRange(2, 2, list.length, 1).getValues().map(function (r) { return r[0]; });
}
function ask_write_(ss, o) {
  var c = ask_tab_(ss, 'AskCheck'), n = o.prints.length, names = Object.keys(ASK).filter(function (x) { return x !== 'AskCheck' && x !== 'Ask'; }).concat('Ask'); if (!c || c.getLastRow() !== n + 1) throw new Error('start again');
  /* everything is looked at first and written after it: a look between two writes makes Google work the whole Sheet out again */
  var plan = names.map(function (name) {
    var rows = o.tabs[name], s = ask_tab_(ss, name), w = Math.max.apply(null, rows.map(function (r) { return r.length; })); if (String(rows[0][0]).indexOf(ASK[name]) !== 0) throw new Error('not allowed: ' + name);
    rows = rows.map(function (r) { r = r.map(function (v) { return typeof v === 'string' && /^[=+@'-]/.test(v) ? "'" + v : v == null ? '' : v; }); while (r.length < w) r.push(''); return r; });
    return { name: name, s: s, rows: rows, w: w, wide: s ? s.getMaxColumns() : 26, high: s ? s.getMaxRows() : 1000, had: s ? s.getLastRow() : 0 };
  });
  plan.forEach(function (p) {
    var s = p.s || hidden_(ss, p.name), h = p.rows.length; if (p.had) s.clearContents(); if (p.w > p.wide) s.insertColumnsAfter(p.wide, p.w - p.wide); if (h > p.high) s.insertRowsAfter(p.high, h - p.high);
    s.getRange(1, 1, h, p.w).setNumberFormat('@').setValues(p.rows); if (p.name === 'Ask') p.s = s;
  });
  var front = plan[plan.length - 1].s;
  c.getRange(2, 3, n, 1).setValues(o.prints.map(function (p) { return [p]; })); c.getRange(1, 4).setNumberFormat('@').setValue(String(o.id));
  var d = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd'), k = "'AskCheck'!", e = n + 1;
  ask_formulas_(front.getRange(2, 2), [['=IF(TODAY()<>DATE(' + d.split('-').map(Number).join(',') + '),"NOT CURRENT: prepared on ' + d + '. Prices and the present month may have moved on",IF(SUMPRODUCT(--(' + k + 'B2:B' + e + '<>' + k + 'C2:C' + e + '))=0,"CURRENT: nothing changed since these answers were prepared","NOT CURRENT: the records changed after these answers were prepared"))']]);
}

/* ---------- optional: purchases from the iPhone. The owner makes a Google Form from this Sheet with one question, "Apple Pay", and an iPhone automation answers it: amount | shop | card.
   When the page reads the purchases, each new answer becomes one row in Transactions and is marked in its own tab, so it is never added twice. Without such a Form nothing happens. Guide: docs/iphone-shortcut.md ---------- */
/* what a currency sign can mean. A sign that isn't here is not certain, and is never guessed */
var SIGNS = {
  '₪': 'ILS', '€': 'EUR', '£': 'GBP EGP', '¥': 'JPY CNY', '₹': 'INR', '₺': 'TRY', '₩': 'KRW', '฿': 'THB', '₱': 'PHP', '₴': 'UAH', '₫': 'VND', 'zł': 'PLN', 'kč': 'CZK', 'ft': 'HUF', 'lei': 'RON', 'kr': 'SEK NOK DKK ISK', 'kr.': 'DKK', 'fr': 'CHF', 'fr.': 'CHF', 'r': 'ZAR', 'rp': 'IDR', 'rm': 'MYR',
  '$': 'USD CAD AUD NZD SGD HKD MXN TWD', 'us$': 'USD', 'ca$': 'CAD', 'c$': 'CAD', 'a$': 'AUD', 'au$': 'AUD', 'nz$': 'NZD', 's$': 'SGD', 'hk$': 'HKD', 'mx$': 'MXN', 'nt$': 'TWD', 'r$': 'BRL'
};
function pays_(ss) {
  try {
    var s = pay_tab_(ss); if (!s || !pay_read_(s).fresh.length) return 0;
    var lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) return 0;                  // the next opening adds them
    try { return pay_add_(ss, s); } finally { lock.releaseLock(); }
  } catch (e) { return 0; }                                                                     // the page opens in any case, and the answers wait in their tab
}
/* the tab of the answers. Asking every tab for its Form takes seconds, so its name is remembered, or that none of the present tabs is it */
function pay_tab_(ss) {
  var p = PropertiesService.getScriptProperties(), was = p.getProperty('payTab') || '', s = was[0] === '=' ? ss.getSheetByName(was.slice(1)) : null; if (s && pay_read_(s)) return s;
  if (!ss.getFormUrl()) return null; var all = ss.getSheets(); if (was === 'none of ' + all.length) return null;
  for (var i = 0; i < all.length; i++) if (all[i].getFormUrl() && pay_read_(all[i])) { p.setProperty('payTab', '=' + all[i].getName()); return all[i]; }
  p.setProperty('payTab', 'none of ' + all.length); return null;
}
/* the answers that weren't added yet, and the column where this script marks what it did: the first free one until it has a heading. null: not the tab of the question "Apple Pay" */
function pay_read_(s) {
  var v = s.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim().toLowerCase(); }), q = h.indexOf('apple pay'), m = h.indexOf('arnak'); if (q < 1) return null; if (m < 0) m = h.length;
  var list = v.map(function (r, i) { return { row: i, at: r[0], text: pay_text_(r[q]), done: r[m] || '' }; });
  return { mark: m, added: list.filter(function (x) { return x.row && x.done === 'added'; }), marks: list.map(function (x) { return [x.row ? x.done : 'Arnak']; }), fresh: list.filter(function (x, i) { x.before = i > 1 ? list[i - 1] : null; return i && !x.done && x.at !== ''; }) };
}
function pay_add_(ss, s) {
  var t = tab_(ss, 'Transactions'), head = t.getRange(1, 1, 1, 4).getDisplayValues()[0]; if (!/^Date$/i.test(head[0]) || !/^Amount/i.test(head[3])) return 0;
  var c = pay_read_(s), me = pay_owner_(ss), zone = me.zone || ss.getSpreadsheetTimeZone(), n = t.getLastRow(), had = {}, rows = [], mark = function (x, what) { c.marks[x.row] = [what]; }, props = PropertiesService.getScriptProperties(), open = Number(props.getProperty('payOpen')) || 0; if (!c.fresh.length) return 0;
  if (n > 1) t.getRange(2, 1, n - 1, 5).getDisplayValues().forEach(function (r) { if (r[1] && r[4]) had[r[1].trim().toLowerCase()] = r[4]; });
  /* one answer as a row of Transactions, without its category and check mark. note: what to mark instead, when it is no purchase */
  var read = function (x) {
    var q = x.text.split('|'), a = pay_amount_(q.shift(), me.currency), card = q.length > 1 ? pay_text_(q.pop()) : '', shop = pay_text_(q.join('|'));
    if (a.none) return { note: 'connected, no amount' }; if (!(x.at instanceof Date) && isNaN(Date.parse(x.at))) return { note: 'not added: no date' };
    return { a: a, shop: shop, row: [Utilities.formatDate(new Date(x.at), zone, 'yyyy-MM-dd'), shop || 'Apple Pay', '', a.ok ? a.value : '[' + a.text + ']', '', 'Apple Pay', card, ''] };
  };
  /* payOpen: Google stopped while the answers up to this row were being added. Their purchases may already stand in Transactions, and what is found there is only marked */
  var key = function (r) { return [r[0] && r[0].getTime ? Utilities.formatDate(r[0], ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd') : r[0], r[1], r[3], r[6]].map(function (v) { return typeof v === 'number' ? v.toFixed(2) : pay_text_(v).replace(/^'/, ''); }).join('\n'); }, there = {}, found = {}, some = false;
  if (open) {
    if (n > 1) t.getRange(2, 1, n - 1, 7).getValues().forEach(function (r) { if (r[5] === 'Apple Pay') there[key(r)] = (there[key(r)] || 0) + 1; });
    c.added.forEach(function (x) { var r = read(x), k = r.row && key(r.row); if (k && there[k]) there[k]--; });
    c.fresh.forEach(function (x) { var r = x.row <= open && read(x), k = r && r.row && key(r.row); if (k && there[k]) { there[k]--; found[x.row] = some = true; } });
  }
  c.fresh.forEach(function (x) {
    var r = read(x), flag = ''; if (r.note) return mark(x, r.note); if (found[x.row]) return mark(x, 'added');
    if (!r.a.ok) flag = 'Check: the amount came as ' + r.a.text + '. Write it in ' + (me.currency || 'your currency'); else if (!r.shop) flag = 'Check: no shop name came with this purchase';
    /* the iPhone can send the same purchase twice, and two real purchases can be alike. Both are kept, and the second is marked */
    else if (x.before && x.before.text === x.text && Math.abs(new Date(x.at) - new Date(x.before.at)) < 120000) flag = 'Check: the same purchase came twice within two minutes';
    else if (some && x.row <= open) flag = 'Check: this purchase may be here twice';
    /* an amount that isn't certain stands in brackets: Arnak doesn't count it, and says that the row can't be read. An apostrophe keeps Google from reading a text as a date or a formula */
    rows.push([r.row[0], pay_quote_(r.row[1]), '', r.a.ok ? r.a.value : pay_quote_(r.row[3]), pay_quote_(had[r.shop.toLowerCase()] || 'Other'), 'Apple Pay', pay_quote_(r.row[6]), flag]); mark(x, 'added');
  });
  /* everything is looked at first and written after it: a look between two writes makes Google work the whole Sheet out twice */
  var more = n + rows.length - t.getMaxRows(); wide_(s, c.mark + 1); if (more > 0) t.insertRowsAfter(t.getMaxRows(), more);
  props.setProperty('payOpen', String(c.marks.length - 1));
  if (rows.length) t.getRange(n + 1, 1, rows.length, 8).setValues(rows); s.getRange(1, c.mark + 1, c.marks.length, 1).setValues(c.marks); SpreadsheetApp.flush(); props.deleteProperty('payOpen'); return rows.length;
}
/* the owner's currency and time zone, as chosen in the setup or in Settings */
function pay_owner_(ss) {
  var o = { currency: '', zone: '' }, d = data_(ss), r = {}, m = /window\.ARNAK_ME = ([\s\S]*);\s*$/.exec(d.settings || ''); try { r = (m && JSON.parse(m[1]).region) || {}; } catch (x) { r = pay_file_(m[1]); }
  var c = (d.prefs && d.prefs.me && d.prefs.me.currency) || r.currency || ''; if (!c && ss.getSheetByName('Arnak')) c = ss.getSheetByName('Arnak').getRange(3, 2).getDisplayValue(); if (/^[A-Z]{3}$/.test(c)) o.currency = c; if (/^[A-Za-z_]+\/[A-Za-z_\/+-]+$/.test(r.timeZone || '')) o.zone = r.timeZone; return o;
}
/* settings that came from the owner's own file are code, not data: only these two are read. Without a region Arnak is in shekels, on Israel time; a region that can't be read is not certain */
function pay_file_(text) {
  text = text.replace(/^[ \t]*\/\/.*$/gm, ''); var g = /(?:^|[\s,{])region:\s*\{([^{}]*)\}/.exec(text), get = function (k) { var x = g && new RegExp('\\b' + k + ":\\s*['\"]([^'\"]+)").exec(g[1]); return x ? x[1] : ''; };
  return !g && /\bregion\b/.test(text) ? {} : { currency: get('currency') || 'ILS', timeZone: get('timeZone') || 'Asia/Jerusalem' };
}
/* '₪1,234.50', '1.234,50 €', '12.30' → a number. Another currency, a refund, or 1,234 (a thousand, or one and a bit?): not certain */
function pay_amount_(v, currency) {
  var t = pay_text_(v), num = /\d[\d.,'’ ]*/.exec(t), out = { ok: false, none: false, text: t, value: null };
  if (!/[1-9]/.test(t)) { out.none = !t || /^\D*[0.,]*\D*$/.test(t); return out; }
  var x = num[0].trim(), sign = (t.slice(0, num.index) + ' ' + t.slice(num.index + num[0].length)).trim().toLowerCase(); if (/[\d()+\-−–]/.test(sign)) return out;
  if (sign && !(sign.toUpperCase() === currency || (Object.prototype.hasOwnProperty.call(SIGNS, sign) && SIGNS[sign].split(' ').indexOf(currency) >= 0))) return out;
  var m = /^(\d{1,3}(?:([.,'’ ])\d{3})(?:\2\d{3})*|\d+)(?:([.,])(\d{1,2}))?$/.exec(x); if (!m || (m[2] && m[2] === m[3])) return out;
  if (m[2] && !m[3] && /[.,]/.test(m[2]) && m[1].split(m[2]).length === 2) return out;
  out.value = Number(m[1].replace(/\D/g, '') + '.' + (m[4] || '0')); out.ok = out.value > 0; return out;
}
function pay_text_(v) { return String(v == null ? '' : v).replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\s\u00a0\u202f\u2009]+/g, ' ').trim().slice(0, 120); }
function pay_quote_(t) { return t ? "'" + t : ''; }

/* ---------- helpers ---------- */
function locked_(f) { var lock = LockService.getScriptLock(); lock.waitLock(20000); try { var x = f(SpreadsheetApp.getActive()); SpreadsheetApp.flush(); return x; } finally { lock.releaseLock(); } }
/* does this Sheet already hold somebody's money? Then the setup only asks for the basics and hides nothing */
var MONEY = /^(Transactions|Income|Bank|Investments|Subscriptions|Insurance|Ledger|Accounts|Activity|Positions|Debts)$/;
function used_(ss) { var s = ss.getSheetByName('Index'); return !!s && s.getDataRange().getDisplayValues().some(function (r) { return MONEY.test(r[0]) && +r[1] > 0; }); }
function tab_(ss, name) { var s = ss.getSheetByName(name); if (!s) throw new Error('no such tab'); return s; }
function hidden_(ss, name) { var s = ss.insertSheet(name, ss.getSheets().length); s.hideSheet(); return s; }
function wide_(s, n) { if (n > s.getMaxColumns()) s.insertColumnsAfter(s.getMaxColumns(), n - s.getMaxColumns()); }
function plain_(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
/* the same choices give the same text, whatever order their names came in */
function flat_(v) { return Array.isArray(v) ? '[' + v.map(flat_).join() + ']' : plain_(v) ? '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + flat_(v[k]); }).join() + '}' : JSON.stringify(v === undefined ? null : v); }
function merge_(a, b) { var o = {}; if (plain_(a)) Object.keys(a).forEach(function (k) { o[k] = a[k]; }); Object.keys(b).forEach(function (k) { o[k] = plain_(b[k]) ? merge_(o[k], b[k]) : b[k]; }); return o; }
function split_(range) { var m = /^(?:'((?:[^']|'')+)'|([^'!]+))!(.+)$/.exec(range); if (!m) throw new Error('bad range'); return { tab: (m[1] || m[2]).replace(/''/g, "'"), a1: m[3] }; }
function col_(s) { var n = 0; for (var i = 0; i < s.length; i++) n = n * 26 + s.charCodeAt(i) - 64; return n; }
function index_(ss, ranges) {
  var s = ss.getSheetByName('Index'), o = {}, want = {}; if (!s) return o; ranges.forEach(function (r) { want[split_(r).tab] = true; });
  s.getDataRange().getDisplayValues().forEach(function (r) { if (want[r[0]] && r[1] === '0' && r[2] && r[2][0] !== '#' && ss.getSheetByName(r[0])) o[r[0]] = [r[2].split('\t')]; }); return o;
}
/* the cells as they look, without empty ends: what the Sheets API gives for the same range. Each tab is read once per call */
function rows_(ss, range, tabs) {
  var p = split_(range), g = tabs[p.tab] || (tabs[p.tab] = tab_(ss, p.tab).getDataRange().getDisplayValues());
  var m = /^([A-Z]+)(\d*):([A-Z]+)(\d*)$/.exec(p.a1); if (!m) throw new Error('bad range');
  var r0 = +m[2] || 1, c0 = col_(m[1]), r1 = Math.min(+m[4] || 1e7, g.length), c1 = Math.min(col_(m[3]), g[0].length); if (r1 < r0 || c1 < c0) return [];
  var v = g.slice(r0 - 1, r1).map(function (r) { r = r.slice(c0 - 1, c1); var n = r.length; while (n && r[n - 1] === '') n--; return r.slice(0, n); });
  while (v.length && !v[v.length - 1].length) v.pop(); return v;
}
/* a long text over several cells. Each starts with x: a cell that began with = + or ' would be read as something else */
function cut_(t) { var o = []; for (var i = 0; i < t.length; i += CELL) o.push('x' + t.slice(i, i + CELL)); return o; }
function whole_(cells) { return cells.map(function (c) { return String(c).slice(1); }).join(''); }
/* App data: key in A, JSON in B onwards (long values continue in the next cells) */
function data_(ss) {
  var s = ss.getSheetByName(AD), o = {}; if (!s || !s.getLastRow()) return o;
  s.getRange(1, 1, s.getLastRow(), s.getLastColumn()).getValues().forEach(function (r) { var j = whole_(r.slice(1)); if (r[0] && j) { try { o[r[0]] = JSON.parse(j); } catch (e) {} } }); return o;
}
function put_(ss, key, value) {
  var s = ss.getSheetByName(AD) || hidden_(ss, AD), j = JSON.stringify(value), parts = [key].concat(cut_(j)), n = s.getLastRow(), row = 0;
  if (n) row = s.getRange(1, 1, n, 1).getValues().map(function (r) { return r[0]; }).indexOf(key) + 1; if (!row) row = n + 1;
  var w = Math.max(parts.length, s.getLastColumn(), 2); wide_(s, w); while (parts.length < w) parts.push('');
  s.getRange(row, 1, 1, w).setNumberFormat('@').setValues([parts]);
}

/* ---------- a quick opening: kept with this script (Script Properties), in the owner's Google account, where only this script reads it. Never on the device ----------
   open: the loader and the owner's choices. The Sheet stays the source: every opening compares, and a change made there by hand shows from the next opening.
   last: the Summary's figures and when they were read. Any writing by the page takes them away, until they are read again */
var PART = 8500, MOST = 300000;
function kept_(p, key) { var m = /^(\d+) (\d+)$/.exec(p[key] || ''), t = ''; if (!m) return ''; for (var i = 0; i < +m[1]; i++) t += p[key + i] || ''; return t.length === +m[2] ? t : ''; }
function drop_(key) { PropertiesService.getScriptProperties().deleteProperty(key); }
function keep_(key, value) {
  var t = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(value), 'text/plain')).getBytes()), o = {}, n = 0; if (t.length > MOST) return drop_(key);
  for (var i = 0; i < t.length; i += PART) o[key + n++] = t.slice(i, i + PART); o[key] = n + ' ' + t.length; PropertiesService.getScriptProperties().setProperties(o);
}
function unzip_(b64) { return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(b64), 'application/x-gzip')).getDataAsString('UTF-8'); }
function last_(ranges, values) { try { if (values.some(function (v) { return v.error; })) return drop_('last'); keep_('last', { at: Date.now(), ranges: ranges, rows: values.map(function (v) { return v.rows; }) }); } catch (e) { drop_('last'); } }
/* what doGet needs from the Sheet, kept when it isn't the same as before. null: no app in this Sheet yet */
function packet_(ss) {
  var d = data_(ss), b = d.boot, was = ''; if (!b) { drop_('open'); return null; } if (!d.decimal) { d.decimal = decimal_(ss); put_(ss, 'decimal', d.decimal); }
  var x = { version: b.version, previous: b.previous || '', sha: b.sha, groups: b.groups, setup: d.settings ? '' : b.setup || '', used: !d.settings && used_(ss), settings: d.settings || '', decimal: d.decimal, prefs: d.prefs || null, ask: !!d.ask, url: address_(), shell: b.shell, loader: b.loader };
  try { was = unzip_(kept_(PropertiesService.getScriptProperties().getProperties(), 'open')); } catch (e) { /* nothing kept yet */ } if (was !== JSON.stringify(x)) { try { keep_('open', x); } catch (e) { drop_('open'); } } return x;
}

/* ---------- versions of the app: hidden tab "App code", one row each: version | sha256 of the page | parts | gzip in base64 … ---------- */
function codeRow_(s, version) { var n = s.getLastRow(); return n ? s.getRange(1, 1, n, 1).getDisplayValues().map(function (r) { return r[0]; }).indexOf(version) + 1 : 0; }
function stored_(s, row) { var h = s.getRange(row, 1, 1, 3).getDisplayValues()[0]; return { version: h[0], sha: h[1], b64: whole_(s.getRange(row, 4, 1, +h[2]).getValues()[0]) }; }
function unpack_(x, check) {
  var p = JSON.parse(unzip_(x.b64));
  if (check) { var sha = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, p.html, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); if (sha !== x.sha) throw new Error('damaged'); }
  return p;
}
function activate_(ss, version, p) {
  var s = tab_(ss, AC), r = codeRow_(s, version), now = data_(ss).boot || {}; if (!r) throw new Error('version not found'); var x = p ? { sha: s.getRange(r, 2).getDisplayValue() } : stored_(s, r); p = p || unpack_(x, true);
  put_(ss, 'boot', { version: version, previous: now.version === version ? now.previous || '' : now.version || '', sha: x.sha, groups: p.groups, setup: p.setup, shell: p.shell, loader: p.loader }); return version;
}

/* ---------- the tabs of a new Sheet, and those an older one doesn't have yet ---------- */
var LOOK = { date: 'yyyy-mm-dd', money: '#,##0.00', text: '@' };
function tabs_(ss, tabs, currency) {
  return tabs.filter(function (t) { return !ss.getSheetByName(t.name); }).map(function (t) {
    var s = ss.insertSheet(t.name, ss.getSheets().length), w = t.columns.length, rows = (t.rows || []).map(function (r) { r = r.map(function (c) { return plain_(c) ? c.v : c; }); while (r.length < w) r.push(''); return r; }); wide_(s, w);
    t.columns.forEach(function (c, i) { if (LOOK[c.as]) s.getRange(1, i + 1, s.getMaxRows(), 1).setNumberFormat(LOOK[c.as]); });
    (t.rows || []).forEach(function (r, y) { r.forEach(function (c, x) { if (plain_(c) && LOOK[c.as]) s.getRange(y + 2, x + 1).setNumberFormat(LOOK[c.as]); }); });
    s.getRange(1, 1, 1, w).setValues([t.columns.map(function (c) { return c.h; })]); if (rows.length) s.getRange(2, 1, rows.length, w).setValues(rows); s.setFrozenRows(1); if (t.hidden) s.hideSheet(); return t.name;
  });
}
/* formulas are written with commas or semicolons, depending on the country of the Sheet */
function index_make_(ss, rows) {
  var s = ss.getSheetByName('Index') || hidden_(ss, 'Index'); s.clearContents(); s.getRange(1, 1, rows.length, 3).setValues(rows); SpreadsheetApp.flush();
  if (s.getRange(1, 2).getDisplayValue()[0] === '#') { s.getRange(1, 1, rows.length, 3).setValues(rows.map(function (r) { return r.map(function (c) { return c.replace(/,/g, ';'); }); })); }
}

/* ---------- the menu in the Sheet ---------- */
function menuOpen() {
  MENU = true; var he = hebrew_(), u = address_(), find = he ? 'פותחים את "תוספים", בוחרים Apps Script, ושם: לפריסה, ניהול הפריסות. הקישור נמצא מתחת ל"אפליקציית אינטרנט".' : 'Extensions → Apps Script → Deploy → Manage deployments. The link is under Web app.';
  SpreadsheetApp.getUi().alert(u ? (he ? 'הכתובת הפרטית שלך. מעתיקים אותה לכרטיסייה חדשה בדפדפן:' : 'Your private address. Copy it into a new browser tab:') + '\n\n' + u + '\n\n' + (he ? 'לא נפתח? ' : 'Doesn\'t open? ') + find
    : (he ? 'הכתובת תופיע כאן אחרי הפעם הראשונה שהארנק נפתח. איפה הקישור? ' : 'The address shows here after Arnak was opened once. To find the link: ') + find + '\n\n' + (he ? 'אין שם כלום? לפריסה, פריסה חדשה, אפליקציית אינטרנט, רק לי.' : 'Nothing there yet? Deploy → New deployment → Web app → Only myself.'));
}
function menuBack() { MENU = true; var ui = SpreadsheetApp.getUi(), he = hebrew_(); if (ui.alert(he ? 'לחזור לגרסה הקודמת? הנתונים והבחירות שלך יישארו כמו שהם.' : 'Go back to the previous version? Your data and choices stay as they are.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return; try { ui.alert((he ? 'הגרסה עכשיו: ' : 'Now on version ') + apiBack().version); } catch (e) { ui.alert(e.message); } }

/* ---------- the page of a Sheet that has no app yet ---------- */
var FIRST = '<!DOCTYPE html><html lang="en"><head><style>html,body{margin:0;background:#0B0B0D;color:#eee;font:17px/1.5 system-ui,sans-serif}main{max-width:420px;margin:0 auto;padding:18vh 24px}h1{font-size:28px}label,a{display:block;margin-top:24px;padding:16px;border-radius:14px;background:#fff;color:#0B0B0D;font-weight:600;text-align:center;text-decoration:none;cursor:pointer}input{position:absolute;opacity:0;width:1px}label:focus-within{outline:3px solid #7aa2ff}p{color:#a9a9b2}</style></head><body><main><h1>One file to go</h1><p id="t" role="status">Choose the file “Arnak app.txt”. It is copied into this Sheet, and tabs that are missing are added. Nothing you already have is changed.</p><label id="l">Choose the file<input id="f" type="file"></label></main><script>var U=__URL__,g=function(i){return document.getElementById(i)};g("f").onchange=function(e){var f=e.target.files[0];if(!f)return;g("l").style.display="none";g("t").textContent="Installing. This takes about a minute. Keep the page open.";f.text().then(function(x){google.script.run.withSuccessHandler(function(){g("t").textContent="Arnak is installed.";var a=document.createElement("a");a.href=U;a.target="_top";a.textContent="Open Arnak";document.querySelector("main").append(a)}).withFailureHandler(function(m){g("t").textContent=m.message;g("l").style.display="";g("f").value=""}).apiInstall(x)})};</scr' + 'ipt></body></html>';

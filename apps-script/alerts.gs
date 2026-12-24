/**
 * Arnak · Telegram stock alerts (template, see docs/telegram-alerts.md)
 * Rebuilt from the documented behavior of the owner's script; not a byte copy of it.
 * connectTelegram asks for the bot's token in a window of the Sheet, finds the chat, sends a test and starts the hourly check.
 * It keeps TELEGRAM_TOKEN and TELEGRAM_CHAT in the Script Properties. Never commit real values.
 *
 * Watchlist columns used (A:AA, row 1 = header):
 *   A List | B Section | C Google symbol | D Label | E Name | F Price | ... |
 *   O SMA 150 | Q ATR 14 | R SMA 150 (a month ago) | S Prev close
 * 'Alert settings'!A2:B5: Near SMA % | Stop ATR multiple | Paused | Lists ("all" or names joined by |)
 */
var TZ = (typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties().getProperty('ARNAK_TZ')) || 'Asia/Jerusalem';                 // another country: set the script property ARNAK_TZ, e.g. America/New_York

/* run by hand, in the editor that Extensions, Apps Script opens. The windows appear in the Sheet's own tab */
function connectTelegram() {
  if (typeof own_ === 'function') own_();
  var ui = tg_ui_(), title = 'Arnak · Telegram alerts', say = function (t) { ui.alert(title, t, ui.ButtonSet.OK); };
  var a = ui.prompt(title, 'Paste the token that BotFather gave you:', ui.ButtonSet.OK_CANCEL); if (a.getSelectedButton() !== ui.Button.OK) return;
  var token = a.getResponseText().trim(); if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token)) return say('This is not a whole token. It looks like 123456789:ABC… Copy it again from BotFather, and run connectTelegram again.');
  var me = tg_(token, 'getMe'); if (!me) return say('Telegram does not know this token. Copy it again from BotFather, and run connectTelegram again.');
  /* the chat is the one that sends this number: a stranger who finds the bot never gets the alerts */
  var code = String(100000 + parseInt(Utilities.getUuid().slice(0, 8), 16) % 900000), chat = null;
  for (var i = 0; i < 3 && !chat; i++) {
    if (ui.alert(title, (i ? 'The number has not arrived yet.\n\n' : '') + 'In Telegram, open your bot @' + me.username + ', press Start and send it this number:\n\n' + code + '\n\nThen press OK here.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
    (tg_(token, 'getUpdates') || []).forEach(function (u) { var m = u.message; if (m && m.chat && m.chat.type === 'private' && String(m.text || '').trim() === code) chat = m.chat.id; });
  }
  if (!chat) return say('Nothing was connected, because the number did not reach the bot. Run connectTelegram again.');
  var p = PropertiesService.getScriptProperties(); p.setProperty('TELEGRAM_TOKEN', token); p.setProperty('TELEGRAM_CHAT', String(chat));
  var zone = tg_zone_(); if (zone && !p.getProperty('ARNAK_TZ')) { p.setProperty('ARNAK_TZ', zone); TZ = zone; }
  try { testAlert(); setup(); tg_sign_('ok', true); } catch (e) { return say(String(e && e.message || e).replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot…')); }
  say('Connected. A test message is in Telegram, and Arnak now checks your watchlist every hour.');
}
/* stops the hourly check and forgets the token and the chat */
function disconnectTelegram() {
  if (typeof own_ === 'function') own_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'checkSma') ScriptApp.deleteTrigger(t); });
  var h = SpreadsheetApp.getActive().getSheetByName('Health'), row = h ? tg_row_(h) : 0; if (row) h.deleteRow(row);
  var p = PropertiesService.getScriptProperties(); ['TELEGRAM_TOKEN', 'TELEGRAM_CHAT', 'near', 'sentDay'].forEach(function (k) { p.deleteProperty(k); });
}
/* the sign that alerts are connected: one row in the tab Health, made by connectTelegram and brought up to date by every hourly check. An Arnak that was connected before this sign existed has no such row, and gets none */
function tg_row_(h) { return h.getRange(1, 1, Math.max(h.getLastRow(), 1), 1).getDisplayValues().map(function (r) { return r[0]; }).indexOf('alerts') + 1; }
function tg_sign_(status, make) {
  var h = SpreadsheetApp.getActive().getSheetByName('Health'), row = h ? tg_row_(h) : 0; if (!h || (!row && !make)) return; if (!row) { row = h.getLastRow() + 1; h.getRange(row, 1, 1, 9).setValues([['alerts', 'Telegram alerts', '', '', '', '', '', '2', '']]); }
  var now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), ok = status === 'ok'; h.getRange(row, 3, 1, 2).setValues([[now, now]]); if (ok) h.getRange(row, 5).setValue(now); h.getRange(row, 6, 1, 2).setValues([[ok ? 'ok' : 'failed', ok ? '' : status]]);
}
/* the owner's time zone, as chosen in Arnak's setup */
function tg_zone_() { var m = typeof data_ === 'function' && /["']?timeZone["']?:\s*["']([A-Za-z_]+\/[A-Za-z_\/+-]+)["']/.exec(data_(SpreadsheetApp.getActive()).settings || ''); return m ? m[1] : ''; }
/* Google shows a window only when the editor was opened from the Sheet */
function tg_ui_() { try { return SpreadsheetApp.getUi(); } catch (e) { throw new Error('Open your Sheet, choose Extensions, Apps Script there, and run this again in the tab that opens'); } }
function tg_(token, what) {
  var r = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + what, { muteHttpExceptions: true }); if (r.getResponseCode() !== 200) return null; var x = JSON.parse(r.getContentText()); return x.ok ? x.result : null;
}

function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'checkSma') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('checkSma').timeBased().everyHours(1).create();
}

function loadCfg_() {
  var v = SpreadsheetApp.getActive().getSheetByName('Alert settings').getRange('A2:B5').getValues();
  var lists = String(v[3][1] || 'all').trim();
  return {
    near: Number(v[0][1]) || 3,
    mult: Number(v[1][1]) || 1.5,
    paused: String(v[2][1]).toUpperCase() === 'TRUE',
    lists: lists === 'all' ? null : (lists === 'none' ? [] : lists.split('|').map(function (s) { return s.trim(); }))
  };
}

function checkSma() {
  var cfg = loadCfg_();
  if (cfg.paused) return tg_sign_('ok');
  var rows = SpreadsheetApp.getActive().getSheetByName('Watchlist').getDataRange().getValues().slice(1);
  var props = PropertiesService.getScriptProperties();
  var near = JSON.parse(props.getProperty('near') || '{}');      // label -> last state sent
  var sentDay = JSON.parse(props.getProperty('sentDay') || '{}'); // label -> yyyy-mm-dd
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var keep = {};
  rows.forEach(function (r) {
    var list = String(r[0]), label = String(r[3] || r[2]);
    if (!label || (cfg.lists && cfg.lists.indexOf(list) < 0)) return;
    var price = Number(r[5]), sma = Number(r[14]), atr = Number(r[16]), smaOld = Number(r[17]), prev = Number(r[18]);
    if (!(price > 0 && sma > 0)) return;
    var state = null;
    if (price < sma && (sma - price) / sma * 100 <= cfg.near) state = 'below';
    else if (price >= sma && prev > 0 && prev < sma) state = 'cross';
    if (!state) return;
    keep[label] = state;
    if (near[label] === state || sentDay[label] === today) return;
    send_(message_(r, state, price, sma, atr, smaOld, cfg.mult));
    sentDay[label] = today;
  });
  props.setProperty('near', JSON.stringify(keep));
  props.setProperty('sentDay', JSON.stringify(sentDay));
  tg_sign_(tg_bad ? 'Telegram answered ' + tg_bad : 'ok');
}

function message_(r, state, price, sma, atr, smaOld, mult) {
  var stop = atr > 0 ? sma - mult * atr : null;
  var lines = [
    (state === 'cross' ? '🟢 ' : '🟡 ') + r[3] + ' (' + r[2] + ') · ' + price.toFixed(2) + (state === 'cross' ? ' — crossed above SMA 150' : ' — near SMA 150'),
    '🎯 Entry (SMA 150): ' + sma.toFixed(2)
  ];
  if (stop) lines.push('🛑 Stop (SMA − ' + mult + '×ATR): ' + stop.toFixed(2) + ' (' + ((stop / sma - 1) * 100).toFixed(1) + '%)');
  if (smaOld > 0) lines.push(sma >= smaOld ? '📈 SMA rising' : '📉 SMA falling');
  return lines.join('\n');
}

function testAlert() {
  if (typeof own_ === 'function') own_();          // beside Arnak's own script: only the owner can send a test
  send_('🧪 TEST — Arnak alerts are connected.', true);
}

var tg_bad = 0;                                      // the last refusal by Telegram in this run
/* loud: the test says what is wrong. The hourly check only notes it in Health */
function send_(text, loud) {
  var p = PropertiesService.getScriptProperties(), token = String(p.getProperty('TELEGRAM_TOKEN') || '').trim(), chat = String(p.getProperty('TELEGRAM_CHAT') || '').trim();
  if (loud && (!token || !chat)) throw new Error('Not connected yet: run connectTelegram first');
  var r = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ chat_id: chat, text: text })
  });
  var code = r.getResponseCode(); if (code !== 200) tg_bad = code;
  if (loud && code !== 200) throw new Error(code === 401 || code === 404 ? 'Telegram does not know this token: run connectTelegram again' : code === 400 || code === 403 ? 'Telegram could not reach this chat: run connectTelegram again' : 'Telegram answered ' + code + '. Try again later');
}

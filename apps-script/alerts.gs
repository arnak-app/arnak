/**
 * Arnak · Telegram stock alerts (template, see docs/telegram-alerts.md)
 * Rebuilt from the documented behavior of the owner's script; not a byte copy of it.
 * Script Properties: TELEGRAM_TOKEN, TELEGRAM_CHAT. Never commit real values.
 *
 * Watchlist columns used (A:AA, row 1 = header):
 *   A List | B Section | C Google symbol | D Label | E Name | F Price | ... |
 *   O SMA 150 | Q ATR 14 | R SMA 150 (a month ago) | S Prev close
 * 'Alert settings'!A2:B5: Near SMA % | Stop ATR multiple | Paused | Lists ("all" or names joined by |)
 */
var TZ = (typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties().getProperty('ARNAK_TZ')) || 'Asia/Jerusalem';                 // another country: set the script property ARNAK_TZ, e.g. America/New_York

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
  if (cfg.paused) return;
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

function testAlert() { send_('🧪 TEST — Arnak alerts are connected.'); }

function send_(text) {
  var p = PropertiesService.getScriptProperties();
  UrlFetchApp.fetch('https://api.telegram.org/bot' + p.getProperty('TELEGRAM_TOKEN') + '/sendMessage', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ chat_id: p.getProperty('TELEGRAM_CHAT'), text: text })
  });
}

/**
 * Arnak · SMS inbox web app
 * Receives purchases from the iPhone Shortcut (Apple Pay taps and card SMS texts)
 * and adds one row to the 'SMS inbox' tab: Timestamp | sms | Processed (left empty).
 * The "Quick money log" scheduled task turns those rows into Transactions.
 *
 * Setup (older setup only, see docs/older-sms-log.md):
 *  1. In the Money Tracker sheet: Extensions → Apps Script, paste this file.
 *  2. Project Settings → Script Properties → add SECRET = a long random string you make up.
 *  3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone.
 *     Copy the web app URL into the Shortcut. Never put the URL or the secret in GitHub.
 */
function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents || '{}'); } catch (err) { return reply_(400, 'bad json'); }
  var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret || body.key !== secret) return reply_(403, 'forbidden');
  var text = String(body.text || '').trim().slice(0, 2000);
  if (!text) return reply_(400, 'empty');
  var sheet = SpreadsheetApp.getActive().getSheetByName('SMS inbox');
  var stamp = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'yyyy-MM-dd HH:mm:ss');
  // a leading apostrophe keeps Sheets from turning the text into a number or formula
  sheet.appendRow([stamp, "'" + text, '']);
  return reply_(200, 'ok');
}

function reply_(code, msg) {
  return ContentService.createTextOutput(JSON.stringify({ code: code, msg: msg })).setMimeType(ContentService.MimeType.JSON);
}

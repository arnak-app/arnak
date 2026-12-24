/**
 * Arnak · daily backup of the whole Money Tracker spreadsheet (Google Apps Script, no AI).
 * Every night a full copy goes into a private Drive folder "Arnak backups". Retention: the newest 14 daily copies,
 * the newest copy of each of the last 8 weeks and of each of the last 12 months. Only files this script made
 * (description = BK_MARK) are ever moved to the Drive trash, so nothing else in the folder is touched.
 * verifyRestore() copies the newest backup into a separate spreadsheet and checks it opens with the same tabs and rows,
 * without touching the real sheet. Reports to the Health tab (key backup).
 * Setup: add this file to the sheet's Apps Script project, run setupBackup() once (Google asks to allow Drive access).
 */
var BK_TZ = (typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties().getProperty('ARNAK_TZ')) || 'Asia/Jerusalem', BK_FOLDER = 'Arnak backups', BK_MARK = 'arnak-backup v1', BK_TEST = 'arnak-restore-test v1', BK_FORM = 'arnak-backup-form v1';

function setupBackup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'backupDaily') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('backupDaily').timeBased().everyDays(1).atHour(3).nearMinute(40).inTimezone(BK_TZ).create();
}

function backupDaily() {
  var ss = SpreadsheetApp.getActive(), stamp = Utilities.formatDate(new Date(), BK_TZ, 'yyyy-MM-dd HH:mm'), today = stamp.slice(0, 10);
  bkHealth_(ss, { attempt: stamp, status: 'running', error: '' });
  try {
    var folder = bkFolder_(), list = bkList_(folder);
    if (list.some(function (f) { return f.date === today; })) { bkHealth_(ss, { finished: stamp, success: stamp, status: 'no-change', error: '' }); return; }
    var copy = DriveApp.getFileById(ss.getId()).makeCopy(ss.getName() + ' backup ' + today, folder);
    copy.setDescription(BK_MARK);
    bkTidyForm_(ss, copy, folder, today);
    list.push({ file: copy, date: today });
    var drop = bkExpired_(list.map(function (f) { return f.date; }), today);
    list.forEach(function (f) { if (drop.indexOf(f.date) >= 0 && f.file.getDescription() === BK_MARK) f.file.setTrashed(true); });
    var tidy = '';
    try { bkSweepForms_(ss, folder); } catch (e2) { tidy = 'form copies not tidied: ' + String(e2 && e2.message || e2).slice(0, 150); }
    bkHealth_(ss, { finished: stamp, success: stamp, status: 'ok', error: tidy });
  } catch (e) {
    bkHealth_(ss, { finished: stamp, status: 'failed', error: String(e && e.message || e).slice(0, 200) });
    throw e;
  }
}

/* Copies the newest backup into a separate spreadsheet, opens both and compares every tab cell by cell: stored values
   (cells without a formula) must be equal, and every formula must be the same text. Values computed by formulas are not
   compared, because live formulas (GOOGLEFINANCE, TODAY, NOW…) recalculate. Also checks that the backup folder and its
   files are private and lists the project's timers. Never writes to the real sheet. Result goes to the Health row note. */
function verifyRestore() {
  var ss = SpreadsheetApp.getActive(), folder = bkFolder_(), list = bkList_(folder).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  if (!list.length) throw new Error('no backup yet');
  var it = folder.getFiles(); while (it.hasNext()) { var f = it.next(); if (f.getDescription() === BK_TEST) f.setTrashed(true); }   // only an older test copy
  bkSweepForms_(ss, folder);                                                  // its form copy goes with it
  var src = list[0].file, test = src.makeCopy('Arnak restore test ' + list[0].date, folder); test.setDescription(BK_TEST);
  bkTidyForm_(ss, test, folder, 'restore test');
  var r = bkCompare_(SpreadsheetApp.openById(src.getId()), SpreadsheetApp.openById(test.getId()));
  var priv = bkPrivate_(folder);
  var trig = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }).sort().join(',');
  var ok = test.getId() !== ss.getId() && r.diffs === 0 && r.values > 0 && priv.ok;
  bkHealth_(ss, { note: 'restore test ' + (ok ? 'ok' : 'FAILED') + ' ' + Utilities.formatDate(new Date(), BK_TZ, 'yyyy-MM-dd HH:mm') + ': ' + r.sheets + ' tabs, ' + r.values + ' values + ' + r.formulas + ' formulas compared, ' + r.diffs + ' differences' + (r.first ? ' (' + r.first + ')' : '') + '; folder ' + priv.text + '; timers: ' + trig });
  if (!ok) throw new Error('restore test failed');
  return 'ok';
}
/* pure-ish: compare two spreadsheets tab by tab (stored values + formula text) */
function bkCompare_(a, b) {
  var out = { sheets: 0, values: 0, formulas: 0, diffs: 0, first: '' };
  var miss = function (w) { out.diffs++; if (!out.first) out.first = w; };
  a.getSheets().forEach(function (sa) {
    var sb = b.getSheetByName(sa.getName()); out.sheets++;
    if (!sb) { miss('tab ' + sa.getName() + ' missing'); return; }
    var ra = sa.getDataRange(), rb = sb.getDataRange();
    var va = ra.getValues(), vb = rb.getValues(), fa = ra.getFormulas(), fb = rb.getFormulas();
    var rows = Math.max(va.length, vb.length);
    /* cells filled by a price-history formula above them are results, not stored values: they reload in every copy */
    var live = []; fa.forEach(function (r, i) { r.forEach(function (f, j) { if (/GOOGLEFINANCE\([^)]*,[^)]*,/i.test(f)) live.push([i, j]); }); });
    var result = function (i, j) { return live.some(function (q) { return i >= q[0] && (j === q[1] || j === q[1] + 1); }); };
    for (var i = 0; i < rows; i++) {
      var cols = Math.max((va[i] || []).length, (vb[i] || []).length);
      for (var j = 0; j < cols; j++) {
        var f1 = (fa[i] || [])[j] || '', f2 = (fb[i] || [])[j] || '';
        if (f1 || f2) { out.formulas++; if (f1 !== f2) miss(sa.getName() + ' R' + (i + 1) + 'C' + (j + 1) + ' formula'); continue; }
        if (live.length && result(i, j)) continue;
        var x = (va[i] || [])[j], y = (vb[i] || [])[j];
        var k1 = x instanceof Date ? x.getTime() : x === undefined ? '' : String(x), k2 = y instanceof Date ? y.getTime() : y === undefined ? '' : String(y);
        if (k1 !== '' || k2 !== '') out.values++;
        if (k1 !== k2) miss(sa.getName() + ' R' + (i + 1) + 'C' + (j + 1));
      }
    }
  });
  return out;
}
/* Google copies the linked Google Form together with the sheet. Move that copy into the backup folder and mark it with
   the file id of the copy it belongs to: "arnak-backup-form v1 of <spreadsheet id>". Never the original form, never deleted. */
function bkTidyForm_(ss, copy, folder, label) {
  try {
    var fid = bkFormId_(SpreadsheetApp.openById(copy.getId()).getFormUrl());
    if (!fid || fid === bkOrigForm_(ss)) return;
    var f = DriveApp.getFileById(fid); f.moveTo(folder); f.setName('Form copy of backup ' + label); f.setDescription(BK_FORM + ' of ' + copy.getId());
  } catch (e) {}                                                              // tidying is best-effort; the backup itself is done
}
function bkFormId_(u) { var m = /\/forms\/d\/([\w-]{20,})/.exec(String(u || '')); return m ? m[1] : null; }
function bkOrigForm_(ss) { try { return bkFormId_(ss.getFormUrl()); } catch (e) { return null; } }
/* Moves to the trash (never deletes) the form copies in the backup folder whose own backup is no longer there.
   Looks only at Google Forms in the backup folder whose marker names a spreadsheet id; spreadsheets are never touched here. */
function bkSweepForms_(ss, folder) {
  var forms = [], active = [], it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next(); if (f.isTrashed()) continue;
    var d = f.getDescription() || '';
    if (f.getMimeType() === MimeType.GOOGLE_FORMS) forms.push({ id: f.getId(), desc: d, file: f });
    else if (d === BK_MARK || d === BK_TEST) active.push(f.getId());
  }
  var plan = bkFormPlan_(forms, active, bkOrigForm_(ss));
  forms.forEach(function (x) { if (plan.indexOf(x.id) >= 0) x.file.setTrashed(true); });
  return plan;
}
/* pure: which form copies to trash. Only a form whose marker names a spreadsheet id that is not among the live backups.
   With no live backup listed at all, nothing is trashed (a failed listing must never look like "all expired"). */
function bkFormPlan_(forms, active, origId) {
  if (!active.length) return [];
  var re = /^arnak-backup-form v1 of ([\w-]{20,})$/;
  return forms.filter(function (x) {
    var m = re.exec(x.desc || '');
    return m && x.id !== origId && m[1] !== x.id && active.indexOf(m[1]) < 0;
  }).map(function (x) { return x.id; });
}
/* the backup folder and every file in it must be private: no link sharing, no editors or viewers besides the owner */
function bkPrivate_(folder) {
  var bad = [], check = function (x, name) {
    if (x.getSharingAccess() !== DriveApp.Access.PRIVATE) bad.push(name + ' link-shared');
    var me = x.getOwner() ? x.getOwner().getEmail() : '', others = x.getEditors().concat(x.getViewers()).filter(function (u) { return u.getEmail() !== me; }).length;
    if (others) bad.push(name + ' shared with ' + others);
  };
  check(folder, 'folder');
  var it = folder.getFiles(), n = 0; while (it.hasNext()) { var f = it.next(); n++; check(f, f.getName()); }
  return { ok: !bad.length, text: bad.length ? 'NOT private: ' + bad.slice(0, 3).join('; ') : 'private (' + n + ' files)' };
}

/* pure: which backup dates are past retention (14 daily, newest per week for 8 weeks, newest per month for 12 months) */
function bkExpired_(dates, today) {
  var uniq = dates.filter(function (d, i) { return dates.indexOf(d) === i; }).sort().reverse();
  var keep = {}, weeks = {}, months = {};
  var day = function (d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5; };
  var t = day(today);
  uniq.forEach(function (d, i) {
    if (i < 14) keep[d] = 1;
    var wk = Math.floor((day(d) + 3) / 7), mo = d.slice(0, 7);                // weeks start Monday
    if (!weeks[wk] && Object.keys(weeks).length < 8) { weeks[wk] = d; keep[d] = 1; }
    if (!months[mo] && Object.keys(months).length < 12) { months[mo] = d; keep[d] = 1; }
    if (day(d) > t) keep[d] = 1;                                               // never drop a date in the future
  });
  return uniq.filter(function (d) { return !keep[d]; });
}

function bkFolder_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('BK_FOLDER_ID');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var it = DriveApp.getRootFolder().getFoldersByName(BK_FOLDER), folder = it.hasNext() ? it.next() : DriveApp.getRootFolder().createFolder(BK_FOLDER);
  props.setProperty('BK_FOLDER_ID', folder.getId());
  return folder;
}
function bkList_(folder) {
  var out = [], it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(), m = / backup (\d{4}-\d{2}-\d{2})$/.exec(f.getName()); if (m && f.getDescription() === BK_MARK && !f.isTrashed()) out.push({ file: f, date: m[1] }); }
  return out;
}
function bkHealth_(ss, f) {
  var h = ss.getSheetByName('Health'); if (!h) return;
  var keys = h.getRange(1, 1, Math.max(h.getLastRow(), 1), 1).getDisplayValues().map(function (r) { return r[0]; });
  var row = keys.indexOf('backup') + 1;
  if (row < 1) { row = h.getLastRow() + 1; h.getRange(row, 1, 1, 2).setValues([['backup', 'Daily backup']]); h.getRange(row, 8).setValue('26'); }
  var col = { attempt: 3, finished: 4, success: 5, status: 6, error: 7, note: 9 };
  Object.keys(f).forEach(function (k) { h.getRange(row, col[k]).setValue(f[k]); });
}

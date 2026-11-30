/**
 * Project discovery - intake.
 *
 * Backs https://aiprofitlab.io/en/project-discovery/ (and /ar/, /fa/): one
 * row per prospect in a Google Sheet that works as a small pipeline, every uploaded
 * file in a Drive folder, and an email to Nahid with the proposal guide in it.
 *
 * Adapted from tools/brand-discovery/brand-discovery-apps-script.gs. It needs its OWN
 * spreadsheet and its own deployment: two scripts in one sheet would fight over doPost.
 * Bound to the spreadsheet and NOT deployed by any pipeline in this repo. This file is
 * the copy of record: if you change one, change the other.
 *
 * ── SETUP, ONCE ────────────────────────────────────────────────────────────────
 *  1. Create a Google Sheet called "Project discovery".
 *  2. Extensions > Apps Script. Delete the sample, paste this whole file, Save.
 *  3. Choose `setup` in the function list, Run, and allow the permissions (sheet,
 *     Drive, mail). It creates the tab and the Drive folder.
 *  4. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone
 *     (not "Anyone with a Google account": prospects are not signed in).
 *  5. Copy the /exec URL into BRIEF_ENDPOINT in tools/project-discovery/app.js, run
 *     tools/project-discovery/build_project_discovery.py, deploy the site.
 *  6. Optional: run `selfTest`. It writes a "TEST - delete me" row and emails you.
 *
 * ── CHANGING THE QUESTIONS ─────────────────────────────────────────────────────
 *  Don't touch this file. A question the "All answers" tab has not seen before becomes a
 *  new column at its END; existing rows keep their positions.
 *
 * ── REDEPLOYING ────────────────────────────────────────────────────────────────
 *  Deploy > Manage deployments > edit > Version: New. The same deployment keeps the
 *  same /exec URL. A NEW deployment gives a new URL and the site keeps the old one.
 */

/* ── settings ─────────────────────────────────────────────────────────────── */

/** Empty means "the account that owns this script". Put an address here to send the
 *  notifications somewhere else, or several separated by commas. */
var NOTIFY_EMAIL = '';

var TAB = 'Prospects';
var ANSWERS = 'All answers';
var FOLDER = 'Project discovery uploads';
var SITE = 'https://aiprofitlab.io/en/project-discovery/';

/** The pipeline. Status and Notes are yours to edit; the script only writes new rows. */
var STATUSES = ['New', 'Questions sent', 'Ready to quote', 'Proposal sent', 'Won', 'Lost'];
var COLS = ['Timestamp', 'Status', 'Business', 'Contact', 'WhatsApp', 'Email', 'Agent', 'Filled in by', 'Language',
            'Services', 'Now', 'First choice', 'Deadline', 'Budget once (OMR)', 'Budget monthly (OMR)',
            'Who decides', 'Decision by', 'How to propose', 'Ready to price', 'Still to ask',
            'Follow-up message', 'Files', 'Notes', 'Proposal guide', 'Full brief', 'Answers (JSON)', 'Session'];

/** A Sheets cell holds at most 50,000 characters, and one over the limit fails the whole
 *  write. Cut in the CELL only; the email attachments carry the full text. */
var CELL_MAX = 49000;

/* ── web app ──────────────────────────────────────────────────────────────── */

function doGet() {
  return json({ ok: true, service: 'project-discovery-intake' });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return json({ ok: false, error: 'empty_body' });
    var body = JSON.parse(e.postData.contents);
    // The page's "reached the last screen" / "send failed" pings, not a brief.
    if (body.kind === 'progress') return json(handleProgress(body));
    if (!body.text || !body.business) return json({ ok: false, error: 'no_answers' });

    var sheet = ensureSheet();
    /* Files first: a row that promises links we failed to write is worse than a slow
       submit. The page still has everything on screen if this throws. */
    var links = saveFiles(body);

    var row = {
      'Timestamp': Utilities.formatDate(new Date(), 'Asia/Muscat', 'yyyy-MM-dd HH:mm'), 'Status': 'New',
      'Business': body.business, 'Contact': body.name, 'WhatsApp': body.whatsapp, 'Email': body.email, 'Agent': body.agent,
      'Filled in by': body.mode === 'agent' ? 'Agent' : 'Client', 'Language': langName(body.lang), 'Services': body.services, 'Now': body.now, 'First choice': body.first,
      'Deadline': body.deadline, 'Budget once (OMR)': body.budget1, 'Budget monthly (OMR)': body.budgetM, 'Who decides': body.decider,
      'Decision by': body.decideWhen, 'How to propose': body.route, 'Ready to price': body.ready, 'Still to ask': body.open,
      'Follow-up message': body.followUp, 'Files': links.join('\n'), 'Notes': '', 'Proposal guide': body.guide, 'Full brief': body.text,
      'Answers (JSON)': body.json, 'Session': body.sid
    };
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    var at, again = false;
    try {
      var headers = headerRow(sheet);
      /* The same session sent twice (a retry after a slow reply, or a correction)
         updates its own row instead of adding a second one. Status and Notes stay. */
      at = findRow(sheet, headers, body.sid);
      again = !!at;
      if (!at) at = sheet.getLastRow() + 1;
      var old = again ? sheet.getRange(at, 1, 1, headers.length).getValues()[0] : null;
      var line = headers.map(function (h, i) {
        if (!(h in row)) return old ? old[i] : '';
        if (old && (h === 'Status' || h === 'Notes')) return old[i];
        var v = row[h] == null ? '' : String(row[h]);
        return v.length > CELL_MAX ? v.slice(0, CELL_MAX) + '\n[cut to fit the cell - the email has the full text]' : v;
      });
      /* Plain text BEFORE the values. setValues parses like typing does, so "+968..."
         becomes #ERROR! otherwise, and reformatting afterwards doesn't bring it back. */
      var range = sheet.getRange(at, 1, 1, line.length);
      range.setNumberFormat('@');
      range.setValues([line]);
      sheet.setRowHeight(at, 42);
      /* The second tab is a convenience: if it fails, the brief above is still saved. */
      try { saveAnswers(body, row['Timestamp']); } catch (ansErr) { console.error('ALL ANSWERS TAB FAILED: ' + ansErr); }
    } finally {
      lock.releaseLock();
    }

    // A brief in the sheet is safe. A failed email must not become an error on the page.
    try { notifyNew(body, links, at, again); } catch (mailErr) { console.error('SAVED BUT EMAIL FAILED: ' + mailErr); }
    try { markSent(body.sid); } catch (sentErr) { console.error('MARK SENT FAILED: ' + sentErr); }
    return json({ ok: true, row: at, files: links.length });
  } catch (err) {
    console.error('BRIEF POST FAILED: ' + (err && err.stack ? err.stack : err));
    return json({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function langName(l) { return l === 'ar' ? 'Arabic' : l === 'fa' ? 'Persian' : 'English'; }

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ── sheet ────────────────────────────────────────────────────────────────── */

function ensureSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TAB);
  if (!sheet) {
    sheet = ss.insertSheet(TAB);
    widen(sheet, COLS.length);
    sheet.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(3);
    var rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(true).build();
    sheet.getRange(2, COLS.indexOf('Status') + 1, 500, 1).setDataValidation(rule);
  }
  return sheet;
}

/** A new sheet has 26 columns, and a range past the edge throws. */
function widen(sheet, n) {
  var have = sheet.getMaxColumns();
  if (have < n) sheet.insertColumnsAfter(have, n - have);
}

/** The live header row, so columns you move or add by hand keep working. */
function headerRow(sheet) {
  return sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0].map(function (h) { return String(h).trim(); });
}

/** One row per prospect, one column per question. Same session = same row. */
function saveAnswers(body, stamp) {
  var rows = body.rows || [];
  if (!rows.length) return;
  var sheet = answersSheet();
  var headers = headerRow(sheet);
  while (headers.length && headers[headers.length - 1] === '') headers.pop();
  var add = [];
  rows.forEach(function (r) { if (headers.indexOf(r.q) === -1 && add.indexOf(r.q) === -1) add.push(r.q); });
  if (add.length) {
    widen(sheet, headers.length + add.length);
    sheet.getRange(1, headers.length + 1, 1, add.length).setValues([add]).setFontWeight('bold');
    headers = headers.concat(add);
  }
  var by = { 'Timestamp': stamp, 'Business': body.business, 'Contact': body.name, 'WhatsApp': body.whatsapp, 'Session': body.sid };
  rows.forEach(function (r) { by[r.q] = r.v; });
  var at = findRow(sheet, headers, body.sid) || sheet.getLastRow() + 1;
  var line = headers.map(function (h) { var v = by[h] == null ? '' : String(by[h]); return v.length > CELL_MAX ? v.slice(0, CELL_MAX) : v; });
  var range = sheet.getRange(at, 1, 1, line.length);
  range.setNumberFormat('@');
  range.setValues([line]);
}

function answersSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(ANSWERS);
  if (!sheet) {
    sheet = ss.insertSheet(ANSWERS);
    var first = ['Timestamp', 'Business', 'Contact', 'WhatsApp', 'Session'];
    sheet.getRange(1, 1, 1, first.length).setValues([first]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(2);
  }
  return sheet;
}

function findRow(sheet, headers, sid) {
  var col = headers.indexOf('Session') + 1, last = sheet.getLastRow();
  if (!sid || !col || last < 2) return 0;
  var ids = sheet.getRange(2, col, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(sid)) return i + 2;
  return 0;
}

/* ── drive ────────────────────────────────────────────────────────────────── */

function briefFolder() {
  var it = DriveApp.getFoldersByName(FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER);
}

function saveFiles(body) {
  var files = body.files || [];
  if (!files.length) return [];

  var who = (body.business || body.name || 'brief').replace(/[^\w \-&]/g, '').slice(0, 60).trim();
  var stamp = Utilities.formatDate(new Date(), 'Asia/Muscat', 'yyyy-MM-dd HHmm');
  var folder = briefFolder().createFolder(stamp + ' - ' + (who || 'brief'));

  var out = [];
  files.forEach(function (f) {
    try {
      var blob = Utilities.newBlob(Utilities.base64Decode(f.data), f.type, f.name);
      var saved = folder.createFile(blob);
      out.push((f.field ? f.field + ': ' : '') + saved.getName() + ' — ' + saved.getUrl());
    } catch (err) {
      out.push('FAILED to save ' + f.name + ' (' + err + ')');
      console.error('FILE SAVE FAILED: ' + f.name + ' ' + err);
    }
  });

  // The client's own folder, so one click in the email opens everything at once.
  out.push('Folder: ' + folder.getUrl());
  return out;
}

/* ── email ────────────────────────────────────────────────────────────────── */

function recipients() {
  return NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
}

function sheetUrl() {
  return SpreadsheetApp.getActiveSpreadsheet().getUrl();
}

/** Always downloads the current sheet as .xlsx, for whoever may open the sheet. */
function excelUrl() {
  return 'https://docs.google.com/spreadsheets/d/' + SpreadsheetApp.getActiveSpreadsheet().getId() + '/export?format=xlsx';
}

function slug(s) {
  return String(s || 'prospect').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '-').replace(/^-|-$/g, '') || 'prospect';
}

function notifyNew(body, links, row, again) {
  var who = body.business || body.name || 'Someone';
  var lines = [
    who + (body.mode === 'agent' ? ': filled in by ' + (body.agent || 'the agent') + '.' : ' filled in the project form' + (body.agent ? ' (sent by ' + body.agent + ').' : '.')),
    '',
    'HOW TO PROPOSE:  ' + (body.route || '-'),
    'Ready to price:  ' + (body.ready || '-') + ' services, ' + (body.open || 0) + ' question(s) still to ask',
    'Wants:           ' + (body.services || '-'),
    'First:           ' + (body.first || '-'),
    'Deadline:        ' + (body.deadline || '-'),
    'Budget (OMR):    once ' + (body.budget1 || '-') + ', monthly ' + (body.budgetM || '-'),
    'Who decides:     ' + (body.decider || '-') + (body.decideWhen ? ', ' + body.decideWhen : ''),
    'Language:        ' + langName(body.lang),
    'Contact:         ' + [body.name, body.whatsapp, body.email].filter(String).join(', '),
    ''
  ];
  if (body.followUp && body.waDigits) lines.push('Send them the missing questions on WhatsApp:', 'https://api.whatsapp.com/send?phone=' + body.waDigits + '&text=' + encodeURIComponent(body.followUp), '');
  lines.push('Sheet row ' + row + ': ' + sheetUrl(), 'As an Excel file: ' + excelUrl(), '');
  if (links.length) lines.push('Files:', links.join('\n'), '');
  lines.push('────────────────────────────────────────', '', body.guide || '', '', '────────────────────────────────────────', '', body.text || '');

  var name = slug(who);
  MailApp.sendEmail({
    to: recipients(),
    subject: (again ? 'Updated project brief: ' : 'New project brief: ') + who + '  [' + (body.route || 'no route') + ']',
    body: lines.join('\n'),
    attachments: [
      Utilities.newBlob(body.guide || '', 'text/markdown', 'proposal-guide-' + name + '.md'),
      Utilities.newBlob(body.text || '', 'text/markdown', 'project-brief-' + name + '.md')
    ],
    replyTo: body.email || undefined,
    name: 'AI Profit Lab briefs'
  });
}

/* ── not sent yet ─────────────────────────────────────────────────────────────
   A client can answer everything, reach the review screen and close the tab
   without pressing Send. Their answers then exist only in their browser, and
   nothing here knew they had been at all. The page now pings this script when a
   client reaches the review (and again if a send fails), with their contact
   details and a session id. Each session is one row in the PENDING tab:

     Waiting  reached the review, no brief yet
     Alerted  still no brief WAIT_MS after their last visit to the review, and
              Nahid has been emailed about it (once)
     Sent     the brief arrived - the full brief has the same session id

   checkUnsent() runs on a 10-minute timer that exists only while a row is
   Waiting: handleProgress() creates it, checkUnsent() deletes it when there is
   nothing left to watch. */

var PENDING = 'Not sent yet';
var PENDING_COLS = ['First seen', 'Last seen', 'Status', 'Business', 'Contact', 'Email',
                    'WhatsApp', 'Language', 'Answered', 'Note', 'Session', 'Agent'];
var WAIT_MS = 30 * 60 * 1000;
var STAMP = 'yyyy-MM-dd HH:mm';

function pendingSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(PENDING);
  if (!sheet) {
    sheet = ss.insertSheet(PENDING);
    sheet.getRange(1, 1, 1, PENDING_COLS.length).setValues([PENDING_COLS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** Row number of a session in the PENDING tab, or 0. */
function findSession(sheet, sid) {
  var last = sheet.getLastRow();
  if (!sid || last < 2) return 0;
  var col = PENDING_COLS.indexOf('Session') + 1;
  var ids = sheet.getRange(2, col, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === sid) return i + 2;
  return 0;
}

function handleProgress(body) {
  var sid = String(body.sid || '').slice(0, 64);
  if (!sid) return { ok: false, error: 'no_session' };
  var failed = body.stage === 'send_failed';
  var now = Utilities.formatDate(new Date(), 'Asia/Muscat', STAMP);

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = pendingSheet();
    var row = findSession(sheet, sid);
    var cur = row ? sheet.getRange(row, 1, 1, PENDING_COLS.length).getValues()[0] : null;
    var status = cur ? String(cur[2]) : '';
    if (status === 'Sent') return { ok: true, status: status };

    var line = [
      cur ? String(cur[0]) : now,
      now,
      status === 'Alerted' ? 'Alerted' : 'Waiting',
      body.business || '', body.name || '', body.email || '', body.whatsapp || '',
      langName(body.lang),
      (body.answered || 0) + ' of ' + (body.of || '—'),
      failed ? 'Send failed: ' + String(body.why || 'unknown').slice(0, 120) : (cur ? String(cur[9]) : ''),
      sid, body.agent || ''
    ];
    if (!row) row = Math.max(sheet.getLastRow(), 1) + 1;
    // Plain text BEFORE the values, same reason as the brief row: "+968…" is a formula otherwise.
    var range = sheet.getRange(row, 1, 1, line.length);
    range.setNumberFormat('@');
    range.setValues([line]);
  } finally {
    lock.releaseLock();
  }

  ensureCheckTrigger();
  // A failed send is worth knowing about now, not in half an hour.
  if (failed) {
    try { notifyUnsent(body, now, 'Their Send button failed: ' + (body.why || 'unknown reason') + '.'); }
    catch (err) { console.error('SEND-FAILED EMAIL FAILED: ' + err); }
  }
  return { ok: true, status: 'Waiting' };
}

function markSent(sid) {
  if (!sid) return;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = pendingSheet();
    var row = findSession(sheet, String(sid));
    if (!row) return;
    sheet.getRange(row, 2, 1, 2).setValues([[Utilities.formatDate(new Date(), 'Asia/Muscat', STAMP), 'Sent']]);
  } finally {
    lock.releaseLock();
  }
}

/** Timer: email Nahid about every session that reached the review and went quiet. */
function checkUnsent() {
  var sheet = pendingSheet();
  var last = sheet.getLastRow();
  var waiting = 0;
  if (last >= 2) {
    var data = sheet.getRange(2, 1, last - 1, PENDING_COLS.length).getValues();
    data.forEach(function (r, i) {
      if (String(r[2]) !== 'Waiting') return;
      var seen = Utilities.parseDate(String(r[1]), 'Asia/Muscat', STAMP).getTime();
      if (Date.now() - seen < WAIT_MS) { waiting++; return; }
      try {
        notifyUnsent({ business: r[3], name: r[4], email: r[5], whatsapp: r[6], lang: { Arabic: 'ar', Persian: 'fa' }[r[7]] || 'en',
                       answered: String(r[8]), agent: r[11] }, String(r[1]),
                     'They reached the last screen but have not pressed Send for ' + (WAIT_MS / 60000) + ' minutes.' +
                     (r[9] ? ' ' + r[9] + '.' : ''));
        sheet.getRange(i + 2, 3).setValue('Alerted');
          } catch (err) {
        console.error('UNSENT EMAIL FAILED: ' + err);
        waiting++;  // try again on the next run
      }
    });
  }
  if (!waiting) removeCheckTrigger();
}

function notifyUnsent(p, seen, why) {
  var who = p.business || p.name || 'Someone';
  MailApp.sendEmail({
    to: recipients(),
    subject: 'Project form NOT SENT: ' + who,
    body: [
      who + ' filled in the project form, but it has not reached us.',
      '',
      why,
      '',
      'Contact:   ' + (p.name || '—'),
      'Agent:     ' + (p.agent || '—'),
      'Email:     ' + (p.email || '—'),
      'WhatsApp:  ' + (p.whatsapp || '—'),
      'Language:  ' + langName(p.lang),
      'Answered:  ' + (typeof p.answered === 'string' ? p.answered : (p.answered || 0) + ' of ' + (p.of || '—')),
      'Last seen: ' + seen + ' (Muscat)',
      '',
      'Their answers are saved only in their own browser. Ask them to open',
      SITE + ' again on the same phone or computer,',
      'in the same browser, and press "Send to AI Profit Lab" on the last screen.',
      'If sending keeps failing, the last screen lets them copy or save their answers and send them on WhatsApp.',
      '',
      'Sheet ("' + PENDING + '" tab): ' + sheetUrl()
    ].join('\n'),
    replyTo: p.email || undefined,
    name: 'AI Profit Lab briefs'
  });
}

function ensureCheckTrigger() {
  var have = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'checkUnsent'; });
  if (!have) ScriptApp.newTrigger('checkUnsent').timeBased().everyMinutes(10).create();
}

function removeCheckTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'checkUnsent') ScriptApp.deleteTrigger(t);
  });
}

/* ── one-time setup ───────────────────────────────────────────────────────── */

function setup() {
  ensureSheet();
  answersSheet();
  briefFolder();
  MailApp.sendEmail({
    to: recipients(),
    subject: 'Project discovery intake is set up',
    body: ['The project discovery intake is ready.', '', 'Sheet:  ' + sheetUrl(), 'Excel:  ' + excelUrl(), 'Drive:  ' + briefFolder().getUrl(), 'Form:   ' + SITE, '',
           'Still to do: Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone),',
           'then put the /exec URL into BRIEF_ENDPOINT in tools/project-discovery/app.js and rebuild.'].join('\n'),
    name: 'AI Profit Lab briefs'
  });
  console.log('Setup done. Sheet: ' + sheetUrl());
}

/** Proves the whole path from the editor without touching the site. */
function selfTest() {
  var res = doPost({ postData: { contents: JSON.stringify({
    form: 'project-discovery', sid: 'selftest-' + Date.now(), mode: 'agent', agent: 'Self test', lang: 'en', business: 'TEST - delete me', name: 'Test Person',
    email: '', whatsapp: '+968 9000 0000', waDigits: '96890000000', services: 'Website', now: 'Website', first: 'Website', deadline: 'Within a month', budget1: '700-1,500',
    budgetM: 'Nothing monthly', decider: 'Me', decideWhen: 'This month', route: 'Short fixed-price proposal', ready: '1 of 1', open: 0, followUp: '',
    guide: '# Proposal guide: TEST\n\nThis is a self test.', text: '# Project brief: TEST\n\nThis is a self test.', json: '{}', rows: [{ q: 'Your business: Business', v: 'TEST - delete me' }], files: []
  }) } });
  console.log(res.getContent());
}

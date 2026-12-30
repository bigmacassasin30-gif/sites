/* Pitaka calculations and records. */
function makeEngine(SpreadsheetApp, Utilities, Session, LockService) {
/**
 * PITAKA: private expense tracker. Server side (Google Apps Script).
 *
 * The line below limits this script to THIS spreadsheet only. It cannot open
 * any other file in your Google Drive.
 * @OnlyCurrentDoc
 */

const APP_NAME = 'Pitaka';
const TZ = 'Asia/Manila';

// Leave empty. Only needed if the app says it cannot find your spreadsheet (see the setup guide).
const SHEET_ID = '';
function book_() {
  return SpreadsheetApp.getActiveSpreadsheet() || (SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : null);
}
const CARD = 'BDO Credit Card';
const METHODS = ['Cash', CARD, 'E-wallet', 'Other'];
const TYPE = {
  TRANSFER: 'Transfer to MariBank',
  WITHDRAW: 'Withdraw from MariBank',
  PAYMENT: 'Card Payment',
  REFUND_CARD: 'Refund to Card',
  REFUND_OTHER: 'Refund to Cash/Other'
};
const REFUND_TYPES = [TYPE.REFUND_CARD, TYPE.REFUND_OTHER];

/* ------------------------------------------------------------------ */
/* Sheet structure                                                     */
/* [field, column heading, kind]. The app writes these columns.        */
/* `formulas` are extra columns the spreadsheet works out by itself.   */
/* ------------------------------------------------------------------ */
const TABS = {
  tx: {
    name: 'Transactions', prefix: 'TX',
    cols: [
      ['id', 'ID', 'text'], ['date', 'Date', 'date'], ['desc', 'Description', 'text'],
      ['cat', 'Category', 'text'], ['method', 'Payment Method', 'text'], ['amount', 'Amount', 'money'],
      ['share', "Parents' Share", 'money'], ['owedBy', 'Owed By', 'text'], ['notes', 'Notes', 'text'],
      ['created', 'Created', 'text'], ['updated', 'Updated', 'text']
    ],
    formulas: [
      ['My Share', 'IF(F2:F="","",ROUND(F2:F-G2:G,2))'],
      ['Refunded', "IF(F2:F=\"\",\"\",SUMIF('Card Funds'!F:F,A2:A,'Card Funds'!D:D))"],
      ['Reimbursed', 'IF((F2:F="")+(G2:G=0),"",SUMIF(Reimbursements!C:C,A2:A,Reimbursements!E:E))'],
      ['Still Owed', "IF((F2:F=\"\")+(G2:G=0),\"\",ROUND(G2:G-SUMIF('Card Funds'!F:F,A2:A,'Card Funds'!G:G)-SUMIF(Reimbursements!C:C,A2:A,Reimbursements!E:E),2))"],
      ['Reimbursement Status', 'IF((F2:F="")+(G2:G=0),"",IF(O2:O<0,"Owe back",IF(O2:O=0,IF(N2:N>0,"Fully reimbursed","Refunded"),IF(N2:N>0,"Partially reimbursed","Pending"))))']
    ]
  },
  card: {
    name: 'Card Funds', prefix: 'CF',
    cols: [
      ['id', 'ID', 'text'], ['date', 'Date', 'date'], ['type', 'Type', 'text'], ['amount', 'Amount', 'money'],
      ['fromBank', 'Paid From MariBank', 'money'], ['linkId', 'Linked Expense ID', 'text'],
      ['share', "Parents' Share of Refund", 'money'], ['notes', 'Notes', 'text'],
      ['created', 'Created', 'text'], ['updated', 'Updated', 'text']
    ],
    formulas: [
      ['Effect on Card Balance', 'IF(C2:C="","",IF((C2:C="Card Payment")+(C2:C="Refund to Card"),-D2:D,0))'],
      ['Effect on MariBank', 'IF(C2:C="","",IF(C2:C="Transfer to MariBank",D2:D,IF(C2:C="Withdraw from MariBank",-D2:D,IF(C2:C="Card Payment",-E2:E,0))))']
    ]
  },
  reimb: {
    name: 'Reimbursements', prefix: 'RB',
    cols: [
      ['id', 'ID', 'text'], ['date', 'Date Received', 'date'], ['linkId', 'Linked Expense ID', 'text'],
      ['from', 'From', 'text'], ['amount', 'Amount', 'money'], ['group', 'Payment Group', 'text'],
      ['notes', 'Notes', 'text'], ['created', 'Created', 'text'], ['updated', 'Updated', 'text']
    ],
    formulas: [
      ['For Expense', 'IF(C2:C="","",IFNA(VLOOKUP(C2:C,Transactions!A:C,3,FALSE),"Expense not found"))']
    ]
  }
};

const SETTINGS_TAB = 'Settings';
const SUMMARY_TAB = 'Summary';
const SETTINGS = [
  ['budget', 'Monthly budget', '', 'Optional. Your own spending limit for a calendar month. Leave blank for none.'],
  ['openCard', 'Opening card balance', 0, 'What you already owed on the BDO card the day you started using the app.'],
  ['openBank', 'Opening MariBank reserve', 0, 'Money already set aside in MariBank for the card on that day.'],
  ['weekStart', 'Week starts on', 'Monday', 'Monday or Sunday.'],
  ['categories', 'Categories', 'Food, Groceries, Transport, School, Bills, Health, Shopping, Leisure, Other', 'Separated by commas.'],
  ['people', 'People who owe me', 'Mom, Dad', 'Separated by commas.'],
  ['mode', 'Data mode', 'Real', 'Sample while fictional records are loaded. The app changes this.'],
  ['cutoffDate', 'Card statement date', '', 'Latest statement or cutoff date of the BDO card, as YYYY-MM-DD.'],
  ['dueDate', 'Card due date', '', 'Next payment due date of the BDO card, as YYYY-MM-DD.']
];

/* ------------------------------------------------------------------ */
/* Web app entry points                                                */
/* ------------------------------------------------------------------ */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .addMetaTag('apple-mobile-web-app-capable', 'yes')
    .addMetaTag('mobile-web-app-capable', 'yes');
}

/** The only function the browser calls. Every request is checked and locked here. */
function api(action, payload) {
  const actions = {
    load: function () {}, saveExpense: saveExpense_, deleteExpense: deleteExpense_,
    saveCard: saveCard_, deleteCard: deleteCard_, saveReimb: saveReimb_, deleteReimb: deleteReimb_,
    saveSettings: saveSettings_, loadSample: loadSample_, clearSample: clearSample_, check: null
  };
  try {
    assertOwner_();
    if (!Object.prototype.hasOwnProperty.call(actions, action)) throw userError_('Unknown action.');
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(20000)) throw userError_('The spreadsheet is busy. Try again in a moment.');
    try {
      ensureSetup_();
      if (action === 'check') return { ok: true, check: check_() };
      assignMissingIds_();
      actions[action](payload || {});
      SpreadsheetApp.flush();
      return { ok: true, data: snapshot_() };
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    if (!err.isUser) console.error(err && err.stack || err);
    return { ok: false, error: err.isUser ? err.message : 'The spreadsheet could not be read or saved: ' + err.message };
  }
}

/**
 * Second lock on the door. The deployment setting "Only myself" already keeps
 * others out; this refuses them even if that setting is changed by mistake.
 */
function assertOwner_() {
  const visitor = Session.getActiveUser().getEmail();
  const owner = Session.getEffectiveUser().getEmail();
  if (!visitor || visitor !== owner) throw userError_('This app is private.');
}

function userError_(message) {
  const e = new Error(message);
  e.isUser = true;
  return e;
}

/** Gives rows you type directly into the spreadsheet an ID as soon as they have a date and amount. */
function onEdit(e) {
  const name = e && e.range ? e.range.getSheet().getName() : '';
  Object.keys(TABS).forEach(function (k) { if (TABS[k].name === name) assignMissingIds_(k); });
}

/* ------------------------------------------------------------------ */
/* First-run setup. Safe to run again: it never touches your entries.  */
/* ------------------------------------------------------------------ */
function setup() {
  const ss = book_();
  ss.setSpreadsheetTimeZone(TZ);
  const existing = ss.getSheets();

  const make = function (name) { return ss.getSheetByName(name) || ss.insertSheet(name, ss.getSheets().length); };
  Object.keys(TABS).forEach(function (k) { make(TABS[k].name); });
  const st = make(SETTINGS_TAB);
  const sm = make(SUMMARY_TAB);

  Object.keys(TABS).forEach(function (k) {
    const t = TABS[k], sh = ss.getSheetByName(t.name), n = t.cols.length, f = t.formulas.length;
    if (sh.getMaxColumns() < n + f) sh.insertColumnsAfter(sh.getMaxColumns(), n + f - sh.getMaxColumns());
    const rows = sh.getMaxRows() - 1;
    sh.getRange(1, 1, 1, n).setValues([t.cols.map(function (c) { return c[1]; })]);
    t.formulas.forEach(function (fx, i) {
      sh.getRange(1, n + 1 + i).setFormula('={"' + fx[0] + '";ARRAYFORMULA(' + fx[1] + ')}');
    });
    sh.getRange(1, 1, 1, n + f).setFontWeight('bold').setWrap(true).setVerticalAlignment('middle').setBackground('#E9EFEC');
    sh.getRange(1, n + 1, sh.getMaxRows(), f).setBackground('#F3F4F3');
    sh.setFrozenRows(1);
    t.cols.forEach(function (c, i) {
      const r = sh.getRange(2, i + 1, rows, 1);
      if (c[2] === 'money') r.setNumberFormat('"₱"#,##0.00');
      if (c[2] === 'date') r.setNumberFormat('mmm d, yyyy');
      sh.setColumnWidth(i + 1, { id: 170, desc: 220, notes: 200, type: 180, linkId: 170, group: 150 }[c[0]] || 120);
    });
    if (k !== 'reimb') sh.getRange(2, n + 1, rows, k === 'tx' ? 4 : 2).setNumberFormat('"₱"#,##0.00');
    protect_(sh, sh.getRange(1, 1, 1, n), 'Column headings');
    protect_(sh, sh.getRange(1, n + 1, sh.getMaxRows(), f), 'Formulas');
  });

  const list = function (sheetName, col, values) {
    const sh = ss.getSheetByName(sheetName);
    sh.getRange(2, col, sh.getMaxRows() - 1, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(false).build());
  };
  list(TABS.tx.name, 5, METHODS);
  list(TABS.card.name, 3, Object.keys(TYPE).map(function (k) { return TYPE[k]; }));

  // Settings: keep any value you already typed.
  const old = readSettingCells_();
  st.getRange(1, 1, SETTINGS.length + 1, 3).setValues(
    [['Setting', 'Value', 'What it does']].concat(SETTINGS.map(function (s) {
      return [s[1], Object.prototype.hasOwnProperty.call(old, s[1]) ? old[s[1]] : s[2], s[3]];
    })));
  st.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#E9EFEC');
  st.getRange(2, 2, 3, 1).setNumberFormat('"₱"#,##0.00');
  st.getRange(2, 2, SETTINGS.length, 1).setHorizontalAlignment('left');
  st.setFrozenRows(1);
  [200, 360, 460].forEach(function (w, i) { st.setColumnWidth(i + 1, w); });
  protect_(st, st.getRange(1, 1, SETTINGS.length + 1, 1), 'Setting names');

  // Summary: works from formulas alone, with or without the app.
  const rows = summaryRows_();
  sm.getRange(1, 1, 1, 3).setValues([['Summary', 'Amount', 'How it is worked out']]).setFontWeight('bold').setBackground('#E9EFEC');
  sm.getRange(2, 1, rows.length, 1).setValues(rows.map(function (r) { return [r[0]]; }));
  sm.getRange(2, 2, rows.length, 1).setFormulas(rows.map(function (r) { return [r[1]]; }));
  sm.getRange(2, 3, rows.length, 1).setValues(rows.map(function (r) { return [r[2]]; }));
  sm.getRange(2, 2, rows.length, 1).setNumberFormat('"₱"#,##0.00').setHorizontalAlignment('right');
  sm.setFrozenRows(1);
  [230, 150, 520].forEach(function (w, i) { sm.setColumnWidth(i + 1, w); });
  sm.getRange(9, 2).setFontColor('#0B4EA2').setFontWeight('bold');
  sm.getRange(10, 2).setFontColor('#B4530A').setFontWeight('bold');
  sm.getRange(11, 2).setFontColor('#C21F32').setFontWeight('bold');
  protect_(sm, null, 'Summary formulas');

  // Remove the blank tab a new spreadsheet starts with.
  existing.forEach(function (sh) {
    if (/^Sheet ?1$/.test(sh.getName()) && sh.getLastRow() === 0) ss.deleteSheet(sh);
  });
  SpreadsheetApp.flush();
}

/** "Warning only" protection: Google asks "are you sure?" before a protected cell is edited by hand. */
function protect_(sheet, range, label) {
  const type = range ? SpreadsheetApp.ProtectionType.RANGE : SpreadsheetApp.ProtectionType.SHEET;
  const tag = APP_NAME + ': ' + label;
  sheet.getProtections(type).forEach(function (p) { if (p.getDescription() === tag) p.remove(); });
  (range || sheet).protect().setDescription(tag).setWarningOnly(true);
}

function summaryRows_() {
  const S = function (label) { return 'IFERROR(VLOOKUP("' + label + '",Settings!$A:$B,2,FALSE),0)'; };
  const CF = "'Card Funds'!";
  const spent = function (from, to) {
    const when = function (tab) { return tab + '$B:$B,">="&' + from + ',' + tab + '$B:$B,"<="&' + to; };
    const refunds = CF + '$C:$C,"Refund*",' + CF + '$F:$F,"<>",' + when(CF);
    return '=ROUND(SUMIFS(Transactions!$L:$L,' + when('Transactions!') + ')' +
      '-SUMIFS(' + CF + '$D:$D,' + refunds + ')+SUMIFS(' + CF + '$G:$G,' + refunds + '),2)';
  };
  const wk = '(TODAY()-WEEKDAY(TODAY(),IF(' + S('Week starts on') + '="Sunday",1,2))+1)';
  return [
    ['My spending today', spent('TODAY()', 'TODAY()'), 'My share of expenses dated today, less refunds to me.'],
    ['My spending this week', spent(wk, '(' + wk + '+6)'), 'Same, for the current week.'],
    ['My spending this month', spent('(EOMONTH(TODAY(),-1)+1)', 'EOMONTH(TODAY(),0)'), "Same, for the calendar month. Parents' share is left out."],
    ['Monthly budget', '=' + S('Monthly budget'), 'From the Settings tab.'],
    ['Budget left', '=IF(N(B5)=0,"",B5-B4)', 'Monthly budget minus my spending this month.'],
    ['Total BDO charges', '=SUMIF(Transactions!$E:$E,"' + CARD + '",Transactions!$F:$F)', "Every card purchase in full, including parents' share."],
    ['BDO paid and refunded', '=-SUM(' + CF + '$K:$K)', 'Card payments plus refunds credited to the card.'],
    ['BDO card outstanding', '=ROUND(' + S('Opening card balance') + '+B7-B8,2)', 'Opening balance plus charges, minus payments and card refunds.'],
    ['Reserved in MariBank', '=ROUND(' + S('Opening MariBank reserve') + '+SUM(' + CF + '$L:$L),2)', 'Opening reserve plus transfers in, minus withdrawals and card payments made from MariBank.'],
    ['Still to set aside', '=MAX(0,ROUND(B9-B10,2))', 'Card outstanding minus MariBank reserve, never below zero.'],
    ['Parents still owe me', '=SUMIF(Transactions!$O:$O,">0")', 'Total of the Still Owed column.']
  ];
}

function ensureSetup_() {
  const ss = book_();
  if (!ss) throw userError_('The app cannot find your spreadsheet. See "If something goes wrong" in the setup guide.');
  const names = [TABS.tx.name, TABS.card.name, TABS.reimb.name, SETTINGS_TAB, SUMMARY_TAB];
  if (names.some(function (n) { return !ss.getSheetByName(n); })) setup();
}

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* Inside the script all money is whole centavos, so 0.1 + 0.2 = 0.3.  */
/* ------------------------------------------------------------------ */
function centavos_(v) {
  if (v === '' || v === null || v === undefined) return 0;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[₱,\s]|PHP/gi, ''));
  return isFinite(n) ? Math.round(n * 100) : NaN;
}

function isDate_(v) { return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime()); }

function readTab_(key, warnings) {
  const t = TABS[key], ss = book_(), sh = ss.getSheetByName(t.name);
  const last = sh.getLastRow(), out = [];
  if (last < 2) return out;
  const range = sh.getRange(2, 1, last - 1, t.cols.length);
  const raw = range.getValues(), shown = range.getDisplayValues(), tz = ss.getSpreadsheetTimeZone();
  raw.forEach(function (r, i) {
    const amountCol = t.cols.findIndex(function (c) { return c[0] === 'amount'; });
    if (r[1] === '' && r[amountCol] === '') return; // empty or unfinished row
    const rec = { row: i + 2 }, bad = [];
    t.cols.forEach(function (c, j) {
      if (c[2] === 'money') {
        rec[c[0]] = centavos_(r[j]);
        if (isNaN(rec[c[0]])) bad.push(c[1]);
      } else if (c[2] === 'date') {
        const m = String(shown[i][j]).match(/^\d{4}-\d{2}-\d{2}$/);
        rec[c[0]] = isDate_(r[j]) ? Utilities.formatDate(r[j], tz, 'yyyy-MM-dd') : (m ? m[0] : '');
        if (!rec[c[0]]) bad.push(c[1]);
      } else {
        rec[c[0]] = (typeof r[j] === 'string' ? r[j] : shown[i][j]).replace(/^'/, '').trim();
      }
    });
    if (!bad.length && key === 'tx' && rec.amount <= 0) bad.push('Amount');
    if (!bad.length && key === 'tx' && (rec.share < 0 || rec.share > rec.amount)) bad.push("Parents' Share");
    if (!bad.length && key === 'tx' && METHODS.indexOf(rec.method) < 0) bad.push('Payment Method');
    if (!bad.length && key === 'card' && rec.amount <= 0) bad.push('Amount');
    if (!bad.length && key === 'card' && !Object.keys(TYPE).some(function (k) { return TYPE[k] === rec.type; })) bad.push('Type');
    if (bad.length) {
      warnings.push(t.name + ' row ' + rec.row + ' is left out of the app because of its ' + bad.join(' and ') + '. Fix it in the spreadsheet, then refresh.');
      return;
    }
    rec.rev = rev_(key, rec);
    out.push(rec);
  });
  return out;
}

/** A fingerprint of a row, used to notice that it was changed somewhere else. */
function rev_(key, rec) {
  const s = JSON.stringify(TABS[key].cols.filter(function (c) { return c[0] !== 'created' && c[0] !== 'updated'; })
    .map(function (c) { return rec[c[0]]; }));
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36) + s.length;
}

function readSettingCells_() {
  const sh = book_().getSheetByName(SETTINGS_TAB), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) { if (r[0] !== '') out[r[0]] = r[1]; });
  return out;
}

function readSettings_(warnings) {
  const cells = readSettingCells_(), s = {};
  const list = function (v) {
    return String(v || '').split(',').map(function (x) { return x.trim(); })
      .filter(function (x, i, a) { return x && a.indexOf(x) === i; });
  };
  SETTINGS.forEach(function (d) { s[d[0]] = cells[d[1]] === undefined ? d[2] : cells[d[1]]; });
  ['budget', 'openCard', 'openBank'].forEach(function (k) {
    const c = centavos_(s[k]);
    if (isNaN(c)) warnings.push('Settings: "' + SETTINGS.find(function (d) { return d[0] === k; })[1] + '" is not a number, so it counts as zero.');
    s[k] = isNaN(c) ? 0 : c;
  });
  s.weekStart = s.weekStart === 'Sunday' ? 'Sunday' : 'Monday';
  s.categories = list(s.categories);
  if (!s.categories.length) s.categories = ['Other'];
  s.people = list(s.people);
  if (!s.people.length) s.people = ['Parents'];
  s.sample = s.mode === 'Sample';
  ['cutoffDate', 'dueDate'].forEach(function (k) {
    const v = isDate_(s[k]) ? Utilities.formatDate(s[k], TZ, 'yyyy-MM-dd') : String(s[k] || '').trim();
    s[k] = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
  });
  delete s.mode;
  return s;
}

function readAll_() {
  const warnings = [];
  return {
    tx: readTab_('tx', warnings), card: readTab_('card', warnings), reimb: readTab_('reimb', warnings),
    settings: readSettings_(warnings), warnings: warnings
  };
}

function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

function snapshot_() {
  const db = readAll_(), today = today_(), summary = compute_(db, today);
  const newest = function (a, b) { return b.date.localeCompare(a.date) || b.created.localeCompare(a.created) || b.row - a.row; };
  return {
    today: today, settings: db.settings, warnings: db.warnings, summary: summary,
    tx: db.tx.sort(newest), card: db.card.sort(newest), reimb: db.reimb.sort(newest),
    methods: METHODS, cardMethod: CARD, types: TYPE,
    sheetUrl: book_().getUrl(),
    syncedAt: Utilities.formatDate(new Date(), TZ, 'h:mm a')
  };
}

/* ------------------------------------------------------------------ */
/* THE CALCULATIONS. Every total in the app comes from this function.  */
/*                                                                     */
/*  Personal spending = (amount - parents' share), on the expense date */
/*                      minus my part of refunds, on the refund date   */
/*  Card outstanding  = opening + BDO charges - payments - refunds     */
/*  MariBank reserve  = opening + transfers - withdrawals              */
/*                      - payments made from MariBank                  */
/*  Still to set aside = max(0, outstanding - reserve)                 */
/*  Still owed        = parents' share - their part of refunds         */
/*                      - reimbursements received                      */
/*                                                                     */
/*  Transfers, card payments and reimbursements never touch spending.  */
/* ------------------------------------------------------------------ */
function compute_(db, today) {
  const S = db.settings, byId = {}, events = [];
  const card = { opening: S.openCard, charges: 0, payments: 0, refunds: 0, openingReserve: S.openBank, transfers: 0, withdrawals: 0, paidFromBank: 0 };

  db.tx.forEach(function (t) {
    byId[t.id] = t;
    t.refunded = 0; t.refundedShare = 0; t.refundedToCard = 0; t.received = 0; t.links = { card: [], reimb: [] };
    if (t.method === CARD) card.charges += t.amount;
    events.push({ date: t.date, cat: t.cat || 'Other', method: t.method, mine: t.amount - t.share, theirs: t.share, refund: 0 });
  });

  db.card.forEach(function (c) {
    if (c.type === TYPE.TRANSFER) card.transfers += c.amount;
    if (c.type === TYPE.WITHDRAW) card.withdrawals += c.amount;
    if (c.type === TYPE.PAYMENT) { card.payments += c.amount; card.paidFromBank += c.fromBank; }
    if (REFUND_TYPES.indexOf(c.type) < 0) return;
    if (c.type === TYPE.REFUND_CARD) card.refunds += c.amount;
    if (!c.linkId) return; // unlinked refunds only lower the card balance
    const t = byId[c.linkId];
    if (t) {
      t.refunded += c.amount; t.refundedShare += c.share; t.links.card.push(c.id);
      if (c.type === TYPE.REFUND_CARD) t.refundedToCard += c.amount;
    }
    events.push({ date: c.date, cat: t ? t.cat || 'Other' : 'Other', method: t ? t.method : 'Other', mine: 0, theirs: 0, refund: c.amount - c.share });
  });

  db.reimb.forEach(function (r) {
    const t = byId[r.linkId];
    if (t) { t.received += r.amount; t.links.reimb.push(r.id); }
  });

  const owed = { total: 0, back: 0, byPerson: {} };
  db.tx.forEach(function (t) {
    t.owed = t.share - t.refundedShare - t.received;
    t.status = !t.share ? '' : t.owed < 0 ? 'Owe back'
      : t.owed === 0 ? (t.received > 0 ? 'Fully reimbursed' : 'Refunded')
      : t.received > 0 ? 'Partially reimbursed' : 'Pending';
    if (t.owed > 0) { owed.total += t.owed; owed.byPerson[t.owedBy] = (owed.byPerson[t.owedBy] || 0) + t.owed; }
    if (t.owed < 0) owed.back -= t.owed;
  });

  card.outstanding = card.opening + card.charges - card.payments - card.refunds;
  card.reserved = card.openingReserve + card.transfers - card.withdrawals - card.paidFromBank;
  card.needed = Math.max(0, card.outstanding - card.reserved);

  const period = function (from, to) {
    const p = { from: from, to: to, gross: 0, refunds: 0, parents: 0, spent: 0 }, cat = {}, method = {};
    events.forEach(function (e) {
      if (e.date < from || e.date > to) return;
      const net = e.mine - e.refund;
      p.gross += e.mine; p.refunds += e.refund; p.parents += e.theirs; p.spent += net;
      if (net) { cat[e.cat] = (cat[e.cat] || 0) + net; method[e.method] = (method[e.method] || 0) + net; }
    });
    const rank = function (o) {
      return Object.keys(o).map(function (k) { return { name: k, amount: o[k] }; }).sort(function (a, b) { return b.amount - a.amount; });
    };
    p.byCat = rank(cat); p.byMethod = rank(method);
    return p;
  };

  const months = {}, thisMonth = today.slice(0, 7);
  events.concat([{ date: today }]).forEach(function (e) {
    const m = e.date.slice(0, 7);
    if (!months[m]) months[m] = period(m + '-01', m + '-31');
  });
  const dow = new Date(today + 'T00:00:00Z').getUTCDay();
  const weekFrom = addDays_(today, -(S.weekStart === 'Sunday' ? dow : (dow + 6) % 7));
  return {
    day: period(today, today), week: period(weekFrom, addDays_(weekFrom, 6)), month: months[thisMonth], months: months,
    budgetLeft: S.budget ? S.budget - months[thisMonth].spent : null, card: card, owed: owed
  };
}

function addDays_(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Compares the app's totals with the spreadsheet's own formulas on the Summary tab. */
function check_() {
  SpreadsheetApp.flush();
  const s = compute_(readAll_(), today_()), sh = book_().getSheetByName(SUMMARY_TAB);
  const cells = {};
  sh.getRange(2, 1, summaryRows_().length, 2).getValues().forEach(function (r) { cells[r[0]] = r[1]; });
  return [
    ['My spending today', s.day.spent], ['My spending this week', s.week.spent], ['My spending this month', s.month.spent],
    ['BDO card outstanding', s.card.outstanding], ['Reserved in MariBank', s.card.reserved],
    ['Still to set aside', s.card.needed], ['Parents still owe me', s.owed.total]
  ].map(function (r) {
    const sheet = centavos_(cells[r[0]]);
    return { name: r[0], app: r[1], sheet: isNaN(sheet) ? null : sheet, same: sheet === r[1] };
  });
}

/* ------------------------------------------------------------------ */
/* Writing                                                             */
/* ------------------------------------------------------------------ */
function stamp_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }

function toRow_(key, rec) {
  const tz = book_().getSpreadsheetTimeZone();
  return TABS[key].cols.map(function (c) {
    const v = rec[c[0]];
    if (c[2] === 'money') return v ? v / 100 : (c[0] === 'amount' ? 0 : '');
    if (c[2] === 'date') return Utilities.parseDate(v, tz, 'yyyy-MM-dd');
    // The leading apostrophe makes Sheets keep text as text: "7-11" stays a shop,
    // not July 11, and a note that starts with "=" can never run as a formula.
    return v ? "'" + v : '';
  });
}

function append_(key, records) {
  const t = TABS[key], sh = book_().getSheetByName(t.name), now = stamp_();
  // Formula columns make getLastRow() unreliable, so look for the last row with anything typed in it.
  let last = 1;
  const n = sh.getLastRow();
  if (n > 1) {
    sh.getRange(2, 1, n - 1, t.cols.length).getValues().forEach(function (r, i) {
      if (r.some(function (v) { return v !== ''; })) last = i + 2;
    });
  }
  const need = last + records.length - sh.getMaxRows();
  if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 200);
  sh.getRange(last + 1, 1, records.length, t.cols.length).setValues(records.map(function (r) {
    r.created = r.created || now; r.updated = now;
    return toRow_(key, r);
  }));
}

function overwrite_(key, rec) {
  const t = TABS[key], sh = book_().getSheetByName(t.name);
  rec.updated = stamp_();
  sh.getRange(rec.row, 1, 1, t.cols.length).setValues([toRow_(key, rec)]);
}

function removeRows_(key, records) {
  const sh = book_().getSheetByName(TABS[key].name);
  records.map(function (r) { return r.row; }).sort(function (a, b) { return b - a; }).forEach(function (row) {
    if (sh.getMaxRows() < 50) sh.insertRowsAfter(sh.getMaxRows(), 200);
    sh.deleteRow(row);
  });
}

function newId_(prefix) {
  return prefix + '-' + today_().replace(/-/g, '').slice(2) + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase();
}

/** Rows typed or copy-pasted in the spreadsheet get a fresh ID if theirs is missing or already used. */
function assignMissingIds_(only) {
  const ss = book_();
  (only ? [only] : Object.keys(TABS)).forEach(function (k) {
    const t = TABS[k], sh = ss.getSheetByName(t.name), last = sh.getLastRow();
    if (last < 2) return;
    const amountCol = t.cols.findIndex(function (c) { return c[0] === 'amount'; }), seen = {};
    sh.getRange(2, 1, last - 1, t.cols.length).getValues().forEach(function (r, i) {
      if (r[1] === '' || r[amountCol] === '') return;
      const id = String(r[0]).trim();
      if (id && !seen[id]) { seen[id] = true; return; }
      const fresh = newId_(t.prefix);
      seen[fresh] = true;
      sh.getRange(i + 2, 1).setValue(fresh);
    });
  });
}

/* ---- validation helpers ---- */
function text_(v, max) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); }
function money_(v, label, allowZero) {
  if (typeof v !== 'number' || !isFinite(v) || Math.round(v) !== v || v < 0 || v > 1e11) throw userError_(label + ' must be a valid peso amount.');
  if (!allowZero && v === 0) throw userError_(label + ' must be more than ₱0.');
  return v;
}
function date_(v) {
  const s = String(v || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || addDays_(s, 0) !== s) throw userError_('Pick a valid date.');
  return s;
}
function id_(v, prefix) {
  if (!new RegExp('^' + prefix + '-[A-Z0-9-]{4,40}$').test(String(v || ''))) throw userError_('This entry has no valid ID. Refresh and try again.');
  return v;
}
function peso_(c) {
  return (c < 0 ? '-' : '') + '₱' + (Math.abs(c) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Finds the row being changed. `p.rev` is what the app last saw; if the row has
 * changed since (say, in the spreadsheet), stop rather than overwrite it.
 * With no rev it is a new entry; if its ID is already saved (a retry after a lost
 * connection) that same row is updated, so a retry never creates a duplicate.
 */
function locate_(rows, p) {
  const found = rows.find(function (r) { return r.id === p.id; });
  if (p.rev && !found) throw userError_('This entry was deleted somewhere else. Refresh to see the latest.');
  if (p.rev && found.rev !== p.rev) throw userError_('This entry was changed somewhere else. Refresh, then edit it again.');
  return found;
}

/** Tries a change on a copy, checks the books still make sense, and only then lets it be written. */
function checkBooks_(before, after, txIds) {
  const was = compute_(before, today_()), now = compute_(after, today_());
  if (now.card.reserved < 0 && now.card.reserved < was.card.reserved) {
    throw userError_('That is more than you have in MariBank. The reserve would be ' + peso_(now.card.reserved) + '.');
  }
  txIds.forEach(function (id) {
    const t = after.tx.find(function (x) { return x.id === id; });
    if (!t) return;
    if (t.refunded > t.amount) throw userError_('Refunds (' + peso_(t.refunded) + ') would be more than the expense (' + peso_(t.amount) + ').');
    if (t.refundedShare > t.share) throw userError_("The parents' part of the refund (" + peso_(t.refundedShare) + ') would be more than their share (' + peso_(t.share) + ').');
    if (t.refunded - t.refundedShare > t.amount - t.share) throw userError_('Your part of the refund would be more than your share of the expense (' + peso_(t.amount - t.share) + ').');
    if (t.refundedToCard && t.method !== CARD) throw userError_('This expense has a refund to the BDO card. Change or delete that refund first.');
  });
  return after;
}

function copy_(db) { return JSON.parse(JSON.stringify(db)); }
function put_(rows, rec, found) {
  if (found) rows[rows.findIndex(function (r) { return r.id === rec.id; })] = rec; else rows.push(rec);
}

/* ---- expenses ---- */
function saveExpense_(p) {
  const db = readAll_();
  const rec = {
    id: id_(p.id, 'TX'), date: date_(p.date), desc: text_(p.desc, 120), cat: text_(p.cat, 40), method: p.method,
    amount: money_(p.amount, 'Amount'), share: money_(p.share || 0, 'Amount owed', true), owedBy: text_(p.owedBy, 40), notes: text_(p.notes, 500)
  };
  if (!rec.desc) throw userError_('Add a short description.');
  if (!rec.cat) throw userError_('Pick a category.');
  if (METHODS.indexOf(rec.method) < 0) throw userError_('Pick how you paid.');
  if (rec.share > rec.amount) throw userError_('The amount owed cannot be more than the expense.');
  if (rec.share && !rec.owedBy) throw userError_('Pick who owes you.');
  if (!rec.share) rec.owedBy = '';
  const found = locate_(db.tx, p);
  if (found) { rec.row = found.row; rec.created = found.created; }
  const after = copy_(db);
  put_(after.tx, rec, found);
  checkBooks_(db, after, [rec.id]);
  const t = after.tx.find(function (x) { return x.id === rec.id; });
  const old = found && db.tx.find(function (x) { return x.id === rec.id; });
  if (t.owed < 0 && t.owed < old.owed) {
    throw userError_('You have already received ' + peso_(t.received) + ' for this, so the amount owed cannot go below that.');
  }
  if (found) overwrite_('tx', rec); else append_('tx', [rec]);
}

function deleteExpense_(p) {
  const db = readAll_(), found = locate_(db.tx, p);
  if (!found) return; // already gone
  const cards = db.card.filter(function (c) { return c.linkId === p.id; });
  const reimbs = db.reimb.filter(function (r) { return r.linkId === p.id; });
  if ((cards.length || reimbs.length) && !p.cascade) throw userError_('This expense has linked refunds or reimbursements. Refresh and try again.');
  // Linked entries go first, so a failure half-way never leaves one pointing at nothing.
  removeRows_('reimb', reimbs);
  removeRows_('card', cards);
  removeRows_('tx', [found]);
}

/* ---- MariBank transfers, card payments, refunds ---- */
function saveCard_(p) {
  const db = readAll_();
  const rec = {
    id: id_(p.id, 'CF'), date: date_(p.date), type: p.type, amount: money_(p.amount, 'Amount'),
    fromBank: 0, linkId: '', share: 0, notes: text_(p.notes, 500)
  };
  if (!Object.keys(TYPE).some(function (k) { return TYPE[k] === rec.type; })) throw userError_('Pick what kind of entry this is.');
  if (rec.type === TYPE.PAYMENT) {
    rec.fromBank = money_(p.fromBank || 0, 'Amount from MariBank', true);
    if (rec.fromBank > rec.amount) throw userError_('The part from MariBank cannot be more than the payment.');
  }
  if (REFUND_TYPES.indexOf(rec.type) >= 0) {
    rec.linkId = text_(p.linkId, 60);
    if (rec.linkId) {
      const t = db.tx.find(function (x) { return x.id === rec.linkId; });
      if (!t) throw userError_('The refunded expense no longer exists. Refresh and pick another.');
      if (rec.date < t.date) throw userError_('The refund cannot be dated before the expense.');
      rec.share = money_(p.share || 0, "Parents' part", true);
      if (rec.share > rec.amount) throw userError_("The parents' part cannot be more than the refund.");
    } else if (rec.type === TYPE.REFUND_OTHER) {
      throw userError_('Pick which expense was refunded.');
    }
  }
  const found = locate_(db.card, p);
  if (found) { rec.row = found.row; rec.created = found.created; }
  const after = copy_(db);
  put_(after.card, rec, found);
  checkBooks_(db, after, [rec.linkId]);
  if (found) overwrite_('card', rec); else append_('card', [rec]);
}

function deleteCard_(p) {
  const db = readAll_(), found = locate_(db.card, p);
  if (!found) return;
  const after = copy_(db);
  after.card = after.card.filter(function (c) { return c.id !== p.id; });
  checkBooks_(db, after, []);
  removeRows_('card', [found]);
}

/* ---- reimbursements: one payment can cover several expenses ---- */
function saveReimb_(p) {
  const db = readAll_(), after = copy_(db), items = Array.isArray(p.items) ? p.items : [];
  if (!items.length) throw userError_('Enter how much you received.');
  if (items.length > 200) throw userError_('That is too many expenses for one payment.');
  const date = date_(p.date), notes = text_(p.notes, 500), group = p.group ? id_(p.group, 'PG') : '', add = [], change = [];
  items.forEach(function (it) {
    const t = db.tx.find(function (x) { return x.id === it.linkId; });
    if (!t || !t.share) throw userError_('One of these expenses is no longer owed. Refresh and try again.');
    const giveBack = it.amount < 0; // money you return after a refund
    const amount = giveBack ? -money_(-it.amount, 'Amount') : money_(it.amount, 'Amount');
    if (date < t.date) throw userError_('The payment cannot be dated before "' + t.desc + '".');
    const found = locate_(db.reimb, it);
    const rec = { id: id_(it.id, 'RB'), date: date, linkId: t.id, from: t.owedBy, amount: amount, group: found ? found.group : group, notes: notes };
    if (found) { rec.row = found.row; rec.created = found.created; change.push(rec); } else add.push(rec);
    put_(after.reimb, rec, found);
  });
  compute_(db, today_());
  compute_(after, today_());
  items.forEach(function (it) {
    const t = after.tx.find(function (x) { return x.id === it.linkId; }), old = db.tx.find(function (x) { return x.id === it.linkId; });
    if (t.owed < 0 && t.owed < old.owed) throw userError_('That is more than what is still owed for "' + t.desc + '".');
    if (it.amount < 0 && t.owed > 0) throw userError_('That is more than you need to give back for "' + t.desc + '".');
  });
  change.forEach(function (r) { overwrite_('reimb', r); });
  if (add.length) append_('reimb', add);
}

function deleteReimb_(p) {
  const found = locate_(readTab_('reimb', []), p);
  if (found) removeRows_('reimb', [found]);
}

/* ---- settings ---- */
function saveSettings_(p) {
  const list = function (v, label) {
    const a = String(v || '').split(',').map(function (x) { return text_(x, 40); }).filter(function (x, i, all) { return x && all.indexOf(x) === i; });
    if (!a.length) throw userError_(label + ' needs at least one name.');
    return a.join(', ');
  };
  const values = {
    budget: p.budget ? money_(p.budget, 'Budget') / 100 : '',
    openCard: money_(p.openCard || 0, 'Opening card balance', true) / 100,
    openBank: money_(p.openBank || 0, 'Opening MariBank reserve', true) / 100,
    weekStart: p.weekStart === 'Sunday' ? 'Sunday' : 'Monday',
    categories: "'" + list(p.categories, 'Categories'), people: "'" + list(p.people, 'People who owe me')
  };
  [['cutoffDate', 'Statement date'], ['dueDate', 'Due date']].forEach(function (d) {
    if (p[d[0]] === undefined) return;
    const v = String(p[d[0]]).trim();
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw userError_(d[1] + ' is not a date.');
    values[d[0]] = v ? "'" + v : '';
  });
  writeSettings_(values);
}

function writeSettings_(values) {
  const sh = book_().getSheetByName(SETTINGS_TAB);
  const labels = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(function (r) { return r[0]; });
  SETTINGS.forEach(function (d) {
    if (!Object.prototype.hasOwnProperty.call(values, d[0])) return;
    let row = labels.indexOf(d[1]) + 1;
    if (!row) { labels.push(d[1]); row = labels.length; sh.getRange(row, 1).setValue(d[1]); }
    sh.getRange(row, 2).setValue(values[d[0]]);
  });
}

/* ------------------------------------------------------------------ */
/* Fictional records, for trying the app before using real data        */
/* ------------------------------------------------------------------ */
function loadSample_() {
  const db = readAll_();
  if (db.tx.length || db.card.length || db.reimb.length || db.warnings.length) throw userError_('Sample records can only be loaded into an empty spreadsheet.');
  const today = today_(), ago = function (n) { return addDays_(today, -n); }, note = 'Fictional sample';
  const tx = function (n, days, desc, cat, method, amount, share, owedBy) {
    return { id: 'TX-SAMPLE-' + n, date: ago(days), desc: desc, cat: cat, method: method, amount: amount * 100, share: (share || 0) * 100, owedBy: owedBy || '', notes: note };
  };
  const cf = function (n, days, type, amount, o) {
    return Object.assign({ id: 'CF-SAMPLE-' + n, date: ago(days), type: type, amount: amount * 100, fromBank: 0, linkId: '', share: 0, notes: note }, o || {});
  };
  writeSettings_({ budget: 12000, openCard: 0, openBank: 0, mode: 'Sample' });
  append_('tx', [
    tx('0001', 33, 'Scrubs, two sets', 'School', CARD, 1800), tx('0002', 31, 'Internet bill', 'Bills', CARD, 1699, 1699, 'Dad'),
    tx('0003', 12, 'Weekly groceries', 'Groceries', CARD, 2450, 1450, 'Mom'), tx('0004', 9, 'Running shoes', 'Shopping', CARD, 3200),
    tx('0005', 6, 'Water and electric bill', 'Bills', 'E-wallet', 2380, 2380, 'Mom'), tx('0006', 4, 'Photocopies and handouts', 'School', 'Cash', 185),
    tx('0007', 2, 'Lunch near the hospital', 'Food', 'Cash', 165), tx('0008', 1, 'Grab to duty', 'Transport', 'E-wallet', 240),
    tx('0009', 0, 'Coffee and sandwich', 'Food', CARD, 295), tx('0010', 0, 'Jeepney fare', 'Transport', 'Cash', 26)
  ]);
  append_('card', [
    cf('0001', 29, TYPE.TRANSFER, 3499), cf('0002', 20, TYPE.PAYMENT, 3499, { fromBank: 349900 }),
    cf('0003', 8, TYPE.TRANSFER, 2500), cf('0004', 3, TYPE.REFUND_CARD, 500, { linkId: 'TX-SAMPLE-0004', notes: 'Fictional sample: price adjustment' })
  ]);
  append_('reimb', [
    { id: 'RB-SAMPLE-0001', date: ago(25), linkId: 'TX-SAMPLE-0002', from: 'Dad', amount: 169900, group: '', notes: note },
    { id: 'RB-SAMPLE-0002', date: ago(5), linkId: 'TX-SAMPLE-0003', from: 'Mom', amount: 50000, group: '', notes: note }
  ]);
}

/** Only works while sample records are loaded, so it can never wipe real data. */
function clearSample_() {
  if (!readSettings_([]).sample) throw userError_('There are no sample records to clear.');
  const ss = book_();
  Object.keys(TABS).forEach(function (k) {
    const sh = ss.getSheetByName(TABS[k].name);
    sh.getRange(2, 1, sh.getMaxRows() - 1, TABS[k].cols.length).clearContent();
  });
  writeSettings_({ budget: '', openCard: 0, openBank: 0, mode: 'Real' });
}

return { api: api };
}

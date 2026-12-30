
'use strict';
var D = null;
var ui = { tab: 'home', period: 'month', month: null, q: '', cat: '', method: '', when: '', owedView: 'open', mineWhen: '', loadedAt: 0, busy: false };
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var dlg = $('#dlg'), form = null;

/* ---------- formatting ---------- */
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function peso(c) { return (c < 0 ? '−' : '') + '₱' + (Math.abs(c) / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function P(c, cls) { return '<span class="num ' + (cls || '') + '">' + peso(c) + '</span>'; }
function plain(c) { return c ? (c / 100).toFixed(2).replace(/\.00$/, '') : ''; }
function parse(v) {
  var s = String(v || '').replace(/[₱,\s]/g, '');
  if (s === '') return 0;
  return /^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(s) ? Math.round(parseFloat(s) * 100) : NaN;
}
function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
function fmtDate(iso, o) { return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC', month: 'short', day: 'numeric' }, iso.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}, o || {})); }
function monthName(m) { return new Date(m + '-01T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }); }
function methodName(m) { return m === D.cardMethod ? 'BDO card' : m; }
function newId(prefix) {
  var a = new Uint8Array(8), abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  crypto.getRandomValues(a);
  return prefix + '-' + today().replace(/-/g, '').slice(2) + '-' + Array.prototype.map.call(a, function (x) { return abc[x % 32]; }).join('');
}
function find(list, id) { return D[list].find(function (x) { return x.id === id; }); }
function toast(t) { var e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, 3200); }
function icon(n, cls) { return '<svg class="i ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }

/* ---------- talking to the spreadsheet ---------- */
function call(action, payload) { return Connect.call(action, payload); }
function take(r) { D = r.data; ui.loadedAt = Date.now(); render(); }
function refresh(quiet) {
  if (ui.busy) return;
  ui.busy = true; document.body.classList.add('busy');
  call('load').then(function (r) { take(r); if (!quiet) toast('Up to date with your spreadsheet'); }).catch(function (e) {
    if (D) toast(e.message);
    else $('#main').innerHTML = '<div class="empty"><b>The spreadsheet did not open</b>' + esc(e.message) + '<br><br><button class="btn main" data-act="refresh">Try again</button></div>';
  }).finally(function () { ui.busy = false; document.body.classList.remove('busy'); });
}

/* ---------- screens ---------- */
function render() {
  if (!D) return;
  $('#main').removeAttribute('aria-busy');
  $$('nav button').forEach(function (b) { if (b.dataset.tab === ui.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  $('.dock').hidden = innerWidth < 900 && (ui.tab === 'card' || ui.tab === 'owed');
  var title = { home: 'Dashboard', list: 'Expenses', mine: 'My expenses', card: 'Credit Card', owed: 'Reimbursements' }[ui.tab];
  var h = '<header class="top"><h1>' + title + '</h1><button class="icon" data-act="refresh" aria-label="Refresh from Google Sheets. Last synced ' + esc(D.syncedAt) + '" title="Synced ' + esc(D.syncedAt) + '">' + icon('sync', 'spin') + '</button><button class="icon" data-act="settings" aria-label="Settings">' + icon('gear') + '</button></header>';
  if (D.settings.sample) h += '<div class="note">These are fictional sample records.<button data-act="clear">Clear them and start with my own</button></div>';
  D.warnings.forEach(function (w) { h += '<div class="note warn">' + esc(w) + '</div>'; });
  $('#main').innerHTML = h + { home: vHome, list: vList, mine: vMine, card: vCard, owed: vOwed }[ui.tab]();
  if (ui.tab === 'list') fillList();
}

function vHome() {
  var s = D.summary, h = '';
  if (!D.tx.length && !D.card.length) {
    h += '<div class="note"><b>Nothing here yet.</b> Add your first expense, or look around with fictional records first.<button data-act="sample">Load sample records</button></div>';
  }
  var months = Object.keys(s.months).sort(), m = ui.month && s.months[ui.month] ? ui.month : D.today.slice(0, 7);
  var now = m === D.today.slice(0, 7), p = ui.period === 'month' ? s.months[m] : s[ui.period], i = months.indexOf(m);
  h += '<div class="cols"><div><section><h2>BDO card fund</h2>' + fund() + (s.card.needed ? '<button class="btn mari" data-act="cf" data-v="TRANSFER">Move money to MariBank</button>' : '') + '</section>';
  h += '<section><h2>My spending</h2><div class="periods" role="tablist">';
  [['day', 'Today'], ['week', 'This week'], ['month', 'This month']].forEach(function (x) {
    h += '<button role="tab" aria-selected="' + (ui.period === x[0]) + '" data-act="period" data-v="' + x[0] + '"><span>' + x[1] + '</span><b class="num">' + peso(s[x[0]].spent) + '</b></button>';
  });
  h += '</div>';
  if (D.settings.budget) {
    var left = s.budgetLeft, used = Math.max(0, Math.min(100, s.month.spent / D.settings.budget * 100));
    h += '<div class="line"><span>Monthly budget</span><b class="num ' + (left < 0 ? 'gap' : '') + '">' + peso(Math.abs(left)) + (left < 0 ? ' over' : ' left') + '</b></div><div class="meter ' + (left < 0 ? 'over' : '') + '"><i style="width:' + used + '%"></i></div><p class="small mute">' + peso(s.month.spent) + ' of ' + peso(D.settings.budget) + '</p>';
  } else h += '<button class="link" data-act="settings">Set a monthly budget</button>';
  h += '</section>';
  h += '<section><h2>Parents owe me</h2>' + owedBox() + '<button class="link" data-act="goto" data-v="owed">See reimbursements</button></section></div>';
  h += '<div><section>';
  if (ui.period === 'month') {
    h += '<div class="month"><button class="icon" data-act="month" data-v="' + (months[i - 1] || '') + '" aria-label="Earlier month"' + (i > 0 ? '' : ' disabled style="opacity:.25"') + '>' + icon('prev') + '</button><b>' + monthName(m) + '</b><button class="icon" data-act="month" data-v="' + (months[i + 1] || '') + '" aria-label="Later month"' + (i < months.length - 1 ? '' : ' disabled style="opacity:.25"') + '>' + icon('next') + '</button></div>';
    if (!now) h += '<div class="line" style="margin-bottom:12px"><span>My spending</span><b>' + P(p.spent) + '</b></div>';
  }
  h += '<h2>By category</h2>' + bars(p.byCat) + '<h2 style="margin-top:26px">By payment method</h2>' + bars(p.byMethod, true);
  if (p.refunds) h += '<p class="small mute" style="margin-top:14px">Already less ' + peso(p.refunds) + ' in refunds to me.</p>';
  if (p.parents) h += '<p class="small mute" style="margin-top:14px">Not counted: ' + peso(p.parents) + ' paid for parents.</p>';
  return h + '</section></div></div>';
}
function bars(list, methods) {
  if (!list.length) return '<p class="mute">No spending in this period.</p>';
  var max = Math.max.apply(null, list.map(function (x) { return x.amount; }).concat([1]));
  var total = list.reduce(function (a, x) { return a + Math.max(0, x.amount); }, 0);
  return '<div class="stats">' + list.map(function (x) {
    var card = methods && x.name === D.cardMethod;
    var pct = total && x.amount > 0 ? Math.round(x.amount / total * 100) + '%' : '';
    return '<div class="stat">' + mark(methods ? 'card' : catIcon(x.name), card ? 'bdo' : '') + '<div><div class="line"><span>' + esc(methods ? methodName(x.name) : x.name) + '<small>' + pct + '</small></span>' + P(x.amount) + '</div><div class="meter"><i class="' + (card ? 'card' : '') + '" style="width:' + Math.max(0, x.amount / max * 100) + '%"></i></div></div></div>';
  }).join('') + '</div>';
}
function catIcon(c) {
  var n = String(c || '').toLowerCase();
  var map = [[/grocer|market/, 'basket'], [/food|dining|meal|coffee/, 'food'], [/transport|commute|fare/, 'bus'], [/school|book|tuition/, 'book'], [/bill|utilit/, 'bolt'], [/health|medic/, 'health'], [/shop/, 'bag'], [/leisure|fun|entertain/, 'leisure']];
  var hit = map.filter(function (x) { return x[0].test(n); })[0];
  return hit ? hit[1] : 'tag';
}
function mark(name, cls) { return '<span class="ic ' + (cls || '') + '" aria-hidden="true">' + icon(name) + '</span>'; }
function fund() {
  var c = D.summary.card, out = Math.max(0, c.outstanding), res = Math.max(0, c.reserved), max = Math.max(out, res, 1);
  var w = function (v) { return 'width:' + v / max * 100 + '%'; };
  var head = '<div class="head ' + (c.needed ? 'gap' : 'ok') + '"><span>' + (c.needed ? 'Still to set aside' : 'Still to set aside: nothing, you are covered') + '</span><b class="num">' + peso(c.needed) + '</b></div>';
  return '<div class="fund">' + head + '<div class="line bdo"><span>' + (c.outstanding < 0 ? 'Credit on the BDO card' : 'Unpaid on the BDO card') + '</span><b class="num">' + peso(Math.abs(c.outstanding)) + '</b></div><div class="track" aria-hidden="true">' + (out ? '<i class="b" style="' + w(out) + '"></i>' : '') + '</div>' +
    '<div class="line mari"><span>Reserved in MariBank</span><b class="num">' + peso(c.reserved) + '</b></div><div class="track" aria-hidden="true">' + (res ? '<i class="o" style="' + w(res) + '"></i>' : '') + (c.needed ? '<i class="r" style="' + w(c.needed) + '"></i>' : '') + '</div></div>';
}
function owedBox() {
  var o = D.summary.owed, names = Object.keys(o.byPerson), h = '<div class="line"><span>Outstanding</span><b class="num owed-total">' + peso(o.total) + '</b></div>';
  if (names.length) h += names.map(function (n) { return '<div class="line mute" style="padding-top:6px"><span>' + esc(n) + '</span>' + P(o.byPerson[n]) + '</div>'; }).join('');
  if (o.back) h += '<p class="small gap" style="padding-top:8px">You need to give back ' + peso(o.back) + ' after a refund.</p>';
  return h;
}

function opts(list, sel, all) { return (all ? '<option value="">' + all + '</option>' : '') + list.map(function (x) { var v = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] : x; return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
function cats() { return D.settings.categories.concat(D.tx.map(function (t) { return t.cat; })).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }
function vList() {
  var months = Object.keys(D.summary.months).sort().reverse();
  return '<div class="filters"><input type="search" id="q" placeholder="Search expenses" aria-label="Search expenses" value="' + esc(ui.q) + '">' +
    '<select id="f-when" aria-label="Date">' + opts([['day', 'Today'], ['week', 'This week']].concat(months.map(function (m) { return [m, monthName(m)]; })), ui.when, 'All dates') + '</select>' +
    '<select id="f-cat" aria-label="Category">' + opts(cats(), ui.cat, 'All categories') + '</select>' +
    '<select id="f-method" aria-label="Payment method" class="wide">' + opts(D.methods.map(function (m) { return [m, methodName(m)]; }).concat([['owed', 'For parents only']]), ui.method, 'All payment methods') + '</select></div><div id="results"></div>';
}
function fillList() {
  var s = D.summary, q = ui.q.trim().toLowerCase(), any = q || ui.cat || ui.method || ui.when;
  var list = D.tx.filter(function (t) {
    if (ui.cat && t.cat !== ui.cat) return false;
    if (ui.method === 'owed' ? !t.share : ui.method && t.method !== ui.method) return false;
    if (ui.when) { var p = s[ui.when] || s.months[ui.when]; if (p && (t.date < p.from || t.date > p.to)) return false; }
    return !q || [t.desc, t.notes, t.cat, t.method, t.owedBy, plain(t.amount)].join(' ').toLowerCase().indexOf(q) >= 0;
  });
  var h = '';
  if (!list.length) h = '<p class="empty">' + (any ? '<b>No matching expenses</b>Try another word or clear a filter.<br><button class="link" data-act="unfilter">Clear search and filters</button>' : '<b>No expenses yet</b>Tap Add expense to record the first one.') + '</p>';
  else {
    var paid = 0, mine = 0, day = '';
    list.forEach(function (t) { paid += t.amount; mine += t.amount - t.share; });
    h = '<p class="small mute sum">' + list.length + (list.length === 1 ? ' expense, ' : ' expenses, ') + peso(paid) + ' paid' + (mine !== paid ? ', ' + peso(mine) + ' is mine' : '') + '</p>';
    list.forEach(function (t) {
      if (t.date !== day) {
        if (day) h += '</div>';
        day = t.date;
        var sum = list.reduce(function (a, x) { return a + (x.date === day ? x.amount - x.share : 0); }, 0);
        h += '<div class="day"><span>' + (day === D.today ? 'Today' : fmtDate(day, { weekday: 'short' })) + '</span>' + P(sum) + '</div><div class="list">';
      }
      h += txRow(t);
    });
    h += '</div>';
  }
  $('#results').innerHTML = h;
}
function myPart(t) { return t.amount - t.share - ((t.refunded || 0) - (t.refundedShare || 0)); }
function vMine() {
  var all = D.tx.filter(function (t) { return myPart(t) > 0; });
  var months = all.map(function (t) { return t.date.slice(0, 7); }).filter(function (m, i, a) { return a.indexOf(m) === i; }).sort().reverse();
  if (ui.mineWhen && months.indexOf(ui.mineWhen) < 0) ui.mineWhen = '';
  var list = all.filter(function (t) { return !ui.mineWhen || t.date.slice(0, 7) === ui.mineWhen; }).sort(function (a, b) { return b.date.localeCompare(a.date) || b.created.localeCompare(a.created); });
  var total = 0, onCard = 0;
  list.forEach(function (t) { total += myPart(t); if (t.method === D.cardMethod) onCard += myPart(t); });
  var h = '<div class="narrow"><section><span class="mute small">Spent on myself</span><b class="num mine-total">' + peso(total) + '</b><p class="small mute">' + list.length + (list.length === 1 ? ' expense' : ' expenses') + (onCard ? ', ' + peso(onCard) + ' on the BDO card' : '') + '</p></section>';
  h += '<div class="filters"><select id="f-mine" class="wide" aria-label="Month">' + opts(months.map(function (m) { return [m, monthName(m)]; }), ui.mineWhen, 'All dates') + '</select></div>';
  if (!list.length) return h + '<p class="empty"><b>No expenses of your own yet</b>Purchases that nobody pays you back for show here.</p></div>';
  var day = '';
  list.forEach(function (t) {
    if (t.date !== day) {
      if (day) h += '</div>';
      day = t.date;
      h += '<div class="day"><span>' + (day === D.today ? 'Today' : fmtDate(day, { weekday: 'short' })) + '</span>' + P(list.reduce(function (a, x) { return a + (x.date === day ? myPart(x) : 0); }, 0)) + '</div><div class="list">';
    }
    var sub = esc(t.cat) + ', <span class="' + (t.method === D.cardMethod ? 'bdo' : '') + '">' + esc(methodName(t.method)) + '</span>';
    h += '<button class="row" data-act="edit-tx" data-id="' + esc(t.id) + '">' + mark(catIcon(t.cat)) + '<span class="what"><b>' + esc(t.desc) + '</b><small>' + sub + '</small></span><span class="r"><b class="num">' + peso(myPart(t)) + '</b>' + (myPart(t) !== t.amount ? '<small>of ' + peso(t.amount) + '</small>' : '') + '</span></button>';
  });
  return h + '</div></div>';
}
function txRow(t) {
  var extra = '';
  if (t.share) extra += '<small>' + (t.share === t.amount ? 'All for ' + esc(t.owedBy) : peso(t.share) + ' for ' + esc(t.owedBy)) + '</small>';
  if (t.refunded) extra += '<small>' + peso(t.refunded) + ' refunded</small>';
  return '<button class="row" data-act="edit-tx" data-id="' + esc(t.id) + '">' + mark(catIcon(t.cat)) + '<span class="what"><b>' + esc(t.desc) + '</b><small>' + esc(t.cat) + ', <span class="' + (t.method === D.cardMethod ? 'bdo' : '') + '">' + esc(methodName(t.method)) + '</span></small></span><span class="r"><b class="num">' + peso(t.amount) + '</b>' + extra + '</span></button>';
}

function longDate(d) { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); }
function dueAmount(cut) {
  var later = cut ? D.tx.reduce(function (a, t) { return a + (t.method === D.cardMethod && t.date > cut ? t.amount : 0); }, 0) : 0;
  return { due: Math.max(0, D.summary.card.outstanding - later), later: later };
}
function dueSign() {
  var due = D.settings.dueDate, cut = D.settings.cutoffDate;
  if (!due && !cut) return '<button class="link" data-act="settings">Add your card due date and statement date</button>';
  var days = due ? Math.round((Date.parse(due) - Date.parse(D.today)) / 86400000) : null;
  var when = days === null ? '' : days < 0 ? 'This date has passed. Change it in Settings.' : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : 'In ' + days + ' days';
  return '<div class="due' + (days !== null && days <= 3 ? ' soon' : '') + '"><span>Next due date</span><b>' + (due ? longDate(due) : 'Not set') + '</b><em>' + when + '</em><div><span>Total to pay</span><strong class="due-amt">' + peso(dueAmount(cut).due) + '</strong>' + (dueAmount(cut).later ? '<small>' + peso(dueAmount(cut).later) + ' bought after the statement date goes on the next one.</small>' : '') + '</div><div><span>Statement (cutoff) date</span><strong>' + (cut ? longDate(cut) : 'Not set') + '</strong></div></div>';
}
function vCard() {
  var c = D.summary.card, T = D.types;
  var h = dueSign() + '<div class="cols"><div><section>' + fund() + '<div class="btns" style="margin-top:20px"><button class="btn main wide" data-act="cf" data-v="TRANSFER">Move money to MariBank</button><button class="btn" data-act="cf" data-v="PAYMENT">Pay the card</button><button class="btn" data-act="cf" data-v="REFUND_CARD">Record a refund</button></div><button class="link" data-act="cf" data-v="WITHDRAW">Take money out of MariBank</button></section>';
  h += '<section class="stats"><h2>How the balance adds up</h2>' + [['Opening balance', c.opening], ['Card charges', c.charges], ['Payments', -c.payments], ['Refunds to the card', -c.refunds]].map(function (x) { return '<div class="line"><span class="mute">' + x[0] + '</span>' + P(x[1]) + '</div>'; }).join('') + '<div class="line bdo"><b>Unpaid on the BDO card</b><b class="num">' + peso(c.outstanding) + '</b></div></section></div>';
  var all = D.card.map(function (x) { return { d: x.date, k: x.created, h: cfRow(x) }; }).concat(D.tx.filter(function (t) { return t.method === D.cardMethod; }).map(function (t) { return { d: t.date, k: t.created, h: txRow(t) }; }));
  all.sort(function (a, b) { return b.d.localeCompare(a.d) || b.k.localeCompare(a.k); });
  h += '<div><section><h2>Card activity</h2>';
  if (!all.length) h += '<p class="mute">Card purchases, transfers and payments will show here.</p>';
  var day = '';
  all.forEach(function (x) { if (x.d !== day) { day = x.d; h += '<div class="day"><span>' + (day === D.today ? 'Today' : fmtDate(day, { weekday: 'short' })) + '</span></div>'; } h += x.h; });
  return h + '</section></div></div>';
  function cfRow(x) {
    var link = x.linkId && find('tx', x.linkId), sub = x.type === T.PAYMENT ? (x.fromBank === x.amount ? 'Paid from MariBank' : x.fromBank ? peso(x.fromBank) + ' from MariBank' : 'Not paid from MariBank') : link ? 'For ' + link.desc : x.notes;
    var cls = x.type === T.TRANSFER || x.type === T.WITHDRAW ? 'mari' : x.type === T.REFUND_OTHER ? '' : 'bdo';
    var name = {}; name[T.TRANSFER] = 'Moved to MariBank'; name[T.WITHDRAW] = 'Taken out of MariBank'; name[T.PAYMENT] = 'Card payment'; name[T.REFUND_CARD] = 'Refund to card'; name[T.REFUND_OTHER] = 'Refund in cash or other';
    var sign = x.type === T.TRANSFER ? '+' : '−';
    return '<button class="row" data-act="edit-cf" data-id="' + esc(x.id) + '">' + mark(x.type === T.TRANSFER ? 'into' : x.type === T.WITHDRAW ? 'outof' : x.type === T.PAYMENT ? 'paid' : 'back', cls) + '<span class="what"><b>' + name[x.type] + '</b><small>' + esc(sub) + '</small></span><span class="r"><b class="num ' + cls + '">' + sign + peso(x.amount) + '</b></span></button>';
  }
}

function vOwed() {
  var o = D.summary.owed, items = D.tx.filter(function (t) { return t.share; }), open = items.filter(function (t) { return t.owed !== 0; });
  var h = '<div class="cols"><div><section>' + owedBox() + '<div class="btns" style="margin-top:18px"><button class="btn main" data-act="pay"' + (o.total ? '' : ' disabled') + '>Record payment</button><button class="btn" data-act="share"' + (o.total ? '' : ' disabled') + '>Share the list</button></div><p class="small mute" style="margin-top:14px">To add something here, add an expense and switch on “Someone owes me for this”.</p></section></div>';
  h += '<div><section><div class="chips">' + [['open', 'Outstanding'], ['done', 'Settled'], ['all', 'All']].map(function (x) { return '<label><input type="radio" name="ov" value="' + x[0] + '"' + (ui.owedView === x[0] ? ' checked' : '') + '><span>' + x[1] + '</span></label>'; }).join('') + '</div>';
  var list = ui.owedView === 'open' ? open : ui.owedView === 'done' ? items.filter(function (t) { return t.owed === 0; }) : items;
  if (!list.length) h += '<p class="empty"><b>' + (ui.owedView === 'open' ? 'Nothing outstanding' : 'Nothing here yet') + '</b></p>';
  list.forEach(function (t) {
    var pays = D.reimb.filter(function (r) { return r.linkId === t.id; });
    h += '<div class="owed-item"><button class="row" style="border:0;padding:0;min-height:0" data-act="edit-tx" data-id="' + esc(t.id) + '">' + mark(catIcon(t.cat)) + '<span class="what"><b>' + esc(t.desc) + '</b><small>' + fmtDate(t.date) + ', ' + esc(t.owedBy) + '</small></span><span class="r"><b class="num">' + peso(Math.abs(t.owed)) + '</b><small>' + (t.owed < 0 ? 'to give back' : 'of ' + peso(t.share)) + '</small></span></button>';
    if (t.refundedShare) h += '<div class="line small mute" style="padding:8px 0 0"><span>Refunded</span>' + P(-t.refundedShare) + '</div>';
    pays.forEach(function (r) { h += '<button class="line small mute" style="width:100%;min-height:40px;align-items:center" data-act="edit-rb" data-id="' + esc(r.id) + '"><span>' + (r.amount < 0 ? 'Gave back ' : 'Received ') + fmtDate(r.date) + '</span>' + P(Math.abs(r.amount)) + '</button>'; });
    h += '<div class="line" style="align-items:center;margin-top:6px;min-height:44px"><span class="tag ' + t.status.split(' ')[0] + '">' + t.status + '</span>' + (t.owed ? '<button class="link" data-act="pay" data-id="' + esc(t.id) + '">' + (t.owed > 0 ? 'Record payment' : 'Record giving it back') + '</button>' : '') + '</div></div>';
  });
  return h + '</section></div></div>';
}

/* ---------- sheets ---------- */
function open(title, body, foot, onsubmit) {
  form = null;
  dlg.innerHTML = '<form class="shell" novalidate autocomplete="off"><div class="dhead"><h2 id="dtitle">' + title + '</h2><button type="button" class="icon" data-act="close" aria-label="Close">' + icon('x') + '</button></div><div class="dbody">' + body + '</div><div class="dfoot"><div class="err" role="alert" hidden></div>' + foot + '</div></form>';
  form = $('form', dlg);
  form.addEventListener('submit', function (e) { e.preventDefault(); if (onsubmit) onsubmit(); });
  if (!dlg.open) dlg.showModal();
}
function fail(msg, el) { var e = $('.err', dlg); e.textContent = msg; e.hidden = false; if (el) el.focus(); }
function send(action, payload, done) {
  var b = $$('.dfoot button, .dbody button', dlg), main = $('.dfoot .main', dlg) || $('.dfoot .btn', dlg), text = main && main.textContent;
  $('.err', dlg).hidden = true;
  b.forEach(function (x) { x.disabled = true; }); if (main) main.textContent = 'Saving…';
  call(action, payload).then(function (r) { dlg.close(); take(r); toast(done); }).catch(function (e) {
    b.forEach(function (x) { x.disabled = false; }); if (main) main.textContent = text;
    if (dlg.open) fail(e.message); else toast(e.message);
  });
}
function F(n) { return form.elements[n]; }
function val(n) { var e = F(n); return e ? e.value : ''; }
function amt(n, label, zero) { var v = parse(val(n)); if (isNaN(v) || (!zero && !v)) { fail('Enter ' + label + ' in pesos, like 250 or 99.75.', F(n)); throw 0; } return v; }
function money(name, label, value, big) { return '<label class="field money ' + (big ? 'big' : '') + '"><span>' + label + '</span><input name="' + name + '" inputmode="decimal" enterkeyhint="done" placeholder="0" value="' + plain(value) + '"></label>'; }
function dateF(v, label) { return '<label class="field"><span>' + (label || 'Date') + '</span><input type="date" name="date" value="' + v + '"></label>'; }
function notesF(v) { return '<label class="field"><span>Notes (optional)</span><textarea name="notes" rows="2">' + esc(v) + '</textarea></label>'; }
function chips(name, label, list, sel) { return '<fieldset><legend>' + label + '</legend><div class="chips">' + list.map(function (x) { var v = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] : x; return '<label><input type="radio" name="' + name + '" value="' + esc(v) + '"' + (v === sel ? ' checked' : '') + (v === D.cardMethod ? ' data-card' : '') + '><span>' + esc(t) + '</span></label>'; }).join('') + '</div></fieldset>'; }
function saveBtn(t) { return '<button class="btn main" type="submit">' + t + '</button>'; }
function guard(fn) { return function () { try { fn(); } catch (e) { if (e !== 0) throw e; } }; }

function sheetExpense(t) {
  var isNew = !t, id = t ? t.id : newId('TX'), last = D.tx.slice().sort(function (a, b) { return b.created.localeCompare(a.created); })[0];
  var people = D.settings.people.concat(t && t.owedBy ? [t.owedBy] : []).filter(function (x, i, a) { return a.indexOf(x) === i; });
  var catList = D.settings.categories.concat(t && t.cat ? [t.cat] : []).filter(function (x, i, a) { return a.indexOf(x) === i; });
  var shareTouched = !!(t && t.share && t.share !== t.amount);
  var h = money('amount', 'Amount', t ? t.amount : 0, true) +
    '<label class="field"><span>Description</span><input name="desc" maxlength="120" enterkeyhint="done" placeholder="What was it for?" value="' + esc(t ? t.desc : '') + '"></label>' +
    chips('cat', 'Category', catList, t ? t.cat : '') +
    chips('method', 'Paid with', D.methods.map(function (m) { return [m, methodName(m)]; }), t ? t.method : last ? last.method : 'Cash') +
    dateF(t ? t.date : today()) +
    '<label class="switch"><span>Someone owes me for this</span><input type="checkbox" role="switch" name="owes"' + (t && t.share ? ' checked' : '') + '></label>' +
    '<div id="owes" ' + (t && t.share ? '' : 'hidden') + '>' + chips('owedBy', 'Who owes me', people, t && t.owedBy || (people.length === 1 ? people[0] : '')) + money('share', 'How much they owe', t ? t.share : 0) + '<p class="hint" id="mine"></p></div>' +
    notesF(t ? t.notes : '');
  if (t) h += '<div class="btns" style="margin-bottom:12px"><button type="button" class="btn" data-act="refund-tx" data-id="' + esc(id) + '">Record a refund</button><button type="button" class="btn danger" data-act="del-tx" data-id="' + esc(id) + '">Delete</button></div>';
  open(isNew ? 'New expense' : 'Edit expense', h, saveBtn(isNew ? 'Add expense' : 'Save changes'), guard(function () {
    var p = { id: id, rev: t ? t.rev : '', amount: amt('amount', 'the amount'), desc: val('desc').trim(), cat: val('cat'), method: val('method'), date: val('date'), notes: val('notes'), share: 0, owedBy: '' };
    if (!p.desc) return fail('Add a short description.', F('desc'));
    if (!p.cat) return fail('Pick a category.');
    if (!p.date) return fail('Pick a date.', F('date'));
    if (F('owes').checked) {
      p.owedBy = val('owedBy'); if (!p.owedBy) return fail('Pick who owes you.');
      p.share = amt('share', 'how much they owe'); if (p.share > p.amount) return fail('They cannot owe more than the expense itself.', F('share'));
    }
    send('saveExpense', p, isNew ? 'Expense added' : 'Changes saved');
  }));
  var sync = function () {
    $('#owes', dlg).hidden = !F('owes').checked;
    var a = parse(val('amount')) || 0;
    if (!shareTouched) F('share').value = plain(a);
    var s = parse(val('share')) || 0;
    $('#mine', dlg).textContent = a ? 'My share is ' + peso(Math.max(0, a - s)) + '. Only this counts in my spending.' : '';
  };
  F('amount').addEventListener('input', sync); F('owes').addEventListener('change', sync);
  F('share').addEventListener('input', function () { shareTouched = true; sync(); });
  sync();
  if (isNew) F('amount').focus();
}

function sheetCard(kind, x, linkId) {
  var T = D.types, isNew = !x, id = x ? x.id : newId('CF'), c = D.summary.card;
  if (x) kind = Object.keys(T).find(function (k) { return T[k] === x.type; });
  var refund = kind.indexOf('REFUND') === 0, bankTouched = !!x, shareTouched = !!x;
  var bank = c.reserved + (x ? x.fromBank : 0);
  var title = { TRANSFER: 'Move money to MariBank', WITHDRAW: 'Take money out of MariBank', PAYMENT: 'Pay the card', REFUND_CARD: 'Record a refund', REFUND_OTHER: 'Record a refund' }[kind], h = '';
  if (refund) {
    var link = x ? x.linkId : linkId || '';
    var list = D.tx.filter(function (t) { return t.refunded < t.amount || t.id === link; }).slice(0, 150);
    if (link && !list.some(function (t) { return t.id === link; }) && find('tx', link)) list.unshift(find('tx', link));
    h += '<label class="field"><span>Which expense was refunded?</span><select name="linkId">' + opts(list.map(function (t) { return [t.id, fmtDate(t.date) + ', ' + t.desc + ', ' + peso(t.amount)]; }), link, 'Not in this app') + '</select></label><p class="hint" id="linkhint"></p>';
  }
  h += money('amount', kind === 'PAYMENT' ? 'Payment amount' : 'Amount', x ? x.amount : 0, true);
  if (kind === 'TRANSFER' && isNew && c.needed) h += '<button type="button" class="link" data-fill="' + c.needed + '" style="margin-top:-12px">Use the full ' + peso(c.needed) + ' still to set aside</button>';
  if (kind === 'PAYMENT' && isNew && c.outstanding > 0) h += '<button type="button" class="link" data-fill="' + c.outstanding + '" style="margin-top:-12px">Use the full ' + peso(c.outstanding) + ' unpaid balance</button>';
  if (kind === 'PAYMENT') h += money('fromBank', 'How much of it came from MariBank', x ? x.fromBank : 0) + '<p class="hint" id="bankhint"></p>';
  if (refund) h += chips('to', 'Refunded to', [[T.REFUND_CARD, 'BDO card'], [T.REFUND_OTHER, 'Cash or other']], x ? x.type : T.REFUND_CARD) + '<div id="sharebox" hidden>' + money('share', "Parents' part of the refund", x ? x.share : 0) + '<p class="hint">This much comes off what they owe you.</p></div>';
  h += dateF(x ? x.date : today()) + notesF(x ? x.notes : '');
  if (kind === 'TRANSFER') h += '<p class="hint" style="margin-top:-4px">Moving money is not an expense, so your spending stays the same.</p>';
  if (x) h += '<button type="button" class="btn danger" style="margin-bottom:12px" data-act="del-cf" data-id="' + esc(id) + '">Delete</button>';
  open(isNew ? title : 'Edit: ' + title.toLowerCase().replace('maribank', 'MariBank'), h, saveBtn(isNew ? { TRANSFER: 'Record transfer', WITHDRAW: 'Record withdrawal', PAYMENT: 'Record payment' }[kind] || 'Record refund' : 'Save changes'), guard(function () {
    var p = { id: id, rev: x ? x.rev : '', type: refund ? val('to') : T[kind], amount: amt('amount', 'the amount'), date: val('date'), notes: val('notes') };
    if (!p.date) return fail('Pick a date.', F('date'));
    if (kind === 'PAYMENT') { p.fromBank = amt('fromBank', 'the MariBank part (or 0)', true); if (p.fromBank > p.amount) return fail('The MariBank part cannot be more than the payment.', F('fromBank')); }
    if (refund) { p.linkId = val('linkId'); p.share = p.linkId && !$('#sharebox', dlg).hidden ? amt('share', "the parents' part (or 0)", true) : 0; if (!p.linkId && p.type === T.REFUND_OTHER) return fail('Pick which expense was refunded.', F('linkId')); }
    send('saveCard', p, isNew ? { TRANSFER: 'Transfer recorded', WITHDRAW: 'Withdrawal recorded', PAYMENT: 'Card payment recorded' }[kind] || 'Refund recorded' : 'Changes saved');
  }));
  var sync = function () {
    var a = parse(val('amount')) || 0;
    if (kind === 'PAYMENT') {
      if (!bankTouched) F('fromBank').value = plain(Math.max(0, Math.min(a, bank)));
      var f = parse(val('fromBank')) || 0;
      $('#bankhint', dlg).textContent = 'MariBank has ' + peso(bank) + ' reserved.' + (a > f ? ' The other ' + peso(a - f) + ' came from somewhere else.' : '');
    }
    if (refund) {
      var t = find('tx', val('linkId'));
      $('#linkhint', dlg).textContent = t ? 'The original expense stays as it is. The refund lowers your spending on the refund date.' : 'This only lowers the card balance, not your spending.';
      $('#sharebox', dlg).hidden = !(t && t.share);
      if (t && t.share && !shareTouched) {
        var theirs = t.share - t.refundedShare, mine = t.amount - t.share - (t.refunded - t.refundedShare);
        F('share').value = plain(Math.max(0, a - mine, Math.min(theirs, Math.round(a * t.share / t.amount))));
      }
    }
  };
  F('amount').addEventListener('input', sync);
  if (F('fromBank')) F('fromBank').addEventListener('input', function () { bankTouched = true; sync(); });
  if (refund) {
    F('linkId').addEventListener('change', function () { shareTouched = false; setTo(); sync(); });
    F('share').addEventListener('input', function () { shareTouched = true; });
  }
  function setTo() { var t = find('tx', val('linkId')); if (t) $$('[name=to]', dlg).forEach(function (r) { r.checked = r.value === (t.method === D.cardMethod ? T.REFUND_CARD : T.REFUND_OTHER); }); }
  $$('[data-fill]', dlg).forEach(function (b) { b.addEventListener('click', function () { F('amount').value = plain(+b.dataset.fill); sync(); }); });
  if (refund && isNew) setTo();
  sync();
  if (isNew && !refund) F('amount').focus();
}

function sheetPay(txId) {
  var one = txId && find('tx', txId), back = one && one.owed < 0, people = Object.keys(D.summary.owed.byPerson), group = newId('PG'), ids = {}, plan = [];
  var h = '';
  if (one) h += '<div class="note"><b>' + esc(one.desc) + '</b><br>' + esc(one.owedBy) + (back ? ' should get back ' : ' still owes ') + peso(Math.abs(one.owed)) + '</div>';
  else h += chips('who', 'Who paid me back', people, people[0]);
  h += money('amount', back ? 'Amount given back' : 'Amount received', one ? Math.abs(one.owed) : D.summary.owed.byPerson[people[0]], true) + (one ? '' : '<div class="alloc" id="alloc"></div>') + dateF(today(), back ? 'Date given back' : 'Date received') + notesF('');
  open(back ? 'Give money back' : 'Record payment', h, saveBtn(back ? 'Record it' : 'Record payment'), guard(function () {
    var a = amt('amount', 'the amount');
    if (!val('date')) return fail('Pick a date.', F('date'));
    sync();
    var got = plan.reduce(function (s, x) { return s + Math.abs(x.amount); }, 0);
    if (got < a) return fail('That is ' + peso(a - got) + ' more than what is owed.', F('amount'));
    send('saveReimb', { date: val('date'), notes: val('notes'), group: plan.length > 1 ? group : '', items: plan }, back ? 'Recorded' : 'Payment recorded');
  }));
  var sync = function () {
    var left = parse(val('amount')) || 0;
    var list = one ? [one] : D.tx.filter(function (t) { return t.owed > 0 && t.owedBy === val('who'); }).sort(function (a, b) { return a.date.localeCompare(b.date) || a.created.localeCompare(b.created); });
    plan = []; var h = '';
    list.forEach(function (t) {
      var n = Math.min(left, Math.abs(t.owed)); if (!n) return;
      left -= n; ids[t.id] = ids[t.id] || newId('RB');
      plan.push({ id: ids[t.id], linkId: t.id, amount: back ? -n : n });
      h += '<div class="line"><span>' + esc(t.desc) + ' <span class="small mute">' + (n === t.owed ? 'in full' : 'of ' + peso(t.owed)) + '</span></span>' + P(n) + '</div>';
    });
    if ($('#alloc', dlg)) $('#alloc', dlg).innerHTML = h ? '<p class="small mute" style="padding-top:8px">Covers the oldest expenses first:</p>' + h : '';
  };
  F('amount').addEventListener('input', sync);
  $$('[name=who]', dlg).forEach(function (r) { r.addEventListener('change', function () { F('amount').value = plain(D.summary.owed.byPerson[r.value]); sync(); }); });
  sync();
}
function sheetReimb(r) {
  var t = find('tx', r.linkId), back = r.amount < 0;
  open(back ? 'Edit money given back' : 'Edit payment received', '<div class="note"><b>' + esc(t ? t.desc : 'Expense not found') + '</b><br>From ' + esc(r.from) + '</div>' + money('amount', 'Amount', Math.abs(r.amount), true) + dateF(r.date) + notesF(r.notes) + '<button type="button" class="btn danger" style="margin-bottom:12px" data-act="del-rb" data-id="' + esc(r.id) + '">Delete</button>', saveBtn('Save changes'), guard(function () {
    var a = amt('amount', 'the amount');
    if (!val('date')) return fail('Pick a date.', F('date'));
    send('saveReimb', { date: val('date'), notes: val('notes'), items: [{ id: r.id, rev: r.rev, linkId: r.linkId, amount: back ? -a : a }] }, 'Changes saved');
  }));
}

function shareText(who) {
  var list = D.tx.filter(function (t) { return t.owed > 0 && (!who || t.owedBy === who); }).sort(function (a, b) { return a.date.localeCompare(b.date); });
  var full = { month: 'short', day: 'numeric', year: 'numeric' }, total = 0;
  var out = ['Reimbursements' + (who ? ' for ' + who : ''), 'As of ' + fmtDate(D.today, full), ''];
  list.forEach(function (t, i) {
    total += t.owed;
    out.push((i + 1) + '. ' + t.desc + (who ? '' : ' (' + t.owedBy + ')'));
    out.push('   ' + fmtDate(t.date, full) + ': ' + peso(t.share) + (t.share !== t.amount ? ' of ' + peso(t.amount) : ''));
    if (t.refundedShare) out.push('   Less refund: ' + peso(t.refundedShare));
    D.reimb.filter(function (r) { return r.linkId === t.id; }).reverse().forEach(function (r) { out.push('   ' + (r.amount < 0 ? 'Returned ' : 'Paid ') + fmtDate(r.date, full) + ': ' + peso(Math.abs(r.amount))); });
    if (t.owed !== t.share) out.push('   Remaining: ' + peso(t.owed));
  });
  out.push('', 'Total to reimburse: ' + peso(total));
  return out.join('\n');
}
function sheetShare() {
  var people = Object.keys(D.summary.owed.byPerson), who = people.length === 1 ? people[0] : '';
  open('Share the list', (people.length > 1 ? chips('for', 'For', [['', 'Everyone']].concat(people), who) : '') + '<label class="field"><span>Message</span><textarea name="text" rows="14" readonly style="font-size:16px">' + esc(shareText(who)) + '</textarea></label>', '<div class="btns">' + (navigator.share ? '<button type="button" class="btn main" id="s-share">Share</button>' : '') + '<button type="button" class="btn ' + (navigator.share ? '' : 'main wide') + '" id="s-copy">Copy</button></div>');
  $$('[name=for]', dlg).forEach(function (r) { r.addEventListener('change', function () { F('text').value = shareText(r.value); }); });
  var copy = function () {
    var ta = F('text'), done = function () { dlg.close(); toast('List copied. Paste it into a message.'); };
    var old = function () { ta.focus(); ta.setSelectionRange(0, ta.value.length); if (document.execCommand('copy')) done(); else fail('Press and hold the message to copy it.'); };
    if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(done, old); else old();
  };
  $('#s-copy', dlg).addEventListener('click', copy);
  if ($('#s-share', dlg)) $('#s-share', dlg).addEventListener('click', function () {
    navigator.share({ text: val('text') }).then(function () { dlg.close(); }, function (e) { if (e.name !== 'AbortError') copy(); });
  });
}

function sheetSettings() {
  var s = D.settings;
  open('Settings', money('budget', 'Monthly budget (optional)', s.budget) +
    chips('weekStart', 'Week starts on', ['Monday', 'Sunday'], s.weekStart) +
    '<label class="field"><span>Categories, separated by commas</span><textarea name="categories">' + esc(s.categories.join(', ')) + '</textarea></label>' +
    '<label class="field"><span>People who owe me, separated by commas</span><input name="people" value="' + esc(s.people.join(', ')) + '"></label>' +
    '<h2 style="padding-top:6px">BDO card dates</h2><label class="field"><span>Next due date</span><input type="date" name="dueDate" value="' + esc(s.dueDate) + '"></label><label class="field"><span>Statement (cutoff) date</span><input type="date" name="cutoffDate" value="' + esc(s.cutoffDate) + '"></label>' +
    '<h2 style="padding-top:6px">Balances when I started</h2>' + money('openCard', 'Already unpaid on the BDO card', s.openCard) + money('openBank', 'Already set aside in MariBank', s.openBank) +
    '<h2 style="padding-top:6px">Spreadsheet</h2><p class="mute small">Last synced at ' + esc(D.syncedAt) + '</p><a class="link" target="_blank" rel="noopener" href="' + esc(D.sheetUrl) + '">Open in Google Sheets</a><br><button type="button" class="link" id="s-check">Check my totals against the spreadsheet</button><div id="checked"></div><button type="button" class="link" data-act="signout">Sign out</button><br><button type="button" class="link" data-act="reset">Connect a different spreadsheet</button>',
    saveBtn('Save settings'), guard(function () {
      send('saveSettings', { budget: amt('budget', 'the budget', true), openCard: amt('openCard', 'the card balance', true), openBank: amt('openBank', 'the MariBank amount', true), weekStart: val('weekStart'), categories: val('categories'), people: val('people'), dueDate: val('dueDate'), cutoffDate: val('cutoffDate') }, 'Settings saved');
    }));
  $('#s-check', dlg).addEventListener('click', function () {
    var box = $('#checked', dlg); box.innerHTML = '<p class="small mute">Checking…</p>';
    call('check').then(function (r) {
      var bad = r.check.filter(function (x) { return !x.same; });
      box.innerHTML = bad.length ? '<div class="note warn"><b>These differ from the Summary tab</b>' + bad.map(function (x) { return '<div class="line"><span>' + esc(x.name) + '</span><span class="num">' + peso(x.app) + ' here, ' + (x.sheet === null ? 'an error' : peso(x.sheet)) + ' there</span></div>'; }).join('') + '</div>' : '<div class="note">All ' + r.check.length + ' totals match the spreadsheet’s own formulas.</div>';
    }).catch(function (e) { box.innerHTML = '<div class="note warn">' + esc(e.message) + '</div>'; });
  });
}
function confirmSheet(title, text, label, action, payload, done) {
  open(title, '<p style="padding-bottom:10px">' + text + '</p>', '<div class="btns"><button type="button" class="btn" data-act="close">Keep</button><button class="btn danger" type="submit" style="background:var(--gap-soft)">' + label + '</button></div>', function () { send(action, payload, done); });
}

/* ---------- actions ---------- */
var ACT = {
  add: function () { sheetExpense(); }, refresh: function () { if (!Connect.signedIn()) Connect.signIn(); else refresh(); }, signin: function () { Connect.signIn(); }, signout: function () { Connect.signOut(); }, reset: function () { Connect.reset(); }, settings: function () { sheetSettings(); }, close: function () { dlg.close(); },
  period: function (d) { ui.period = d.v; ui.month = null; render(); }, month: function (d) { ui.month = d.v; render(); }, 'goto': function (d) { go(d.v); },
  unfilter: function () { ui.q = ui.cat = ui.method = ui.when = ''; render(); },
  'edit-tx': function (d) { sheetExpense(find('tx', d.id)); }, 'edit-cf': function (d) { sheetCard('', find('card', d.id)); }, 'edit-rb': function (d) { sheetReimb(find('reimb', d.id)); },
  cf: function (d) { sheetCard(d.v); }, 'refund-tx': function (d) { sheetCard('REFUND_CARD', null, d.id); }, pay: function (d) { sheetPay(d.id); }, share: function () { sheetShare(); },
  'del-tx': function (d) {
    var t = find('tx', d.id), n = t.links.card.length, m = t.links.reimb.length, extra = [];
    if (n) extra.push(n + (n === 1 ? ' refund' : ' refunds')); if (m) extra.push(m + (m === 1 ? ' reimbursement' : ' reimbursements'));
    confirmSheet('Delete this expense?', '<b>' + esc(t.desc) + ', ' + peso(t.amount) + '</b><br>It will be removed from your spreadsheet too.' + (extra.length ? '<br><br>This also deletes ' + extra.join(' and ') + ' linked to it.' : ''), 'Delete', 'deleteExpense', { id: t.id, rev: t.rev, cascade: extra.length > 0 }, 'Expense deleted');
  },
  'del-cf': function (d) { var x = find('card', d.id); confirmSheet('Delete this entry?', '<b>' + esc(x.type) + ', ' + peso(x.amount) + '</b><br>Your balances will be worked out again without it.', 'Delete', 'deleteCard', { id: x.id, rev: x.rev }, 'Entry deleted'); },
  'del-rb': function (d) { var x = find('reimb', d.id); confirmSheet('Delete this payment?', '<b>' + peso(Math.abs(x.amount)) + ' on ' + fmtDate(x.date) + '</b><br>The expense will show as still owed.', 'Delete', 'deleteReimb', { id: x.id, rev: x.rev }, 'Payment deleted'); },
  sample: function (d, el) { el.disabled = true; el.textContent = 'Loading…'; call('loadSample').then(take).catch(function (e) { toast(e.message); render(); }); },
  clear: function () { confirmSheet('Clear the sample records?', 'Every entry in the spreadsheet will be erased, including any you added while the sample was loaded. The app will then be empty and ready for your own records.', 'Clear', 'clearSample', {}, 'Ready for your own records'); }
};
function go(tab) { ui.tab = tab; render(); scrollTo(0, 0); }
document.addEventListener('click', function (e) {
  var n = e.target.closest('[data-tab]'); if (n) return D && go(n.dataset.tab);
  var b = e.target.closest('[data-act]'); if (b && !b.disabled && ACT[b.dataset.act]) ACT[b.dataset.act](b.dataset, b);
});
document.addEventListener('change', function (e) {
  if (e.target.type === 'radio' && document.activeElement && document.activeElement !== e.target) document.activeElement.blur(); /* puts the iPhone keyboard away */
  if (e.target.name === 'ov') { ui.owedView = e.target.value; render(); }
  if (e.target.id === 'f-mine') { ui.mineWhen = e.target.value; render(); }
  var k = { 'f-when': 'when', 'f-cat': 'cat', 'f-method': 'method' }[e.target.id]; if (k) { ui[k] = e.target.value; fillList(); }
});
document.addEventListener('input', function (e) { if (e.target.id === 'q') { ui.q = e.target.value; fillList(); } });
document.addEventListener('keydown', function (e) {
  if (e.target.name && e.key === 'Enter' && e.target.tagName === 'INPUT' && innerWidth < 900) { e.preventDefault(); e.target.blur(); }
  if (e.key === 'n' && D && !dlg.open && !e.metaKey && !e.ctrlKey && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); sheetExpense(); }
});
document.addEventListener('visibilitychange', function () { if (!document.hidden && D && !dlg.open && Date.now() - ui.loadedAt > 60000) refresh(true); });
var wide = innerWidth >= 900;
addEventListener('resize', function () { if (wide !== innerWidth >= 900) { wide = !wide; if (!dlg.open) render(); } });
function welcome(problem) {
  var note = problem ? '<div class="note warn">' + esc(problem) + '</div>' : '';
  if (!Connect.ready()) {
    $('#main').innerHTML = '<div class="empty"><b>Connect Pitaka to your spreadsheet</b>You do this once on each device.' + note +
      '<form id="setup">' + ((window.PITAKA_CONFIG || {}).clientId ? '' : '<label class="field"><span>Google client ID</span><input name="client" autocomplete="off" autocapitalize="off" spellcheck="false" required></label>') +
      '<label class="field"><span>Link to your Pitaka spreadsheet</span><input name="sheet" autocomplete="off" autocapitalize="off" spellcheck="false" required></label><button class="btn main" type="submit">Continue</button></form></div>';
    $('#setup').addEventListener('submit', function (e) { e.preventDefault(); welcome(Connect.save(this.client ? this.client.value : (window.PITAKA_CONFIG || {}).clientId, this.sheet.value)); });
    return;
  }
  $('#main').innerHTML = '<div class="empty"><b>Your records are private</b>Sign in with the Google account that owns your spreadsheet.' + note + '<br><br><button class="btn main" data-act="signin">Sign in with Google</button></div>';
}
function start() {
  var problem = Connect.finishSignIn();
  if (Connect.ready() && !Connect.signedIn() && !problem && Connect.renew()) return;
  if (!Connect.ready() || !Connect.signedIn()) return welcome(problem);
  var pending = Connect.takePending();
  if (!pending) return refresh(true);
  Connect.call(pending[0], pending[1]).then(function (r) { take(r); toast('Saved'); }).catch(function (e) { refresh(true); toast(e.message); });
}
if (window.top === window.self) start();

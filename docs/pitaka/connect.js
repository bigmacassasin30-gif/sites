/* Sign-in with Google and the connection to your spreadsheet. */
'use strict';
var Connect = (function () {
  var API = 'https://sheets.googleapis.com/v4/spreadsheets/';
  var SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
  var NEEDED = ['Transactions', 'Card Funds', 'Reimbursements', 'Settings', 'Summary'];
  var queue = Promise.resolve();

  function get(store, k) { try { return window[store].getItem(k) || ''; } catch (e) { return ''; } }
  function set(store, k, v) { try { if (v) window[store].setItem(k, v); else window[store].removeItem(k); } catch (e) {} }

  function clientId() { return (window.PITAKA_CONFIG || {}).clientId || get('localStorage', 'pitaka.client'); }
  function sheetId() { return (window.PITAKA_CONFIG || {}).sheetId || get('localStorage', 'pitaka.sheet'); }
  function token() {
    return Number(get('sessionStorage', 'pitaka.expires')) > Date.now() + 60000 ? get('sessionStorage', 'pitaka.token') : '';
  }
  function forget() { set('sessionStorage', 'pitaka.token'); set('sessionStorage', 'pitaka.expires'); }

  /* "quiet" asks Google to sign in again without showing anything. If it cannot, the button is shown. */
  function signIn(quiet) {
    var state = crypto.randomUUID(), hint = get('localStorage', 'pitaka.hint');
    set('sessionStorage', 'pitaka.state', state);
    set('sessionStorage', 'pitaka.quiet', quiet ? '1' : '');
    var q = { client_id: clientId(), redirect_uri: location.origin + location.pathname, response_type: 'token', scope: SCOPE + ' email', state: state };
    if (hint) q.login_hint = hint;
    if (quiet) q.prompt = 'none';
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams(q));
  }

  /* Quiet sign-in is tried once per visit after a successful sign-in, so it can never loop. */
  function renew() {
    if (token() || !get('localStorage', 'pitaka.hint') || get('sessionStorage', 'pitaka.tried')) return false;
    set('sessionStorage', 'pitaka.tried', '1');
    signIn(true);
    return true;
  }

  /* Remembers which account to renew, so Google does not have to ask when several are signed in. */
  function learnAccount(access) {
    return fetch('https://www.googleapis.com/oauth2/v3/userinfo', { cache: 'no-store', headers: { Authorization: 'Bearer ' + access } })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (me) { if (me.email) set('localStorage', 'pitaka.hint', me.email); })
      .catch(function () {});
  }

  /* Google sends the user back with the access token after the # in the address. */
  function finishSignIn() {
    if (!/(^#|&)(access_token|error)=/.test(location.hash)) return '';
    var p = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, '', location.pathname);
    var expected = get('sessionStorage', 'pitaka.state'), quiet = get('sessionStorage', 'pitaka.quiet');
    set('sessionStorage', 'pitaka.state');
    set('sessionStorage', 'pitaka.quiet');
    if (!expected || p.get('state') !== expected) return 'Sign-in could not be verified. Please try again.';
    if (p.get('error')) return quiet ? '' : 'Google did not sign you in (' + p.get('error') + ').';
    if ((p.get('scope') || '').split(' ').indexOf(SCOPE) < 0) return 'The spreadsheet permission was not ticked. Sign in again and allow it.';
    set('sessionStorage', 'pitaka.token', p.get('access_token'));
    set('sessionStorage', 'pitaka.expires', String(Date.now() + Number(p.get('expires_in') || 3600) * 1000));
    set('sessionStorage', 'pitaka.tried');
    learnAccount(p.get('access_token'));
    return '';
  }

  function request(url, options) {
    return fetch(url, Object.assign({ cache: 'no-store' }, options, {
      headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }
    })).catch(function () {
      throw new Error('Could not reach Google Sheets. Check your connection, then try again.');
    }).then(function (res) {
      if (res.ok) return res.json();
      return res.json().catch(function () { return {}; }).then(function (body) {
        var why = (body.error && body.error.message) || ('error ' + res.status);
        if (res.status === 401) { forget(); throw Object.assign(new Error('Your sign-in has ended.'), { signIn: true }); }
        if (res.status === 403 && /has not been used|is disabled/i.test(why)) throw new Error('The Google Sheets API is not turned on for your Google Cloud project yet.');
        if (res.status === 403 || res.status === 404) throw new Error('This Google account cannot open the spreadsheet. Sign out and pick the account that owns it.');
        throw new Error('Google Sheets said: ' + why);
      });
    });
  }

  /* Read the spreadsheet fresh, work out the change, then save it in one request. */
  function run(action, payload) {
    var id = sheetId();
    return request(API + id + '?includeGridData=true&fields=' + encodeURIComponent(Sheets.FIELDS)).then(function (json) {
      var g = Sheets.makeGoogle(json, id);
      var missing = NEEDED.filter(function (n) { return g.titles.indexOf(n) < 0; });
      if (missing.length) throw new Error('This spreadsheet is not a Pitaka spreadsheet. It has no tab named ' + missing.join(', ') + '.');
      var result = makeEngine(g.SpreadsheetApp, g.Utilities, g.Session, g.LockService).api(action, payload || {});
      if (!result.ok) throw new Error(result.error);
      if (!g.requests.length) return result;
      return request(API + id + ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: g.requests }) }).then(function () { return result; });
    });
  }

  function call(action, payload) {
    var job = queue.then(function () {
      var saving = action !== 'load' && action !== 'check';
      var expired = function () {
        /* Keep what was typed, sign in again, then save it. IDs make a repeat harmless. */
        if (saving) { set('sessionStorage', 'pitaka.pending', JSON.stringify([action, payload || {}])); signIn(!!get('localStorage', 'pitaka.hint')); return new Promise(function () {}); }
        if (renew()) return new Promise(function () {});
        throw new Error('Your sign-in has ended. Tap refresh to sign in again.');
      };
      if (!token()) return expired();
      return run(action, payload).catch(function (e) { if (e.signIn) return expired(); throw e; });
    });
    queue = job.catch(function () {});
    return job;
  }

  function takePending() {
    var raw = get('sessionStorage', 'pitaka.pending');
    set('sessionStorage', 'pitaka.pending');
    try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }

  return {
    call: call, signIn: function () { signIn(false); }, renew: renew, finishSignIn: finishSignIn, takePending: takePending,
    ready: function () { return !!(clientId() && sheetId()); }, signedIn: function () { return !!token(); },
    signOut: function () { forget(); set('localStorage', 'pitaka.hint'); location.reload(); },
    reset: function () { forget(); set('localStorage', 'pitaka.hint'); set('localStorage', 'pitaka.client'); set('localStorage', 'pitaka.sheet'); location.reload(); },
    save: function (client, sheet) {
      var c = String(client).trim(), m = String(sheet).trim().match(/\/d\/([\w-]{20,})/) || String(sheet).trim().match(/^([\w-]{20,})$/);
      if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(c)) return 'That is not a Google client ID. It ends in .apps.googleusercontent.com.';
      if (!m) return 'Paste the full link of your Pitaka spreadsheet.';
      set('localStorage', 'pitaka.client', c); set('localStorage', 'pitaka.sheet', m[1]);
      return '';
    }
  };
})();

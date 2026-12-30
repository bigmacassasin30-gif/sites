/* A small stand-in for the parts of Google's SpreadsheetApp that the calculation code uses.
   It works on a copy of the spreadsheet fetched through the Sheets API and records every
   change, so the changes can be sent back in one all-or-nothing request. */
'use strict';
var Sheets = (function () {
  var DAY = 86400000, MNL = 8 * 3600000, EPOCH = 25569;
  var FIELDS = 'properties(title),sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)),' +
    'data(rowData(values(effectiveValue,formattedValue,effectiveFormat(numberFormat(type))))))';

  function cellFrom(c) {
    var e = c.effectiveValue || {}, f = c.formattedValue === undefined ? '' : c.formattedValue;
    var type = c.effectiveFormat && c.effectiveFormat.numberFormat && c.effectiveFormat.numberFormat.type;
    var v = e.stringValue !== undefined ? e.stringValue : e.numberValue !== undefined ? e.numberValue
      : e.boolValue !== undefined ? e.boolValue : e.errorValue ? f : '';
    if (typeof v === 'number' && (type === 'DATE' || type === 'DATE_TIME')) v = new Date((v - EPOCH) * DAY - MNL);
    return { v: v, f: f };
  }
  function isDate(v) { return Object.prototype.toString.call(v) === '[object Date]'; }
  function toEntered(v) {
    if (v === '' || v === null || v === undefined) return {};
    if (isDate(v)) return { userEnteredValue: { numberValue: Math.floor((v.getTime() + MNL) / DAY) + EPOCH } };
    if (typeof v === 'number') return { userEnteredValue: { numberValue: v } };
    /* Text is always sent as text, so it can never run as a formula or turn into a date. */
    return { userEnteredValue: { stringValue: String(v).replace(/^'/, '') } };
  }
  function local(v) {
    if (typeof v === 'string') v = v.replace(/^'/, '');
    var shown = v === '' ? '' : isDate(v) ? new Date(v.getTime() + MNL).toISOString().slice(0, 10) : String(v);
    return { v: v, f: shown };
  }

  function makeSheet(data, requests) {
    var id = data.properties.sheetId, name = data.properties.title;
    var max = data.properties.gridProperties.rowCount;
    var rows = (((data.data || [])[0] || {}).rowData || []).map(function (r) { return (r.values || []).map(cellFrom); });
    function cell(r, c) { return (rows[r] && rows[r][c]) || { v: '', f: '' }; }
    function range(row, col, n, m) {
      n = n || 1; m = m || 1;
      function grid(pick) {
        var out = [];
        for (var i = 0; i < n; i++) { var line = []; for (var j = 0; j < m; j++) line.push(pick(cell(row - 1 + i, col - 1 + j))); out.push(line); }
        return out;
      }
      var box = { sheetId: id, startRowIndex: row - 1, endRowIndex: row - 1 + n, startColumnIndex: col - 1, endColumnIndex: col - 1 + m };
      function put(values) {
        if (row - 1 + n > max) throw new Error('The sheet "' + name + '" has no more rows.');
        values.forEach(function (line, i) {
          var target = rows[row - 1 + i] = rows[row - 1 + i] || [];
          line.forEach(function (v, j) { target[col - 1 + j] = local(v); });
        });
      }
      var api = {
        getValues: function () { return grid(function (c) { return c.v; }); },
        getDisplayValues: function () { return grid(function (c) { return c.f; }); },
        setValues: function (values) {
          put(values);
          requests.push({ updateCells: { range: box, fields: 'userEnteredValue', rows: values.map(function (l) { return { values: l.map(toEntered) }; }) } });
          return api;
        },
        setValue: function (v) { return api.setValues([[v]]); },
        clearContent: function () {
          put(grid(function () { return ''; }));
          requests.push({ updateCells: { range: box, fields: 'userEnteredValue' } });
          return api;
        }
      };
      return api;
    }
    return {
      getName: function () { return name; },
      getMaxRows: function () { return max; },
      getLastRow: function () {
        for (var i = rows.length - 1; i >= 0; i--) if (rows[i] && rows[i].some(function (c) { return c && c.v !== ''; })) return i + 1;
        return 0;
      },
      getRange: range,
      insertRowsAfter: function (after, n) {
        requests.push({ insertDimension: { range: { sheetId: id, dimension: 'ROWS', startIndex: after, endIndex: after + n }, inheritFromBefore: true } });
        if (after < rows.length) rows.splice.apply(rows, [after, 0].concat(Array.from({ length: n }, function () { return []; })));
        max += n;
      },
      deleteRow: function (r) {
        requests.push({ deleteDimension: { range: { sheetId: id, dimension: 'ROWS', startIndex: r - 1, endIndex: r } } });
        rows.splice(r - 1, 1); max--;
      }
    };
  }

  function makeGoogle(json, spreadsheetId) {
    var requests = [], sheets = {};
    (json.sheets || []).forEach(function (s) { sheets[s.properties.title] = makeSheet(s, requests); });
    var book = {
      getSheetByName: function (n) { return sheets[n] || null; },
      getSheets: function () { return Object.keys(sheets).map(function (k) { return sheets[k]; }); },
      getSpreadsheetTimeZone: function () { return 'Asia/Manila'; },
      getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + spreadsheetId + '/edit'; }
    };
    var iso = function (d) { return new Date(d.getTime() + MNL).toISOString(); };
    var me = { getEmail: function () { return 'owner'; } };
    return {
      requests: requests,
      titles: Object.keys(sheets),
      SpreadsheetApp: { getActiveSpreadsheet: function () { return book; }, flush: function () {} },
      Utilities: {
        formatDate: function (d, tz, f) {
          var s = iso(d), h = +s.slice(11, 13);
          if (f === 'yyyy-MM-dd') return s.slice(0, 10);
          if (f === 'h:mm a') return ((h % 12) || 12) + s.slice(13, 16) + (h < 12 ? ' AM' : ' PM');
          return s.slice(0, 19).replace('T', ' ');
        },
        parseDate: function (s) { return new Date(s + 'T00:00:00+08:00'); },
        getUuid: function () { return crypto.randomUUID(); }
      },
      /* Who may open the data is decided by Google's sharing rules on the spreadsheet itself. */
      Session: { getActiveUser: function () { return me; }, getEffectiveUser: function () { return me; } },
      LockService: { getScriptLock: function () { return { tryLock: function () { return true; }, releaseLock: function () {} }; } }
    };
  }
  return { FIELDS: FIELDS, makeGoogle: makeGoogle };
})();

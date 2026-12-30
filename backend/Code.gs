/**
 * Customer Pins: the program inside the team's Google Sheet.
 * This file is public. Type the real password only in Google Apps Script, never here.
 */
var PASSWORD = 'PUT-YOUR-TEAM-PASSWORD-HERE';
var SHEET_ID = ''; // Only needed when this script was not opened from inside the sheet.

var CUSTOMERS = ['name', 'lat', 'lng', 'visited', 'pinned_by', 'pinned_at', 'id', 'phone', 'status', 'note', 'follow_up', 'deleted'];
var SALES = ['id', 'customer_id', 'customer_name', 'date', 'pickup_packs', 'delivery_packs', 'amount', 'paid', 'note', 'by', 'saved_at', 'deleted'];
var VISITS = ['id', 'customer_id', 'customer_name', 'date', 'note', 'by', 'saved_at', 'deleted'];
var NUMERIC = { lat: 1, lng: 1, visited: 1, pickup_packs: 1, delivery_packs: 1, amount: 1, paid: 1 };

function doGet(e) { return answer(e && e.parameter && e.parameter.key, function (book, driver) { return driver ? forDriver(readAll(book)) : readAll(book); }); }
function doPost(e) {
  var d; try { d = JSON.parse(e.postData.contents); } catch (x) { return json({ error: 'bad request' }); }
  return answer(d.key, function (book, driver) {
    if (driver && d.action !== 'add' && d.action !== 'visited') throw refuse('not allowed with the driver password');
    return act(book, d);
  });
}

function answer(key, work) {
  if (!PASSWORD || PASSWORD === 'PUT-YOUR-TEAM-PASSWORD-HERE') return json({ error: 'password not set in the script' });
  var given = String(key || ''), driver = given !== PASSWORD && !!given && given === driverPassword();
  if (given !== PASSWORD && !driver) return json({ error: 'auth' });
  var lock = LockService.getScriptLock(); // one phone at a time, so nothing is overwritten
  if (!lock.tryLock(20000)) return json({ error: 'busy' });
  try {
    var out = work(open(), driver);
    SpreadsheetApp.flush();
    return json(out);
  } catch (x) { return json({ error: String(x && x.message || x), refused: !!(x && x.refused) }); } finally { lock.releaseLock(); }
}
// The driver password is kept in Project Settings > Script properties > DRIVER_PASSWORD. Without one, there is no driver login.
function driverPassword() { try { return PropertiesService.getScriptProperties().getProperty('DRIVER_PASSWORD') || ''; } catch (x) { return ''; } }
function forDriver(all) { // sales, debts and private customer notes never leave the sheet for a driver
  all.role = 'driver'; all.sales = []; all.rows.forEach(function (r) { r.note = ''; }); return all;
}
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---- Sheets as tables ----
function open() {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var main = ss.getSheets().filter(function (s) { return String(s.getRange(1, 1).getValue()).trim().toLowerCase() === 'name'; })[0];
  if (!main) throw new Error('customer list not found');
  var book = { tz: ss.getSpreadsheetTimeZone(), customers: table(main, CUSTOMERS), sales: table(ss.getSheetByName('Sales') || ss.insertSheet('Sales'), SALES), visits: table(ss.getSheetByName('Visits') || ss.insertSheet('Visits'), VISITS) };
  giveIds(book.customers);
  return book;
}
function table(sheet, wanted) { // adds missing columns at the end and never moves existing ones
  var width = sheet.getLastColumn(), head = width ? sheet.getRange(1, 1, 1, width).getValues()[0].map(function (h) { return String(h).trim().toLowerCase(); }) : [];
  wanted.forEach(function (w) {
    if (head.indexOf(w) > -1) return;
    head.push(w); var c = head.length;
    if (c > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), 1);
    if (!NUMERIC[w]) sheet.getRange(1, c, sheet.getMaxRows(), 1).setNumberFormat('@'); // plain text keeps phone numbers and dates as typed
    sheet.getRange(1, c).setValue(w);
  });
  return { sheet: sheet, head: head };
}
function rows(t, tz) {
  var last = t.sheet.getLastRow(); if (last < 2) return [];
  return t.sheet.getRange(2, 1, last - 1, t.head.length).getValues().map(function (r, i) {
    var o = { row: i + 2 };
    t.head.forEach(function (h, c) { if (h) o[h] = r[c] instanceof Date ? Utilities.formatDate(r[c], tz, 'yyyy-MM-dd') : r[c]; });
    return o;
  });
}
function safe(v) { return typeof v === 'string' && /^[=+\-@']/.test(v) ? "'" + v : v; } // text must never run as a formula
function append(t, list) {
  if (!list.length) return;
  var at = t.sheet.getLastRow() + 1, need = at + list.length - 1 - t.sheet.getMaxRows();
  if (need > 0) t.sheet.insertRowsAfter(t.sheet.getMaxRows(), need);
  t.sheet.getRange(at, 1, list.length, t.head.length).setValues(list.map(function (o) { return t.head.map(function (h) { return o[h] === undefined || o[h] === null ? '' : safe(o[h]); }); }));
}
function put(t, row, o) { Object.keys(o).forEach(function (k) { t.sheet.getRange(row, t.head.indexOf(k) + 1).setValue(safe(o[k])); }); }
function giveIds(t) {
  var all = rows(t, 'UTC'), c = t.head.indexOf('id'), changed = false;
  var ids = all.map(function (r) { if (r.id || (r.name === '' && r.lat === '')) return [r.id]; changed = true; return [Utilities.getUuid()]; });
  if (changed) t.sheet.getRange(2, c + 1, ids.length, 1).setValues(ids);
}

// ---- Reading ----
function live(r) { return !r.deleted; }
function readAll(book) {
  return {
    crm: 1,
    rows: rows(book.customers, book.tz).filter(function (r) { return live(r) && (r.name !== '' || r.lat !== ''); }).map(function (r) {
      return { row: r.row, id: String(r.id), name: String(r.name), lat: r.lat, lng: r.lng, visited: /^(true|visited|yes|1)$/i.test(String(r.visited)), by: String(r.pinned_by), phone: String(r.phone), status: String(r.status), note: String(r.note), follow_up: String(r.follow_up) };
    }),
    sales: rows(book.sales, book.tz).filter(function (r) { return live(r) && r.id; }).map(function (r) {
      return { id: String(r.id), cid: String(r.customer_id), date: String(r.date), pickup: Number(r.pickup_packs) || 0, delivery: Number(r.delivery_packs) || 0, amount: Number(r.amount) || 0, paid: Number(r.paid) || 0, note: String(r.note), by: String(r.by) };
    }),
    visits: rows(book.visits, book.tz).filter(function (r) { return live(r) && r.id; }).map(function (r) {
      return { id: String(r.id), cid: String(r.customer_id), date: String(r.date), note: String(r.note), by: String(r.by) };
    })
  };
}

// ---- Changing ----
// A refusal is final: the phone tells the user instead of sending the same thing again.
function refuse(m) { var e = new Error(m); e.refused = true; return e; }
function text(v, max) { return String(v === undefined || v === null ? '' : v).trim().slice(0, max || 200); }
function whole(v, label) { var n = Number(v || 0); if (!isFinite(n) || n < 0 || n > 1e10 || Math.floor(n) !== n) throw refuse('wrong number for ' + label); return n; }
function day(v, book, blank) { v = text(v, 10); if (!v && blank) return ''; if (!v) return Utilities.formatDate(new Date(), book.tz, 'yyyy-MM-dd'); if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw refuse('wrong date'); return v; }
function find(book, d) {
  var hit = rows(book.customers, book.tz).filter(function (r) { return live(r) && (d.id ? String(r.id) === String(d.id) : r.row === Number(d.row) && (r.name !== '' || r.lat !== '')); })[0];
  if (!hit) throw refuse('customer not found');
  return hit;
}
function known(t, id) { return rows(t, 'UTC').filter(function (r) { return String(r.id) === String(id); })[0]; }

function act(book, d) {
  var now = new Date().toISOString(), c;
  if (d.action === 'add') {
    var have = {}; rows(book.customers, book.tz).forEach(function (r) { have[r.id] = 1; });
    append(book.customers, (d.pins || []).filter(function (p) { return !p.id || !have[p.id]; }).map(function (p) {
      var lat = Number(p.lat), lng = Number(p.lng); if (!text(p.name) || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) throw refuse('name or place missing');
      return { name: text(p.name), lat: lat, lng: lng, visited: p.visited ? 'visited' : '', pinned_by: text(p.by), pinned_at: day('', book), id: text(p.id) || Utilities.getUuid() };
    }));
  } else if (d.action === 'visited') {
    c = find(book, d); put(book.customers, c.row, { visited: d.visited ? 'visited' : '' });
    var v = d.visit_id && known(book.visits, d.visit_id);
    if (v) put(book.visits, v.row, { deleted: d.visited ? '' : now });
    if (d.visited && !v) append(book.visits, [{ id: text(d.visit_id) || Utilities.getUuid(), customer_id: c.id, customer_name: c.name, date: day(d.date, book), note: text(d.note, 1000), by: text(d.by), saved_at: now }]);
  } else if (d.action === 'delete') { // hidden, not erased: the row stays so history and row numbers stay correct
    c = find(book, d); put(book.customers, c.row, { deleted: now });
  } else if (d.action === 'edit') {
    c = find(book, d); var f = d.fields || {}, o = {};
    if ('name' in f) { o.name = text(f.name); if (!o.name) throw refuse('name missing'); }
    if ('phone' in f) o.phone = text(f.phone, 40); if ('status' in f) o.status = text(f.status, 40);
    if ('note' in f) o.note = text(f.note, 2000); if ('follow_up' in f) o.follow_up = day(f.follow_up, book, true);
    put(book.customers, c.row, o);
  } else if (d.action === 'sale') { // a payment for an old debt is a sale with no packs, only money received
    var s = d.sale || {}; c = find(book, { id: s.cid }); if (!s.id) throw refuse('sale id missing');
    if (!known(book.sales, s.id)) {
      var x = { id: text(s.id), customer_id: c.id, customer_name: c.name, date: day(s.date, book), pickup_packs: whole(s.pickup, 'packs'), delivery_packs: whole(s.delivery, 'packs'), amount: whole(s.amount, 'amount'), paid: whole(s.paid, 'paid'), note: text(s.note, 1000), by: text(s.by), saved_at: now };
      if (!x.pickup_packs && !x.delivery_packs && !x.amount && !x.paid) throw refuse('empty sale');
      append(book.sales, [x]);
    }
  } else if (d.action === 'void') {
    var t = d.kind === 'visit' ? book.visits : book.sales, r = known(t, d.id); if (!r) throw refuse('record not found');
    put(t, r.row, { deleted: now });
  } else if (d.action === 'newround') {
    var n = book.customers.sheet.getLastRow() - 1, blank = []; for (var i = 0; i < n; i++) blank.push(['']);
    if (n > 0) book.customers.sheet.getRange(2, book.customers.head.indexOf('visited') + 1, n, 1).setValues(blank);
  } else throw refuse('unknown action');
  return { ok: true };
}

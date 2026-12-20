/**
 * Trade Journal API (Google Apps Script web app)
 * - Logins are read from the "Logins" tab of the Trade Journal Logins sheet.
 * - Trades are saved in a "Trades" tab of the same sheet.
 * - Screenshots are saved in a Google Drive folder named "Trade Journal Screenshots".
 * Deploy: Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
 */
const SHEET_ID = '1XlVCkBs8C4rno52rr9qPcjBLAIXdxmWnx0Dsqadf_Bg';
const FOLDER_NAME = 'Trade Journal Screenshots';
const SESSION_DAYS = 30;
const HEAD = ['id', 'trader', 'date', 'pair', 'dir', 'entry', 'sl', 'tp', 'lot', 'result', 'pnl', 'reason', 'shots', 'createdAt', 'updatedAt', 'shotsAfter'];

function doGet() {
  return json({ ok: true, app: 'Trade Journal API' });
}

function doPost(e) {
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const a = b.action;
    if (a === 'login') return json(login(b));
    const who = auth(b.token);
    if (!who) return json({ ok: false, error: 'auth', message: 'Your session has ended. Please sign in again.' });
    if (a === 'list') { const t = traders(); return json({ ok: true, trades: listTrades().filter(x => x.trader === who), traders: { [who]: t[who] || who } }); }
    if (a === 'save') return json(saveTrade(who, b.trade || {}));
    if (a === 'delete') return json(deleteTrade(who, String(b.id || '')));
    if (a === 'upload') return json(upload(b));
    if (a === 'listFirms') return json(listFirms(who));
    if (a === 'saveFirm') return json(saveFirm(who, b.firm || {}));
    if (a === 'deleteFirm') return json(deleteFirm(who, String(b.id || '')));
    if (a === 'listAnalysis') return json(listAnalysis(who));
    if (a === 'saveAnalysis') return json(saveAnalysis(who, b.item || {}));
    if (a === 'deleteAnalysis') return json(deleteAnalysis(who, String(b.id || '')));
    if (a === 'logout') { PropertiesService.getScriptProperties().deleteProperty('s_' + b.token); return json({ ok: true }); }
    return json({ ok: false, error: 'bad_action' });
  } catch (err) {
    return json({ ok: false, error: 'server', message: String((err && err.message) || err) });
  }
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function book() { return SpreadsheetApp.openById(SHEET_ID); }

function loginRows() {
  const sh = book().getSheetByName('Logins');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues()
    .map(r => ({ id: String(r[0]).trim().toLowerCase(), name: String(r[1]).trim(), pw: String(r[2]), active: String(r[3] || 'Yes').trim().toLowerCase() !== 'no' }))
    .filter(r => r.id);
}

function traders() {
  const t = {};
  loginRows().forEach(r => { if (r.active) t[r.id] = r.name || r.id; });
  return t;
}

function login(b) {
  const id = String(b.id || '').trim().toLowerCase();
  const pw = String(b.pw || '');
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('f_' + id) || 0);
  if (fails >= 8) return { ok: false, error: 'locked', message: 'Too many wrong tries. Wait 15 minutes and try again.' };
  const row = loginRows().find(r => r.id === id);
  if (!row) return { ok: false, error: 'no_id', message: "This ID isn't in the login sheet." };
  if (!row.active) return { ok: false, error: 'inactive', message: 'This ID is switched off in the login sheet.' };
  if (!row.pw) return { ok: false, error: 'no_pw', message: 'No password is set for this ID yet. Add it in column C of the login sheet.' };
  if (row.pw !== pw) {
    cache.put('f_' + id, String(fails + 1), 900);
    return { ok: false, error: 'wrong_pw', message: 'Wrong password for this ID.' };
  }
  cache.remove('f_' + id);
  const token = Utilities.getUuid() + Utilities.getUuid().slice(0, 8);
  PropertiesService.getScriptProperties().setProperty('s_' + token, JSON.stringify({ id: id, exp: Date.now() + SESSION_DAYS * 864e5 }));
  return { ok: true, token: token, id: id, name: row.name || id, traders: { [id]: row.name || id } };
}

function auth(token) {
  if (!token) return null;
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty('s_' + token);
  if (!raw) return null;
  const s = JSON.parse(raw);
  if (!s.exp || s.exp < Date.now()) { props.deleteProperty('s_' + token); return null; }
  const row = loginRows().find(r => r.id === s.id);
  if (!row || !row.active) { props.deleteProperty('s_' + token); return null; }
  return s.id;
}

function tradesSheet() {
  const b = book();
  let sh = b.getSheetByName('Trades');
  if (!sh) {
    sh = b.insertSheet('Trades');
    sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(2, 1, sh.getMaxRows() - 1, HEAD.length).setNumberFormat('@');
  }
  if (sh.getMaxColumns() < HEAD.length) sh.insertColumnsAfter(sh.getMaxColumns(), HEAD.length - sh.getMaxColumns());
  if (sh.getRange(1, HEAD.length).getValue() !== HEAD[HEAD.length - 1]) {
    sh.getRange(1, HEAD.length).setValue(HEAD[HEAD.length - 1]).setFontWeight('bold');
    sh.getRange(2, HEAD.length, sh.getMaxRows() - 1, 1).setNumberFormat('@');
  }
  return sh;
}

function listTrades() {
  const sh = tradesSheet();
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, HEAD.length).getDisplayValues().map(r => {
    const o = {};
    HEAD.forEach((h, i) => { o[h] = r[i]; });
    o.shots = o.shots ? o.shots.split(',').filter(Boolean) : [];
    o.shotsAfter = o.shotsAfter ? o.shotsAfter.split(',').filter(Boolean) : [];
    return o;
  }).filter(o => o.id);
}

function cleanNum(v) {
  if (v === null || v === undefined || v === '') return '';
  const n = Number(v);
  return isFinite(n) ? String(n) : '';
}

function saveTrade(who, t) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = tradesSheet();
    const last = sh.getLastRow();
    const ids = last >= 2 ? sh.getRange(2, 1, last - 1, 2).getDisplayValues() : [];
    let id = String(t.id || '');
    let rowNo = -1, created = String(Date.now());
    if (id) {
      const i = ids.findIndex(r => r[0] === id);
      if (i >= 0) {
        if (ids[i][1] !== who) return { ok: false, error: 'forbidden', message: 'You can only edit your own trades.' };
        rowNo = i + 2;
        created = sh.getRange(rowNo, HEAD.indexOf('createdAt') + 1).getDisplayValue() || created;
      }
    } else {
      id = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }
    const ids2 = list => (Array.isArray(list) ? list : []).map(s => String(s).replace(/[^A-Za-z0-9_-]/g, '')).filter(Boolean).join(',');
    const shots = ids2(t.shots), shotsAfter = ids2(t.shotsAfter);
    const pair = String(t.pair || '').trim().toUpperCase().slice(0, 20);
    if (!pair) return { ok: false, error: 'invalid', message: 'Enter the trade pair.' };
    const values = [id, who, String(t.date || '').slice(0, 10), pair, t.dir === 'Sell' ? 'Sell' : 'Buy',
      cleanNum(t.entry), cleanNum(t.sl), cleanNum(t.tp), cleanNum(t.lot),
      ['Open', 'Win', 'Loss', 'Breakeven'].indexOf(t.result) >= 0 ? t.result : 'Open',
      cleanNum(t.pnl), String(t.reason || '').slice(0, 5000), shots, created, String(Date.now()), shotsAfter];
    if (rowNo < 0) {
      rowNo = sh.getLastRow() + 1;
      sh.getRange(rowNo, 1, 1, HEAD.length).setNumberFormat('@');
    }
    sh.getRange(rowNo, 1, 1, HEAD.length).setValues([values]);
    return { ok: true, id: id };
  } finally {
    lock.releaseLock();
  }
}

function deleteTrade(who, id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = tradesSheet();
    const last = sh.getLastRow();
    if (last < 2) return { ok: true };
    const ids = sh.getRange(2, 1, last - 1, 2).getDisplayValues();
    const i = ids.findIndex(r => r[0] === id);
    if (i < 0) return { ok: true };
    if (ids[i][1] !== who) return { ok: false, error: 'forbidden', message: 'You can only delete your own trades.' };
    sh.deleteRow(i + 2);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function folder() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}

function upload(b) {
  const mime = String(b.mime || 'image/jpeg');
  if (!/^image\/(png|jpeg|webp|gif)$/.test(mime)) return { ok: false, error: 'type', message: 'Only images can be uploaded.' };
  const bytes = Utilities.base64Decode(String(b.data || ''));
  if (bytes.length > 8 * 1024 * 1024) return { ok: false, error: 'size', message: 'Screenshot is too large (8 MB max).' };
  const name = String(b.name || 'screenshot').replace(/[^\w.\- ]/g, '').slice(0, 80) || 'screenshot';
  const file = folder().createFile(Utilities.newBlob(bytes, mime, name));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { ok: true, id: file.getId() };
}

/** Run once from the editor to set up the Trades tab and screenshot folder and grant access. */
function setup() {
  tradesSheet();
  folder();
}

/* ---------- Prop firms (saved in the Prop Firm Trading Tracker sheet) ---------- */
const TRACKER_ID = '1MTue6HfWo4xFn0XDqsAyfW9D6cwXXlXsoe16HbvKQhk';
const FIRM_FIRST_ROW = 12;

function firmSheet(who) {
  const row = loginRows().find(r => r.id === who);
  const name = (row && row.name) || who;
  const b = SpreadsheetApp.openById(TRACKER_ID);
  const sh = b.getSheetByName(name);
  if (!sh) throw new Error('No tab named "' + name + '" in the Prop Firm Trading Tracker sheet.');
  return sh;
}

function firmRows(sh) {
  const last = sh.getLastRow();
  if (last < FIRM_FIRST_ROW) return [];
  const n = last - FIRM_FIRST_ROW + 1;
  const vals = sh.getRange(FIRM_FIRST_ROW, 1, n, 10).getValues();
  const tz = sh.getParent().getSpreadsheetTimeZone();
  const out = [];
  vals.forEach((r, i) => {
    if (!String(r[1]).trim()) return;
    let id = String(r[9] || '');
    if (!id) { id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); sh.getRange(FIRM_FIRST_ROW + i, 10).setValue(id); }
    const d = r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd') : String(r[0] || '');
    out.push({ row: FIRM_FIRST_ROW + i, id: id, date: d, firm: String(r[1]), size: r[2] === '' ? '' : Number(r[2]), type: String(r[3] || ''),
      fee: r[4] === '' ? '' : Number(r[4]), status: String(r[5] || ''), payout: r[6] === '' ? '' : Number(r[6]), notes: String(r[8] || '') });
  });
  return out;
}

function listFirms(who) {
  return { ok: true, firms: firmRows(firmSheet(who)) };
}

function saveFirm(who, f) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = firmSheet(who);
    const rows = firmRows(sh);
    const firm = String(f.firm || '').trim().slice(0, 60);
    if (!firm) return { ok: false, error: 'invalid', message: 'Enter the prop firm name.' };
    const n = v => (v === '' || v === null || v === undefined || !isFinite(Number(v))) ? '' : Number(v);
    const types = ['1-Step', '2-Step', '3-Step', 'Instant Funding'], sts = ['In challenge', 'Passed', 'Funded', 'Failed'];
    let date = '';
    const m = String(f.date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    let id = String(f.id || ''), rowNo = -1;
    if (id) { const hit = rows.find(r => r.id === id); if (hit) rowNo = hit.row; }
    if (!id) id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    if (rowNo < 0) {
      const used = rows.length ? Math.max.apply(null, rows.map(r => r.row)) : FIRM_FIRST_ROW - 1;
      rowNo = used + 1;
    }
    sh.getRange(rowNo, 1, 1, 7).setValues([[date, firm, n(f.size), types.indexOf(f.type) >= 0 ? f.type : '', n(f.fee), sts.indexOf(f.status) >= 0 ? f.status : 'In challenge', n(f.payout)]]);
    sh.getRange(rowNo, 9, 1, 2).setValues([[String(f.notes || '').slice(0, 1000), id]]);
    return { ok: true, id: id };
  } finally {
    lock.releaseLock();
  }
}

function deleteFirm(who, id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = firmSheet(who);
    const hit = firmRows(sh).find(r => r.id === id);
    if (hit) sh.deleteRow(hit.row);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Analysis (saved in the "Analysis" tab of the logins sheet) ---------- */
const HEAD_A = ['id', 'trader', 'date', 'title', 'pair', 'timeframe', 'bias', 'analysis', 'shots', 'createdAt', 'updatedAt'];

function analysisSheet() {
  const b = book();
  let sh = b.getSheetByName('Analysis');
  if (!sh) {
    sh = b.insertSheet('Analysis');
    sh.getRange(1, 1, 1, HEAD_A.length).setValues([HEAD_A]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(2, 1, sh.getMaxRows() - 1, HEAD_A.length).setNumberFormat('@');
  }
  return sh;
}

function listAnalysis(who) {
  const sh = analysisSheet();
  if (sh.getLastRow() < 2) return { ok: true, items: [] };
  const items = sh.getRange(2, 1, sh.getLastRow() - 1, HEAD_A.length).getDisplayValues().map(r => {
    const o = {};
    HEAD_A.forEach((h, i) => { o[h] = r[i]; });
    o.shots = o.shots ? o.shots.split(',').filter(Boolean) : [];
    return o;
  }).filter(o => o.id && o.trader === who);
  return { ok: true, items: items };
}

function saveAnalysis(who, a) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = analysisSheet();
    const last = sh.getLastRow();
    const ids = last >= 2 ? sh.getRange(2, 1, last - 1, 2).getDisplayValues() : [];
    let id = String(a.id || ''), rowNo = -1, created = String(Date.now());
    if (id) {
      const i = ids.findIndex(r => r[0] === id);
      if (i >= 0) {
        if (ids[i][1] !== who) return { ok: false, error: 'forbidden', message: 'You can only edit your own analysis.' };
        rowNo = i + 2;
        created = sh.getRange(rowNo, HEAD_A.indexOf('createdAt') + 1).getDisplayValue() || created;
      }
    } else {
      id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }
    const title = String(a.title || '').trim().slice(0, 120);
    const text = String(a.analysis || '').trim().slice(0, 20000);
    if (!title && !text) return { ok: false, error: 'invalid', message: 'Add a title or write your analysis.' };
    const shots = (Array.isArray(a.shots) ? a.shots : []).map(s => String(s).replace(/[^A-Za-z0-9_-]/g, '')).filter(Boolean).join(',');
    const bias = ['Bullish', 'Bearish', 'Neutral'].indexOf(a.bias) >= 0 ? a.bias : 'Neutral';
    const values = [id, who, String(a.date || '').slice(0, 10), title, String(a.pair || '').trim().toUpperCase().slice(0, 20),
      String(a.timeframe || '').slice(0, 10), bias, text, shots, created, String(Date.now())];
    if (rowNo < 0) { rowNo = sh.getLastRow() + 1; sh.getRange(rowNo, 1, 1, HEAD_A.length).setNumberFormat('@'); }
    sh.getRange(rowNo, 1, 1, HEAD_A.length).setValues([values]);
    return { ok: true, id: id };
  } finally {
    lock.releaseLock();
  }
}

function deleteAnalysis(who, id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = analysisSheet();
    const last = sh.getLastRow();
    if (last < 2) return { ok: true };
    const ids = sh.getRange(2, 1, last - 1, 2).getDisplayValues();
    const i = ids.findIndex(r => r[0] === id);
    if (i < 0) return { ok: true };
    if (ids[i][1] !== who) return { ok: false, error: 'forbidden', message: 'You can only delete your own analysis.' };
    sh.deleteRow(i + 2);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

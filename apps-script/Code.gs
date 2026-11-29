/**
 * Christmas registry backend.
 * Sheet tabs:
 *   Gifts:  id | name | category | price | store | url | note | want | image | hidden
 *   Claims: timestamp | giftId | gift | name | token | qty
 * Deploy: Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
 */
const SS = SpreadsheetApp.openById('1fSJHZXR-kUAcmgat-kyZmUgrN3G9yG3baIn1BbDL2Ys');

function setup() {
  const gifts = SS.getSheetByName('Gifts') || SS.insertSheet('Gifts');
  if (gifts.getLastRow() === 0) {
    gifts.appendRow(['id', 'name', 'category', 'price', 'store', 'url', 'note', 'want', 'image', 'hidden']);
    gifts.setFrozenRows(1);
  }
  const claims = SS.getSheetByName('Claims') || SS.insertSheet('Claims');
  if (claims.getLastRow() === 0) {
    claims.appendRow(['timestamp', 'giftId', 'gift', 'name', 'token', 'qty']);
    claims.setFrozenRows(1);
  }
  if (claims.getRange(1, 6).getValue() === '') claims.getRange(1, 6).setValue('qty');
  const extra = SS.getSheetByName('Sheet1');
  if (extra && SS.getSheets().length > 2 && extra.getLastRow() === 0) SS.deleteSheet(extra);
}

function rows_(name) {
  const sh = SS.getSheetByName(name);
  const v = sh.getDataRange().getValues();
  const h = v.shift().map(String);
  return v.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}

function state_() {
  const counts = {};
  rows_('Claims').forEach(c => {
    const id = String(c.giftId);
    if (!id) return;
    counts[id] = (counts[id] || 0) + Math.max(1, Math.floor(Number(c.qty)) || 1);
  });
  const gifts = rows_('Gifts')
    .filter(g => g.id !== '' && !g.hidden)
    .map(g => ({
      id: String(g.id), name: String(g.name), cat: String(g.category), price: Number(g.price) || 0,
      store: String(g.store), url: String(g.url), note: String(g.note),
      want: Number(g.want) || 1, img: String(g.image), got: counts[String(g.id)] || 0
    }));
  return { gifts };
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Stop names like "=HYPERLINK(...)" from running as formulas.
function clean_(s) {
  s = String(s || '').slice(0, 80).trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function doGet() {
  return out_(state_());
}

// Like clean_, but with a caller-chosen length limit (for notes and URLs).
function cell_(s, max) {
  s = String(s == null ? '' : s).slice(0, max).trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

// Owner-only: add a row to the Gifts tab. Requires Script Property ADMIN_SECRET
// (Project Settings > Script Properties). Never put the secret in this repo.
function addGift_(b) {
  const secret = PropertiesService.getScriptProperties().getProperty('ADMIN_SECRET');
  if (!secret || String(b.secret || '') !== secret) return out_({ ok: false, error: 'unauthorized' });
  const g = b.gift || {};
  const id = String(g.id || '').trim();
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) return out_({ ok: false, error: 'bad_id' });
  if (!String(g.name || '').trim()) return out_({ ok: false, error: 'bad_name' });
  const sh = SS.getSheetByName('Gifts');
  const exists = rows_('Gifts').some(r => String(r.id) === id);
  if (exists) return out_({ ok: false, error: 'duplicate_id' });
  const price = Number(g.price) || 0;
  const want = Math.max(1, Math.floor(Number(g.want)) || 1);
  const image = g.image ? String(g.image) : 'img/' + id + '.jpg';
  const row = [
    id, cell_(g.name, 200), cell_(g.category, 40), price, cell_(g.store, 80),
    cell_(g.url, 1000), cell_(g.note, 500), want, cell_(image, 200), g.hidden ? 'x' : ''
  ];
  sh.appendRow(row);
  return out_({ ok: true, added: id, ...state_() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const b = JSON.parse(e.postData.contents);
    if (b.action === 'addGift') return addGift_(b);
    const id = String(b.id || '');
    const token = String(b.token || '');
    if (!/^[0-9a-f]{24}$/.test(token)) return out_({ ok: false, error: 'bad_token', ...state_() });
    const claims = SS.getSheetByName('Claims');

    if (b.action === 'claim') {
      const s = state_();
      const g = s.gifts.find(x => x.id === id);
      if (!g) return out_({ ok: false, error: 'not_found', ...s });
      const left = g.want - g.got;
      if (left < 1) return out_({ ok: false, error: 'taken', ...s });
      const qty = Math.floor(Number(b.qty)) || 1;
      if (qty < 1 || qty > left) return out_({ ok: false, error: 'too_many', left, ...s });
      claims.appendRow([new Date(), g.id, g.name, clean_(b.name), token, qty]);
    } else if (b.action === 'unclaim') {
      const v = claims.getDataRange().getValues();
      for (let i = v.length - 1; i >= 1; i--) {
        if (String(v[i][1]) === id && String(v[i][4]) === token) { claims.deleteRow(i + 1); break; }
      }
    } else {
      return out_({ ok: false, error: 'bad_action', ...state_() });
    }
    return out_({ ok: true, ...state_() });
  } finally {
    lock.releaseLock();
  }
}

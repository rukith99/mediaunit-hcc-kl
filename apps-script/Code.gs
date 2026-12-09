/**
 * Crusaders' Media Lab: donations store
 * Holy Cross College, Kalutara
 *
 * Donors deposit to the fundraiser account (reference "Media Lab Fundraiser"),
 * then record the gift on the website with a photo/PDF of their slip.
 * The website's server reads each slip with Claude and checks that the amount
 * and our account number are on it, then sends the record here.
 *
 * - Every record becomes a row in the "Donations" sheet.
 * - Slips are saved to a private Google Drive folder ("Media Lab Fundraiser slips").
 * - Status "verified": the slip matched, so the gift shows on the website at once.
 *   Status "review": the slip couldn't be confirmed automatically. It stays hidden
 *   until someone checks it and changes Status to "approved".
 * - Each item unit can be sponsored only once (pending sponsorships hold the item too).
 *
 * SETUP: Project Settings > Script properties > add DONATIONS_SECRET with the same
 * value as DONATIONS_SECRET on the website. Only requests carrying it are accepted,
 * so nobody can skip the slip check by writing here directly.
 *
 * To remove an entry entirely (a test, or a slip that's wrong), set "Show" to FALSE.
 */

const SHEET_NAME = 'Donations';
const SLIP_FOLDER = 'Media Lab Fundraiser slips';
const HEADERS = ['Time', 'Name', 'Amount (Rs)', 'Type', 'Unit ID', 'Item', 'Show', 'Deposit date', 'Contact', 'Slip', 'Checked', 'Status', 'Slip amount', 'Slip account', 'Check note'];
const PUBLIC_STATUSES = ['verified', 'approved', ''];
const MAX_SLIP_BYTES = 4 * 1024 * 1024;
const SLIP_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };

// Valid item units and their full prices (incl. VAT). Keep in step with src/lib/lab/config.ts.
const UNIT_PRICES = {
  'a7iii-1': 471410, 'a7iii-2': 471410,
  'fe24105-1': 325090, 'fe24105-2': 325090,
  'tamron-1': 353410,
  'godox-1': 51330, 'godox-2': 51330,
  'drycab-1': 77290,
  'kit-1': 5664, 'kit-2': 5664,
  'battery-1': 26550, 'battery-2': 26550,
  'charger-1': 11682
};

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange('1:1').setFontWeight('bold');
    sh.getRange('K2:K').insertCheckboxes();
  }
  return sh;
}

function folder_() {
  const it = DriveApp.getFoldersByName(SLIP_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(SLIP_FOLDER);
}

/** Every row that hasn't been removed (Show = FALSE). */
function allRows_() {
  const values = sheet_().getDataRange().getValues();
  values.shift();
  return values
    .filter(r => r[1] !== '' && String(r[6]).toUpperCase() !== 'FALSE')
    .map(r => ({
      time: r[0] instanceof Date ? r[0].toISOString() : String(r[0]),
      name: String(r[1]).replace(/^'/, ''),
      amount: Number(r[2]) || 0,
      type: r[3] === 'sponsor' ? 'sponsor' : 'general',
      unitId: String(r[4] || ''),
      item: String(r[5] || '').replace(/^'/, ''),
      depositDate: r[7] instanceof Date ? Utilities.formatDate(r[7], 'Asia/Colombo', 'yyyy-MM-dd') : String(r[7] || ''),
      status: String(r[11] || '').trim().toLowerCase()
    }));
}

/** Public view: only confirmed gifts, no contact details, no slips. */
function rows_() {
  return allRows_().filter(r => PUBLIC_STATUSES.indexOf(r.status) !== -1);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Stop text like "=SUM(...)" being treated as a formula.
function safe_(s, max) {
  s = String(s || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function doGet() {
  return json_({ ok: true, donations: rows_() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    const secret = PropertiesService.getScriptProperties().getProperty('DONATIONS_SECRET') || '';
    if (secret && d.secret !== secret) return json_({ ok: false, error: 'auth' });
    // without a secret, nothing can be trusted as checked: everything waits for review
    const status = secret && d.status === 'verified' ? 'verified' : 'review';
    const type = d.type === 'sponsor' ? 'sponsor' : 'general';
    const name = safe_(d.name, 60) || 'Anonymous supporter';
    let amount = Math.round(Number(d.amount));
    let unitId = '';

    if (type === 'sponsor') {
      unitId = String(d.unitId || '');
      if (!(unitId in UNIT_PRICES)) return json_({ ok: false, error: 'unit' });
      if (!d.name || !String(d.name).trim()) return json_({ ok: false, error: 'name' });
      if (allRows_().some(r => r.type === 'sponsor' && r.unitId === unitId)) return json_({ ok: false, error: 'taken' });
      amount = UNIT_PRICES[unitId];
    } else if (!(amount >= 100 && amount <= 10000000)) {
      return json_({ ok: false, error: 'amount' });
    }

    // deposit date: yyyy-mm-dd, not in the future
    const dep = String(d.depositDate || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dep) || new Date(dep) > new Date(Date.now() + 36e5 * 30)) return json_({ ok: false, error: 'date' });

    // slip: required, image or PDF, limited size
    const slip = d.slip || {};
    const ext = SLIP_TYPES[slip.type];
    if (!ext || !slip.data) return json_({ ok: false, error: 'slip' });
    const bytes = Utilities.base64Decode(String(slip.data));
    if (bytes.length > MAX_SLIP_BYTES) return json_({ ok: false, error: 'too-big' });
    const stamp = Utilities.formatDate(new Date(), 'Asia/Colombo', 'yyyy-MM-dd HHmm');
    const file = folder_().createFile(Utilities.newBlob(bytes, slip.type, stamp + ' ' + name.replace(/[\\/:*?"<>|']/g, '') + ' Rs' + amount + '.' + ext));

    sheet_().appendRow([new Date(), name, amount, type, unitId, safe_(d.item, 100), true, dep, safe_(d.contact, 80), file.getUrl(), false,
      status, Number(d.slipAmount) || '', safe_(d.slipAccount, 40), safe_(d.checkNote, 120)]);
    return json_({ ok: true, status: status, donations: rows_() });
  } catch (err) {
    return json_({ ok: false, error: 'server' });
  } finally {
    lock.releaseLock();
  }
}

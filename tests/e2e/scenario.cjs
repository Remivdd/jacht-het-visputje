// Browser walkthrough of the main user flows. Takes a screenshot after each step,
// checks the expected behaviour and the final database content, and lists every
// problem in problems.txt. Exit code 1 when there is a problem.
//
// Two database modes, neither touches the real Firestore:
//   default            in-memory fake (tests/e2e/fake-firebase-*.js), no setup needed
//   --emulator=H:P     the real Firebase SDK (from node_modules/firebase or --sdk=DIR)
//                      against the Firestore and Auth emulators, with firestore.rules,
//                      e.g. started with npx firebase-tools emulators:exec --only firestore,auth "..."
// Extra flags:
//   --denied           fake database that refuses everything (like expired rules): checks the error handling
//   --no-fonts         block the font files (to compare runs pixel by pixel)
//   --google-fonts     allow Google Fonts (to compare with old versions)
//
// Usage: node tests/e2e/scenario.cjs <app folder> <output folder> [flags]
// Needs Playwright with Chromium (require('playwright')).

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [, , appDirArg, outDirArg, ...flags] = process.argv;
if (!appDirArg || !outDirArg) {
  console.error('Usage: node tests/e2e/scenario.cjs <app folder> <output folder> [flags]');
  process.exit(2);
}
const flag = (name) => flags.includes('--' + name);
const flagValue = (name) => (flags.find((f) => f.startsWith('--' + name + '=')) || '').split('=')[1];

const appDir = path.resolve(appDirArg);
const outDir = path.resolve(outDirArg);
const emulator = flagValue('emulator');
const sdkDir = path.resolve(flagValue('sdk') || path.join(__dirname, '..', '..', 'node_modules', 'firebase'));
const denied = flag('denied');
const fakeDir = __dirname;
const PROJECT = 'jacht-visputje';

const MIME = {
  // Same charset as GitHub Pages and Firebase Hosting send.
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
};

function serve(root) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(root, urlPath);
    if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    if (urlPath.endsWith('/')) file = path.join(file, 'index.html');
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// ---------- test data ----------

const FIELD = { id: 'v11', x: 6170, y: 8579 };
const POND = { id: 'w1', x: 6015, y: 9925 };
const SEED = {
  // v304 and v242 form traque 1, stored as a number from before the letters (TRQ-01);
  // the code shows once, on the larger field.
  fields: { v11: { hazen: 2, patrijzen: 1, fazanten: 0, notes: 'Testveld' }, v304: { traque: 1 }, v242: { traque: 1 } },
  pins: { p1: { type: 'hoogzit', desc: 'Hoogzit noord', x: FIELD.x + 160, y: FIELD.y - 120, createdAt: '2026-09-20T10:00:00.000Z' } },
  drawings: {
    d1: { type: 'arrow', points: [{ x: FIELD.x - 300, y: FIELD.y + 200 }, { x: FIELD.x - 80, y: FIELD.y + 60 }], color: '#2563eb', createdAt: '2026-09-20T10:00:00.000Z' },
    d2: { type: 'dot', points: [{ x: FIELD.x + 220, y: FIELD.y + 160 }], color: '#16a34a', createdAt: '2026-09-20T10:00:00.000Z' },
  },
  water: { w1: { notes: 'Vijver aan de hoeve' } },
};

// Test accounts. Uids are set by the fake, or by the Auth emulator when it creates them.
const USERS = {
  bewerker: { email: 'bewerker@visputje.test', password: 'Bewerker-test-1', uid: 'uidBewerker', member: { name: 'Bewerker Test', role: 'bewerker' } },
  // Signs in with a user name, like the shared account (AUTH-06).
  lid: { login: 'Lid_Test', email: 'lid_test@jacht-visputje.firebaseapp.com', password: 'Lid-test-1', uid: 'uidLid', member: { name: 'Lid Test', role: 'lid' } },
  beheerder: { email: 'beheerder@visputje.test', password: 'Beheerder-test-1', uid: 'uidBeheerder', member: { name: 'Beheerder Test', role: 'beheerder' } },
  // Has an account but no membership yet.
  nieuw: { email: 'nieuw@visputje.test', password: 'Nieuw-test-1', uid: 'uidNieuw', member: null },
};

// What the database must hold at the end of the walkthrough. Auto ids and timestamps
// are left out; pins and drawings are compared without their id.
function seedWithMembers() {
  const members = {};
  for (const user of Object.values(USERS)) if (user.member) members[user.uid] = user.member;
  return { ...SEED, members };
}

// The date of a count started today, as stored (CNT-05).
function todayIso() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function expectedDb() {
  const b = USERS.bewerker.uid;
  return {
    // The old counts without a date stayed (CNT-09) until the beheerder turned them into a count (CNT-13).
    fields: {
      // The old numbers moved to the count of September 2026 (CNT-13); the traque stays.
      v11: { hazen: 0, patrijzen: 0, fazanten: 0, traque: '2B', notes: 'Testveld, maïs geoogst. Gezien door een lid.', updatedBy: USERS.beheerder.uid },
      v304: { traque: 1 },
    },
    pins: [{ type: 'gevaar', desc: 'Prikkeldraad <laag>', createdBy: b }],
    drawings: [
      { type: 'arrow', color: '#2563eb' },
      { type: 'arrow', color: '#eab308', createdBy: b },
      { type: 'dot', color: '#eab308', createdBy: b },
    ],
    water: { w1: { notes: 'Vijver aan de hoeve, 2 m diep', updatedBy: b } },
    // Started and counted by the bewerker, closed by the beheerder after opening it again.
    counts: [
      { name: 'Voorjaarstelling', date: todayIso(), status: 'closed', createdBy: b, closedBy: USERS.beheerder.uid },
      { name: 'Telling september 2026', date: '2026-09-01', status: 'closed', createdBy: USERS.beheerder.uid, closedBy: USERS.beheerder.uid },
    ],
    countEntries: [
      { field: 'v11', hazen: 3, fazanten: 1, updatedBy: b },
      { field: 'v11', hazen: 0, fazanten: 0, updatedBy: USERS.beheerder.uid },
    ],
  };
}

// DAT-02: the backup the beheerder downloads holds everything, members included.
function checkBackup(backup, problems) {
  const c = backup.collections || {};
  const ok = (cond, message) => { if (!cond) problems.push('backup: ' + message); };
  ok(backup.project && /^\d{4}-\d{2}-\d{2}T/.test(backup.exportedAt), 'has project and time');
  ok(c.fields && c.fields.v11 && c.fields.v11.hazen === 2, 'holds the old counts of v11');
  ok(c.counts && Object.values(c.counts).length === 1 && Object.values(c.counts)[0].name === 'Voorjaarstelling', 'holds the count with a date');
  ok(c.countEntries && Object.values(c.countEntries).some((e) => e.field === 'v11' && e.hazen === 3), 'holds what was counted in it');
  ok(c.pins && Object.keys(c.pins).length === 1, 'holds the one pin');
  ok(c.drawings && Object.keys(c.drawings).length === 3, 'holds the three drawings');
  ok(c.water && c.water.w1 && /2 m diep/.test(c.water.w1.notes), 'holds the pond notes');
  ok(c.members && Object.keys(c.members).length === 3
    && Object.values(c.members).some((m) => m.role === 'beheerder'), 'holds the three members');
}

// ---------- Firestore emulator over REST (admin access, bypasses the rules) ----------

const restBase = () => 'http://' + emulator + '/v1/projects/' + PROJECT + '/databases/(default)/documents';
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

function toValue(v) {
  if (v === null) return { nullValue: null };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  if (typeof v === 'object') return { mapValue: { fields: toFields(v) } };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  return { stringValue: String(v) };
}
function toFields(obj) {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, toValue(v)]));
}
function fromValue(v) {
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return fromFields(v.mapValue.fields || {});
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  return v.stringValue;
}
function fromFields(fields) {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fromValue(v)]));
}

async function emulatorReset() {
  const url = 'http://' + emulator + '/emulator/v1/projects/' + PROJECT + '/databases/(default)/documents';
  const res = await fetch(url, { method: 'DELETE' });
  if (!res.ok) throw new Error('Could not clear the emulator: HTTP ' + res.status);
}

// Auth emulator: same host as the Firestore emulator, port 9099 (see js/firebase.js).
const authBase = () => 'http://' + emulator.split(':')[0] + ':9099';
async function emulatorCreateUsers() {
  const projects = await fetch(authBase() + '/emulator/v1/projects/' + PROJECT + '/accounts', { method: 'DELETE' });
  if (!projects.ok) throw new Error('Could not clear the Auth emulator: HTTP ' + projects.status);
  for (const user of Object.values(USERS)) {
    const res = await fetch(authBase() + '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=test-key', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: user.password, returnSecureToken: true }),
    });
    if (!res.ok) throw new Error('Could not create ' + user.email + ': HTTP ' + res.status + ' ' + await res.text());
    user.uid = (await res.json()).localId;
  }
}
async function emulatorSet(collection, id, data, fieldPaths) {
  const mask = fieldPaths ? '?' + fieldPaths.map((f) => 'updateMask.fieldPaths=' + f).join('&') : '';
  const res = await fetch(restBase() + '/' + collection + '/' + id + mask, {
    method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: toFields(data) }),
  });
  if (!res.ok) throw new Error('Could not write ' + collection + '/' + id + ': HTTP ' + res.status);
}
async function emulatorDump() {
  const out = {};
  for (const name of ['fields', 'pins', 'drawings', 'water', 'counts', 'countEntries']) {
    const res = await fetch(restBase() + '/' + name + '?pageSize=300', { headers: ADMIN });
    const body = await res.json();
    out[name] = Object.fromEntries((body.documents || []).map((d) => [d.name.split('/').pop(), fromFields(d.fields || {})]));
  }
  return out;
}

// ---------- comparing the final database ----------

function checkFinalDb(db, problems) {
  const EXPECTED = expectedDb();
  const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj[k]]));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const name of ['fields', 'water']) {
    for (const [id, expected] of Object.entries(EXPECTED[name])) {
      const actual = db[name] && db[name][id] ? pick(db[name][id], Object.keys(expected)) : undefined;
      if (!same(actual, expected)) problems.push('db: ' + name + '/' + id + ' is ' + JSON.stringify(actual) + ', expected ' + JSON.stringify(expected));
    }
  }
  for (const name of ['pins', 'drawings', 'counts', 'countEntries']) {
    const keys = [...new Set(EXPECTED[name].flatMap((e) => Object.keys(e)))];
    const sortKey = (o) => JSON.stringify(o);
    const actual = Object.values(db[name] || {}).map((d) => pick(d, keys)).sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    const expected = EXPECTED[name].map((e) => pick(e, keys)).sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    if (!same(actual, expected)) problems.push('db: ' + name + ' is ' + JSON.stringify(actual) + ', expected ' + JSON.stringify(expected));
  }
}

// ---------- the walkthrough ----------

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of fs.readdirSync(outDir)) if (f.endsWith('.png')) fs.unlinkSync(path.join(outDir, f));
  const server = await serve(appDir);
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
    // As on a phone in Flanders: a date box shows 09/12/2026.
    locale: 'nl-BE', timezoneId: 'Europe/Brussels',
    // Somewhere in Ieper, outside the hunting grounds: for the distance message.
    geolocation: { latitude: 50.8503, longitude: 2.8851 }, permissions: ['geolocation'],
  });
  const page = await context.newPage();
  const problems = [];
  const check = (ok, message) => { if (!ok) problems.push('check: ' + message); };
  // While the test has cut the network on purpose, failed requests are expected.
  let offlineOnPurpose = false;
  // The wrong password on purpose: the Auth emulator answers 400.
  let wrongPasswordOnPurpose = false;
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (offlineOnPurpose && m.text().includes('ERR_INTERNET_DISCONNECTED')) return;
    if (wrongPasswordOnPurpose && (m.location().url || '').includes('accounts:signInWithPassword')) return;
    const where = m.location() && m.location().url;
    problems.push('console: ' + m.text() + (where ? ' (' + where + ')' : ''));
  });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

  // Track tile requests, so screenshots wait until the aerial photos are in.
  const pendingImages = new Set();
  page.on('request', (r) => { if (r.resourceType() === 'image') pendingImages.add(r); });
  page.on('requestfinished', (r) => pendingImages.delete(r));
  page.on('requestfailed', (r) => pendingImages.delete(r));

  if (emulator) {
    const sdkVersion = JSON.parse(fs.readFileSync(path.join(sdkDir, 'package.json'), 'utf8')).version;
    await page.route('https://www.gstatic.com/firebasejs/**', (route) => {
      const url = route.request().url();
      if (!url.includes('/' + sdkVersion + '/')) problems.push('sdk: app asks ' + url + ' but the test SDK is ' + sdkVersion);
      route.fulfill({ path: path.join(sdkDir, url.split('/').pop()), contentType: 'text/javascript' });
    });
    await emulatorReset();
    await emulatorCreateUsers();
    for (const [name, docs] of Object.entries(seedWithMembers())) {
      for (const [id, data] of Object.entries(docs)) await emulatorSet(name, id, data);
    }
    // The emulator must apply firestore.rules, or this run proves nothing about them.
    const anonymous = await fetch(restBase() + '/fields/' + FIELD.id);
    check(anonymous.status === 403, 'emulator applies firestore.rules: a read without account gives HTTP ' + anonymous.status);
  } else {
    const accounts = Object.fromEntries(Object.values(USERS).map((u) => [u.email, { password: u.password, uid: u.uid }]));
    await page.addInitScript(([seed, isDenied, users]) => {
      globalThis.__FAKE_SEED = seed;
      globalThis.__FAKE_DENIED = isDenied;
      globalThis.__FAKE_USERS = users;
    }, [seedWithMembers(), denied, accounts]);
    await page.route('https://www.gstatic.com/firebasejs/**', (route) => {
      const file = route.request().url().split('/').pop();
      const fake = { 'firebase-app.js': 'fake-firebase-app.js', 'firebase-auth.js': 'fake-firebase-auth.js' }[file] || 'fake-firebase-firestore.js';
      route.fulfill({ path: path.join(fakeDir, fake), contentType: 'text/javascript' });
    });
  }
  if (!flag('google-fonts')) {
    await page.route('https://fonts.googleapis.com/**', (r) => r.abort());
    await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
  }
  if (flag('no-fonts')) await page.route('**/*.woff2', (r) => r.abort());

  let step = 0;
  async function shot(name) {
    step += 1;
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(outDir, String(step).padStart(2, '0') + '-' + name + '.png') });
  }
  async function toScreen(wx, wy) {
    return page.evaluate(([x, y]) => {
      const m = /translate\(([-\d.e]+)px,\s*([-\d.e]+)px\)\s*scale\(([-\d.e]+)\)/.exec(document.getElementById('world').style.transform);
      const r = document.getElementById('viewport').getBoundingClientRect();
      const [tx, ty, s] = [Number(m[1]), Number(m[2]), Number(m[3])];
      return { x: r.left + tx + x * s, y: r.top + ty + y * s, scale: s };
    }, [wx, wy]);
  }
  // Zoom around a world point with the mouse wheel, so the point stays under the cursor.
  async function zoomAt(wx, wy, factor) {
    const p = await toScreen(wx, wy);
    await page.mouse.move(p.x, p.y);
    await page.mouse.wheel(0, -Math.log(factor) / Math.log(1.0016));
    await page.waitForTimeout(100);
  }
  // Zoom to a scale, then drag the map so the world point sits at a fixed spot on screen.
  async function focus(wx, wy, targetScale, at) {
    const current = await toScreen(wx, wy);
    await zoomAt(wx, wy, targetScale / current.scale);
    const p = await toScreen(wx, wy);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move((p.x + at.x) / 2, (p.y + at.y) / 2, { steps: 5 });
    await page.mouse.move(at.x, at.y, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(100);
  }
  const sheetOpen = () => page.$eval('#sheet', (el) => el.classList.contains('show'));
  async function tapWorld(wx, wy) {
    const p = await toScreen(wx, wy);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(150);
  }
  // Waits until no image is loading any more, then a little longer for decoding.
  async function settle(ms) {
    const until = Date.now() + 15000;
    while (pendingImages.size && Date.now() < until) await page.waitForTimeout(100);
    await page.waitForTimeout(ms);
  }
  const text = (selector) => page.textContent(selector).then((t) => (t || '').trim());
  async function waitForText(selector, pattern, timeout = 8000) {
    const until = Date.now() + timeout;
    let last = '';
    while (Date.now() < until) {
      last = await page.textContent(selector).catch(() => '') || '';
      if (pattern.test(last)) return true;
      await page.waitForTimeout(100);
    }
    problems.push('check: ' + selector + ' shows "' + last.trim() + '", expected ' + pattern);
    return false;
  }
  // A change made on another device, while this one is open.
  async function remoteChange(collection, id, data) {
    if (emulator) {
      await emulatorSet(collection, id, data, Object.keys(data));
    } else {
      await page.evaluate(([c, i, d]) => globalThis.__fakeDb.remoteSet(c, i, d), [collection, id, data]);
    }
  }
  async function signIn(user, password = user.password) {
    await page.waitForSelector('#authForm', { state: 'visible' });
    await page.fill('#authEmail', user.login || user.email);
    await page.fill('#authPassword', password);
    await page.click('#authSubmit');
    await page.waitForTimeout(500);
  }
  async function signOut() {
    await page.click('#fabAccount');
    await page.click('#signOutBtn');
    await page.waitForSelector('#authForm', { state: 'visible', timeout: 15000 });
    await settle(500);
  }

  await page.goto(base + (emulator ? '?emulator=' + emulator : ''));
  await settle(1500);
  // AUTH-03, AUTH-04: nothing without signing in.
  check(await page.isVisible('#authForm'), 'sign-in form shown at start');
  check(!(await page.isVisible('#syncStatus')), 'no connection status before signing in');
  await shot('aanmelden');
  wrongPasswordOnPurpose = true;
  await signIn(USERS.bewerker, 'fout-wachtwoord');
  await waitForText('#authError', /klopt niet/);
  wrongPasswordOnPurpose = false;
  await shot('fout-wachtwoord');
  await signIn(USERS.bewerker);

  if (denied) {
    // ---------- the database refuses everything ----------
    // Signed in, but the database refuses even the membership (like expired rules).
    await waitForText('#authMessageText', /Geen toegang/);
    await shot('geweigerd');
    check(await page.isVisible('#authMessageSignOut'), 'sign out possible when access is refused');
  } else {
    await waitForText('#syncStatus', /Verbonden/);

    await page.click('.tab[data-id="10200072"]');
    await settle(1500);
    await shot('jachtgebied');

    await focus(FIELD.x, FIELD.y, 0.5, { x: 195, y: 420 });
    await settle(300);
    await shot('ingezoomd');
    // CNT-03: no counts on the map until one is chosen in the overview.
    const badgeCount = () => page.$$eval('#badgesG .count-badge', (n) => n.length);
    check(await badgeCount() === 0, 'no counts on the map by default (CNT-03)');

    // MAP-06: the map stays where it is when the screen gets smaller (keyboard opens).
    const before = await toScreen(FIELD.x, FIELD.y);
    await page.setViewportSize({ width: 390, height: 500 });
    await page.waitForTimeout(300);
    const during = await toScreen(FIELD.x, FIELD.y);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const after = await toScreen(FIELD.x, FIELD.y);
    check(during.scale === before.scale, 'zoom unchanged after resize (MAP-06)');
    check(Math.abs(after.x - before.x) < 1 && Math.abs(after.y - before.y) < 1, 'map back in place after resize (MAP-06)');

    await tapWorld(FIELD.x, FIELD.y);
    await page.waitForTimeout(300);
    await shot('veldpaneel');

    // CNT-05: counting happens in a count with a date; without one the panel says so.
    await page.click('#sheetAnimalsBtn');
    check(await page.isVisible('#countersNone'), 'without a count the panel says how to start one');
    check(!(await page.isVisible('.stepper[data-field="hazen"] button[data-d="1"]')), 'no counter buttons without a count');
    check(!(await page.isVisible('#editHint')), 'no edit rights hint for a bewerker');
    await shot('telling-zonder-telling');
    await page.click('#countersOpenPanel');
    await page.waitForSelector('#countsPanel', { state: 'visible' });
    check(!(await page.$eval('#sheet', (s) => s.classList.contains('show'))), 'the field panel makes way for the overview');
    const legacyRow = '#countsList .count-row[data-status="legacy"]';
    check(/Zonder datum/.test(await text(legacyRow + ' .count-meta')), 'the old counts stay, without a date (CNT-09)');
    await page.click('#newCountBtn');
    const [today, todayNl] = await page.evaluate(() => {
      const d = new Date();
      const p = (n) => String(n).padStart(2, '0');
      return [d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()), p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear()];
    });
    check(await page.inputValue('#newCountDate') === today, 'a new count is dated today');
    await page.fill('#newCountName', 'Voorjaarstelling');
    await shot('nieuwe-telling');
    await page.click('#newCountStart');
    await waitForText('#toast', /Voorjaarstelling.*gestart/);
    check(!(await page.isVisible('#countsPanel')), 'the overview closes when the count starts');
    check(await page.$eval('#countsToggle', (b) => b.classList.contains('counting')), 'the Tellingen button shows that this phone counts');

    await tapWorld(FIELD.x, FIELD.y);
    await page.waitForTimeout(300);
    await page.click('#sheetAnimalsBtn');
    check((await text('#countersFor')) === 'Telling: Voorjaarstelling · ' + todayNl, 'the panel names the count: ' + await text('#countersFor'));
    check(await page.isVisible('.stepper[data-field="hazen"] button[data-d="1"]'), 'a bewerker sees the counter buttons');
    check(await text('.stepper[data-field="hazen"] .val') === '0', 'a new count starts at 0, the old count stays apart');
    await shot('telling');

    await page.click('.stepper[data-field="hazen"] button[data-d="1"]');
    await page.click('.stepper[data-field="hazen"] button[data-d="1"]');
    await page.click('.stepper[data-field="fazanten"] button[data-d="1"]');
    await page.click('.stepper[data-field="patrijzen"] button[data-d="-1"]');
    await page.waitForTimeout(500);
    check(await text('.stepper[data-field="hazen"] .val') === '2', 'counted 2 hazen');
    check(await text('.stepper[data-field="patrijzen"] .val') === '0', 'count stays at 0');
    check(await badgeCount() === 2, 'what is counted shows on the map while counting');
    await shot('geteld');

    // L7: a change from another device must not wipe what is being typed.
    await page.click('#fieldNotes');
    await page.fill('#fieldNotes', 'Testveld, maïs');
    await remoteChange('fields', FIELD.id, { patrijzen: 0 });
    await page.waitForTimeout(300);
    await page.type('#fieldNotes', ' geoogst');
    await page.waitForTimeout(800);
    check(await page.inputValue('#fieldNotes') === 'Testveld, maïs geoogst', 'typed description kept during sync (L7)');

    // TRQ-01, TRQ-02: a traque code, day and letter, for the field; the map shows it in its colour.
    check(await text('#traqueG [data-traque="1"] text') === '1', 'seeded traque 1, a number from before the letters, on the map, once');
    check((await page.$$('#traqueG .traque-badge')).length === 1, 'one code per traque');
    for (const wrong of ['0A', '1AB']) {
      await page.fill('#traqueInput', wrong);
      await page.press('#traqueInput', 'Enter');
      await waitForText('#toast', /bv\. 1A/);
      check(await page.inputValue('#traqueInput') === '', 'an invalid traque code is not kept: ' + wrong);
      await page.waitForTimeout(200);
    }
    await page.fill('#traqueInput', '2b');
    await page.press('#traqueInput', 'Enter');
    await waitForText('#toast', /traque 2B/);
    await page.waitForTimeout(400);
    check(await page.inputValue('#traqueInput') === '2B', 'a small letter is saved as a capital');
    check(await text('#traqueG [data-traque="2B"] text') === '2B', 'traque 2B on the map');
    check(await page.getAttribute('#traqueG .traque-badge[data-traque="2B"] rect', 'fill') === '#2563eb', 'traque B of a day is blue');
    check(await page.$eval('.field-shape[data-id="v11"]', (p) => p.classList.contains('in-traque')), 'field outlined in its traque colour');
    check(await page.$eval('.field-shape[data-id="v11"]', (p) => !getComputedStyle(p).fill.includes('37, 99, 235')), 'a traque is not filled in with its colour');
    check(await page.$('#traqueG .traque-ring[data-traque="2B"] mask') !== null, 'one line around traque 2B');
    await shot('traque');
    await page.click('#sheetClose');
    await page.waitForTimeout(400);
    await shot('paneel-dicht');

    // TRQ-06: a field split in two by a line; each part gets its own traque.
    const viewBeforeSplit = await toScreen(FIELD.x, FIELD.y);
    await tapWorld(FIELD.x, FIELD.y);
    await page.waitForTimeout(300);
    check(await page.isVisible('#splitBtn') && !(await page.isVisible('#splitClearBtn')), 'a field that is not split can be split');
    await page.click('#splitBtn');
    await page.waitForTimeout(800);
    check(await page.isVisible('#splitBar') && !(await page.isVisible('#sheet.show')), 'splitting shows its bar instead of the panel');
    await tapWorld(6150, 8500);
    check(/tweede punt/.test(await text('#splitBarHint')), 'after the first point the app asks for the second');
    await tapWorld(6200, 8630);
    await waitForText('#toast', /Veld gesplitst/);
    await page.waitForTimeout(400);
    check(!(await page.isVisible('#splitBar')) && await sheetOpen(), 'the field is split and its first part is open');
    check(/deel 1/.test(await text('#splitInfo')) && await page.inputValue('#traqueInput') === '2B', 'both parts start in the traque of the field');
    check((await page.$$('#cutG .cut-handle')).length === 2, 'a bewerker gets two handles to move the line');
    await page.click('#sheetClose');
    await page.waitForTimeout(300);
    await tapWorld(6240, 8600);
    await page.waitForTimeout(300);
    check(/deel 2/.test(await text('#splitInfo')), 'tapping the other part opens part 2');
    await page.fill('#traqueInput', '2c');
    await page.press('#traqueInput', 'Enter');
    await waitForText('#toast', /traque 2C/);
    await page.waitForTimeout(400);
    const splitCodes = await page.$$eval('#traqueG .traque-badge', (all) => all.map((b) => b.dataset.traque).sort().join());
    check(splitCodes === '1,2B,2C', 'part 2 in traque 2C, part 1 still in 2B: ' + splitCodes);
    check(await page.getAttribute('#traqueG .traque-badge[data-traque="2C"] rect', 'fill') === '#16a34a', 'traque C of a day is green');
    check((await page.$$('#traqueG .cut-line')).length === 1, 'the line that splits the field is on the map');
    // Dragging a handle moves the line.
    const lineBefore = await page.getAttribute('#traqueG .cut-line', 'x1');
    const handle = await page.locator('#cutG .cut-handle').first().boundingBox();
    const hx = handle.x + handle.width / 2;
    const hy = handle.y + handle.height / 2;
    await page.mouse.move(hx, hy);
    await page.mouse.down();
    await page.mouse.move(hx + 15, hy, { steps: 4 });
    await page.mouse.move(hx + 30, hy, { steps: 4 });
    await page.mouse.up();
    await waitForText('#toast', /Lijn verschoven/);
    await page.waitForTimeout(400);
    check(await page.getAttribute('#traqueG .cut-line', 'x1') !== lineBefore, 'dragging a handle moves the line');
    check(await sheetOpen() && /deel 2/.test(await text('#splitInfo')), 'moving the line keeps the panel open');
    await shot('veld-gesplitst');
    // Whole again: the field keeps the traque of part 1, for the steps below.
    await page.click('#splitClearBtn');
    await waitForText('#toast', /weer één geheel/);
    await page.waitForTimeout(400);
    check((await page.$$('#traqueG .cut-line')).length === 0 && await page.inputValue('#traqueInput') === '2B', 'clearing the split makes the field whole again, in 2B');
    check(!(await page.isVisible('#splitInfo')) && (await page.$$('#cutG .cut-handle')).length === 0, 'no parts and no handles any more');
    await page.click('#sheetClose');
    await page.waitForTimeout(300);
    // Splitting zoomed in on the field: back to the view from before.
    await focus(FIELD.x, FIELD.y, viewBeforeSplit.scale, { x: viewBeforeSplit.x, y: viewBeforeSplit.y });
    await settle(300);

    await page.click('#fabPin');
    await page.waitForTimeout(300);
    await tapWorld(FIELD.x - 200, FIELD.y - 200);
    await page.click('.icon-choice[data-icon="gevaar"]');
    await page.fill('#newPinDesc', 'Prikkeldraad <laag>');
    await shot('nieuwe-pin');
    await page.click('#newPinSave');
    await page.waitForTimeout(600);
    check(!(await page.isVisible('#popover')), 'new pin popover closes after placing');
    await shot('pin-geplaatst');
    await tapWorld(FIELD.x - 200, FIELD.y - 200);
    check(await text('#pinDescView') === 'Prikkeldraad <laag>', 'pin description shown as plain text');
    await page.mouse.click(30, 700);
    await page.waitForTimeout(200);

    // TRQ-03: drawing from a field in traque 2 starts in the colour of that traque.
    await tapWorld(FIELD.x, FIELD.y);
    await page.waitForTimeout(300);
    await page.click('#sheetDrawBtn');
    check(await page.$eval('.swatch.active', (s) => s.dataset.color) === '#2563eb', 'drawing from a traque field starts in its colour');
    await page.click('#closeDraw');
    // Playwright scrolls the map area to reach "Klaar" while the panel slides away; the app
    // must put it back, or every later tap lands off.
    check(await page.waitForFunction(() => document.querySelector('main').scrollTop === 0, null, { timeout: 2000 }).then(() => true, () => false), 'the map area never stays scrolled');

    await page.click('#fabDraw');
    const toolbar = await page.locator('#drawToolbar').boundingBox();
    check(toolbar && toolbar.height <= 140, 'draw toolbar at most 140 px high on a phone, is ' + (toolbar && Math.round(toolbar.height)) + ' (L6)');
    await page.click('.swatch[data-color="#eab308"]');
    await page.click('#optArrow');
    await tapWorld(FIELD.x - 150, FIELD.y + 100);
    await page.waitForTimeout(300);
    await shot('pijl-begin');
    await tapWorld(FIELD.x + 150, FIELD.y - 50);
    await page.click('#optDot');
    await tapWorld(FIELD.x - 250, FIELD.y - 20);
    await page.click('#closeDraw');
    await page.waitForTimeout(500);
    await shot('getekend');

    // M5: editing a pin works.
    await tapWorld(SEED.pins.p1.x, SEED.pins.p1.y);
    await shot('pin-popover');
    await page.click('#pinEditBtn');
    await page.waitForTimeout(200);
    check(await page.isVisible('#editPinDesc'), 'pin edit form stays open after "Bewerken" (M5)');
    if (await page.isVisible('#editPinDesc')) {
      await page.fill('#editPinDesc', 'Hoogzit noord, ladder los');
      await page.click('#editPinSave');
      await page.waitForTimeout(500);
    }
    await tapWorld(SEED.pins.p1.x, SEED.pins.p1.y);
    check(await text('#pinDescView') === 'Hoogzit noord, ladder los', 'pin description updated (M5)');
    await shot('pin-bewerkt');
    await page.click('#pinDelBtn');
    await page.waitForTimeout(500);
    await shot('pin-verwijderd');

    await tapWorld(SEED.drawings.d2.points[0].x, SEED.drawings.d2.points[0].y);
    await shot('tekening-popover');
    await page.click('#popover .del');
    await page.waitForTimeout(500);

    await page.click('#zoomFit');
    await settle(300);
    await focus(POND.x, POND.y, 2, { x: 195, y: 420 });
    await settle(300);
    await tapWorld(POND.x, POND.y);
    await shot('vijver');
    await page.fill('#waterNoteInput', 'Vijver aan de hoeve, 2 m diep');
    await page.click('#waterNoteSave');
    await page.waitForTimeout(500);
    check(!(await page.isVisible('#popover')), 'pond popover closes after saving');

    // CNT-06: the phone dies or the app is closed; counting goes on in the same count.
    await page.reload();
    await settle(1500);
    await waitForText('#syncStatus', /Verbonden/);
    check(await page.$eval('#countsToggle', (b) => b.classList.contains('counting')), 'after a restart this phone still counts in the open count');
    await page.click('.tab[data-id="10200072"]');
    await settle(800);
    await focus(FIELD.x, FIELD.y, 0.5, { x: 195, y: 420 });
    await settle(300);
    check(await badgeCount() === 2, 'after a restart the count is on the map again');
    await tapWorld(FIELD.x, FIELD.y);
    await page.waitForTimeout(300);
    await page.click('#sheetAnimalsBtn');
    check(/Voorjaarstelling/.test(await text('#countersFor')), 'after a restart the panel counts in the same count');
    await page.click('.stepper[data-field="hazen"] button[data-d="1"]');
    await page.waitForTimeout(400);
    check(await text('.stepper[data-field="hazen"] .val') === '3', 'counting goes on where it stopped (CNT-06)');
    await page.click('#sheetClose');
    await page.waitForTimeout(300);

    // CNT-07: the overview: open counts first, with their totals, the old count last.
    await page.click('#countsToggle');
    const countRow = '#countsList .count-row[data-status="open"]';
    await page.waitForSelector(countRow);
    const order = await page.$$eval('#countsList .count-row', (rows) => rows.map((r) => r.dataset.status).join(','));
    check(order === 'open,legacy', 'open count first, the old count last: ' + order);
    const total = (row, k) => text(row + ' .count-total[data-species="' + k + '"] .count-number');
    check(await total(countRow, 'hazen') === '3' && await total(countRow, 'patrijzen') === '0' && await total(countRow, 'fazanten') === '1', 'overview shows the totals of the count');
    check(/Geluwe · 1 veld · gebied \d+,\d ha$/.test(await text(countRow + ' .count-region')), 'overview shows where was counted and how large the area is: ' + await text(countRow + ' .count-region'));
    check((await text(countRow + ' .count-meta')) === todayNl + ' · Open', 'overview shows the date and that it is open');
    check(await page.isVisible(countRow + ' .count-here'), 'overview says that this phone counts in it');
    check(await total(legacyRow, 'hazen') === '2' && await total(legacyRow, 'patrijzen') === '0', 'the old count keeps its numbers (CNT-09)');
    await shot('tellingen');
    await page.click(countRow + ' .count-main');
    await page.waitForTimeout(300);
    check(!(await page.isVisible('#countsPanel')), 'overview closes when a count is chosen');
    check(await badgeCount() === 0, 'tapping the shown count hides it');
    await page.click('#countsToggle');
    await page.click(legacyRow + ' .count-main');
    await page.waitForTimeout(300);
    check(await badgeCount() === 1, 'the old count on the map instead: only hazen');
    check(await page.getAttribute('#badgesG .count-badge[data-species="hazen"] use', 'href') === '#ico-haas', 'a small hare next to the number of hazen');
    check(await page.$eval('#countsToggle', (b) => b.classList.contains('active')), 'the button shows that a count is on the map');
    await page.click('#countsToggle');
    await page.click(countRow + ' .count-main');
    await page.waitForTimeout(300);
    check(await badgeCount() === 2, 'choosing the count shows it again: hazen and fazanten');
    // CNT-10: the whole counted area gets a line around it, with the name of the count.
    check((await page.$$('#countAreaG .count-area-line')).length === 1, 'a line around the counted area');
    check(/Voorjaarstelling · .* · \d+,\d ha$/.test(await text('#countAreaG .count-area-name')), 'the name of the count and the size of its area: ' + await text('#countAreaG .count-area-name'));
    await page.click('.tab[data-id="10200072"]');
    await settle(800);
    await focus(FIELD.x, FIELD.y, 1.2, { x: 195, y: 420 });
    await settle(300);
    await shot('telling-op-kaart');

    // TRQ-05: the legend shows the traques per day; a day is hidden with its arrows and dots.
    await page.click('#infoToggle');
    const days = await page.$$eval('#legendDays .day-toggle', (all) => all.map((r) => r.dataset.day + ':' + [...r.querySelectorAll('.legend-traque')].map((c) => c.textContent).join('+')));
    check(days.join() === '1:1,2:2B', 'the legend lists the traques per day: ' + days);
    await shot('legende');
    const shownOnMap = () => page.evaluate(() => ({
      ring2B: !!document.querySelector('#traqueG [data-traque="2B"]'),
      ring1: !!document.querySelector('#traqueG [data-traque="1"]'),
      blueArrow: !!document.querySelector('#drawG [data-id="d1"]'),
      yellowArrow: [...document.querySelectorAll('#drawG line')].some((l) => l.getAttribute('stroke') === '#eab308'),
      v11InTraque: document.querySelector('.field-shape[data-id="v11"]').classList.contains('in-traque'),
    }));
    check(Object.values(await shownOnMap()).every(Boolean), 'all days shown at first: ' + JSON.stringify(await shownOnMap()));
    await page.click('#legendDays .day-toggle[data-day="2"] input');
    await page.waitForTimeout(300);
    const hidden = await shownOnMap();
    check(!hidden.ring2B && !hidden.blueArrow && !hidden.v11InTraque, 'day 2 hidden: its traque and its blue arrow are gone: ' + JSON.stringify(hidden));
    check(hidden.ring1 && hidden.yellowArrow, 'day 1 and the arrow of no traque stay: ' + JSON.stringify(hidden));
    check(await page.evaluate(() => localStorage.getItem('visputje.hiddenDays')) === '[2]', 'the hidden day is kept on this device');
    await shot('legende-dag-verborgen');
    await page.click('#legendDays .day-toggle[data-day="2"] input');
    await page.waitForTimeout(300);
    check(Object.values(await shownOnMap()).every(Boolean), 'day 2 shown again');
    check(!(await page.isVisible('#dayBar')), 'the day bar on the map steps aside while the legend is open');
    await page.click('#infoToggle');

    // TRQ-05: the same with one tap, from the bar on the map.
    check(await page.isVisible('#dayBar'), 'a bar with the days on the map');
    const barDays = await page.$$eval('#dayBarChips .day-chip', (all) => all.map((b) => b.dataset.day + ':' + b.getAttribute('aria-pressed')));
    check(barDays.join() === '1:true,2:true', 'one button per day, all shown: ' + barDays);
    await page.click('#dayBarChips .day-chip[data-day="2"]');
    await page.waitForTimeout(300);
    const hiddenByBar = await shownOnMap();
    check(!hiddenByBar.ring2B && !hiddenByBar.blueArrow && hiddenByBar.ring1, 'the button hides day 2 and keeps day 1: ' + JSON.stringify(hiddenByBar));
    check(await page.getAttribute('#dayBarChips .day-chip[data-day="2"]', 'aria-pressed') === 'false', 'the button shows day 2 is hidden');
    check(await page.evaluate(() => localStorage.getItem('visputje.hiddenDays')) === '[2]', 'the bar keeps the choice on this device too');
    check(!(await page.isChecked('#legendDays .day-toggle[data-day="2"] input')), 'the legend follows the bar');
    await shot('traques-per-dag');
    await page.click('#dayBarChips .day-chip[data-day="2"]');
    await page.waitForTimeout(300);
    check(Object.values(await shownOnMap()).every(Boolean), 'a second tap shows day 2 again');

    // L8: distances with a decimal comma.
    await page.click('#fabLoc');
    await waitForText('#locBanner', /\d,\d km/);
    await shot('locatie-buiten-gebied');
    await page.click('#fabLoc');

    if (emulator) {
      // SYN-02 and SYN-03: counting without a connection, sent once it is back.
      await page.click('#zoomFit');
      await settle(300);
      await focus(FIELD.x, FIELD.y, 0.5, { x: 195, y: 420 });
      offlineOnPurpose = true;
      await context.setOffline(true);
      await waitForText('#syncStatus', /Offline/);
      await tapWorld(FIELD.x, FIELD.y);
      await page.click('#sheetAnimalsBtn');
      await page.click('.stepper[data-field="hazen"] button[data-d="1"]');
      await page.waitForTimeout(500);
      check(await text('.stepper[data-field="hazen"] .val') === '4', 'count goes up while offline');
      await waitForText('#syncStatus', /Niet verstuurd/);
      await page.click('#syncStatus');
      await waitForText('#toast', /zodra er bereik is/);
      await shot('offline-geteld');
      await context.setOffline(false);
      await waitForText('#syncStatus', /Verbonden/, 30000);
      offlineOnPurpose = false;
      const until = Date.now() + 15000;
      let hazen;
      while (Date.now() < until) {
        const entry = Object.values((await emulatorDump()).countEntries).find((e) => e.field === FIELD.id);
        hazen = entry && entry.hazen;
        if (hazen === 4) break;
        await page.waitForTimeout(300);
      }
      check(hazen === 4, 'offline count reaches the database once online, hazen is ' + hazen);
      // Undo, so the final database check below stays the same for both modes.
      await page.click('.stepper[data-field="hazen"] button[data-d="-1"]');
      await page.waitForTimeout(1500);
      await page.click('#sheetClose');
    }

    // CNT-08: closing asks first and shows the total of the day with the region.
    await page.click('#countsToggle');
    await page.click(countRow + ' .count-close');
    await page.waitForSelector('#countSummary', { state: 'visible' });
    check(/afsluiten\?/i.test(await text('#countSummaryTitle')), 'closing a count asks first');
    const summaryTotal = (k) => text('#countSummaryTotals .count-total[data-species="' + k + '"] .count-number');
    check(await summaryTotal('hazen') === '3' && await summaryTotal('patrijzen') === '0' && await summaryTotal('fazanten') === '1', 'the total of the count');
    check(/Geluwe · 1 veld/.test(await text('#countSummaryRegion')), 'the total names where was counted');
    await shot('afsluiten');
    await page.click('#countSummaryConfirm');
    await waitForText('#countSummaryTitle', /afgesloten/i);
    check(/eindtotaal/.test(await text('#countSummaryHint')), 'after closing it is the end total');
    await shot('afgesloten');
    await page.click('#countSummaryConfirm');
    check(!(await page.isVisible('#countSummary')), 'the total closes');
    check(!(await page.$eval('#countsToggle', (b) => b.classList.contains('counting'))), 'this phone no longer counts after closing');
    check(await badgeCount() === 2, 'the end total stays on the map');
    await page.click('.tab[data-id="10200072"]');
    await settle(800);
    await focus(FIELD.x, FIELD.y, 0.5, { x: 195, y: 420 });
    await tapWorld(FIELD.x, FIELD.y);
    await page.waitForTimeout(300);
    await page.click('#sheetAnimalsBtn');
    check(/Je bekijkt/.test(await text('#countersFor')), 'a closed count can still be looked at');
    check(!(await page.isVisible('.stepper[data-field="hazen"] button[data-d="1"]')), 'nobody counts in a closed count');
    await page.click('#sheetClose');
    await page.waitForTimeout(300);

    // ---------- account, and the other roles ----------
    await page.click('#fabAccount');
    check(await text('#accountName') === USERS.bewerker.member.name, 'account panel shows the name');
    check(await text('#accountRole') === 'Bewerker', 'account panel shows the role');
    check(!(await page.isVisible('#exportBtn')), 'no backup button for a bewerker');
    await shot('account');
    await page.click('#fabAccount');
    await signOut();
    check(!(await page.isVisible('#syncStatus')), 'no data after signing out');
    await shot('afgemeld');

    // AUTH-05: a lid can read and write notes, but not count, place pins or draw.
    await signIn(USERS.lid);
    await waitForText('#syncStatus', /Verbonden/);
    check(await text('#accountEmail') === 'lid_test', 'signed in with a user name, shown by that name (AUTH-06)');
    check(!(await page.isVisible('#fabPin')) && !(await page.isVisible('#fabDraw')), 'no pin and draw buttons for a lid');
    await page.click('.tab[data-id="10200072"]');
    await settle(800);
    await focus(FIELD.x, FIELD.y, 0.5, { x: 195, y: 420 });
    await tapWorld(FIELD.x, FIELD.y);
    await page.waitForTimeout(300);
    check(!(await page.isVisible('#sheetDrawBtn')), 'no draw button in the field panel for a lid');
    check(await page.isDisabled('#traqueInput') && await page.inputValue('#traqueInput') === '2B', 'a lid sees the traque code but cannot change it');
    await page.click('#sheetAnimalsBtn');
    check(/Kies een telling/.test(await text('#countersNoneText')), 'a lid is told to pick a count to look at');
    check(await page.isVisible('#editHint'), 'a lid sees why counting is not possible');
    await page.click('#fieldNotes');
    await page.fill('#fieldNotes', 'Testveld, maïs geoogst. Gezien door een lid.');
    await page.click('#sheetClose');
    await page.waitForTimeout(800);
    await shot('lid');
    // A lid looks at counts, but does not start, resume or close one.
    await page.click('#countsToggle');
    check(!(await page.isVisible('#newCountBtn')), 'a lid cannot start a count');
    check((await page.$$('#countsList .count-actions button:not(.count-print)')).length === 0, 'a lid cannot resume, close or open a count');
    check((await page.$$('#countsList .count-print')).length >= 2, 'a lid can print every count');
    await page.click('#countsList .count-row[data-status="closed"] .count-main');
    await page.waitForTimeout(300);
    await tapWorld(FIELD.x, FIELD.y);
    await page.waitForTimeout(300);
    await page.click('#sheetAnimalsBtn');
    check(await text('.stepper[data-field="hazen"] .val') === '3', 'a lid sees the counts');
    check(!(await page.isVisible('.stepper[data-field="hazen"] button[data-d="1"]')), 'no counter buttons for a lid');
    await page.click('#sheetClose');
    await page.waitForTimeout(300);

    // PRT-01: anyone, a lid too, picks whole days, traques or single fields to print.
    await page.click('#printToggle');
    check(await page.isVisible('#printBar') && !(await page.isVisible('#countsToggle')), 'choosing what to print hides the other map buttons');
    check(/tik de velden aan/.test(await text('#printBarHint')) && await page.isDisabled('#printNext'), 'nothing chosen yet, no pages yet');
    const chipRows = await page.$$eval('#printChips .print-day', (all) => all.map((r) => [...r.querySelectorAll('.print-chip')].map((c) => c.textContent).join('+')));
    check(chipRows.join() === 'Dag 1+1,Dag 2+2B', 'the traques to print per day: ' + chipRows);
    await page.click('.print-chip.day[data-day="1"]');
    await waitForText('#printBarHint', /^2 velden gekozen/);
    check(await page.getAttribute('.print-chip[data-traque="1"]', 'aria-pressed') === 'true', 'a whole day is chosen with one tap');
    await page.click('.print-chip.day[data-day="1"]');
    await waitForText('#printBarHint', /tik de velden aan/);
    await page.click('.print-chip[data-traque="2B"]');
    await waitForText('#printBarHint', /^1 veld gekozen/);
    await page.click('.print-chip[data-traque="1"]');
    await waitForText('#printBarHint', /^3 velden gekozen/);
    check(await page.getAttribute('.print-chip[data-traque="1"]', 'aria-pressed') === 'true', 'a whole traque is chosen with one tap');
    await page.waitForTimeout(700);
    await focus(FIELD.x, FIELD.y, 0.5, { x: 195, y: 330 });
    await tapWorld(FIELD.x, FIELD.y);
    await waitForText('#printBarHint', /^2 velden gekozen/);
    check(!(await sheetOpen()), 'a tap while choosing does not open the field panel');
    check(await page.getAttribute('.print-chip[data-traque="2B"]', 'aria-pressed') === 'false', 'a field taken out of its traque');
    await tapWorld(FIELD.x, FIELD.y);
    await waitForText('#printBarHint', /^3 velden gekozen/);
    check(await page.$eval('.field-shape[data-id="' + FIELD.id + '"]', (p) => p.classList.contains('print-pick')), 'a chosen field stands out on the map');
    await shot('afdrukken-kiezen');

    // PRT-02, PRT-03: an overview of all chosen traques, then one page per traque.
    await page.click('#printNext');
    await page.waitForSelector('#printView .print-map', { timeout: 8000 });
    await page.waitForTimeout(800);
    const sheets = await page.$$eval('.print-sheet', (all) => all.map((x) => (x.dataset.traque || '') + ':' + x.className.replace('print-sheet ', '')));
    check(sheets.length === 3 && /print-map-sheet/.test(sheets[0]) && /^1:.*print-traque-sheet/.test(sheets[1]) && /^2B:.*print-traque-sheet/.test(sheets[2]),
      'an overview, then traque 1 and traque 2B: ' + sheets.join(' | '));
    check(await page.$$eval('.print-map', (m) => m.length) === 3 && await page.$('.print-map image') !== null, 'every page has a map with the aerial photo');
    const codes = await page.$$eval('.print-map-sheet .print-number', (all) => all.map((n) => n.dataset.traque).sort());
    check(codes.join() === '1,2B', 'the codes of the chosen traques on the overview: ' + codes);
    check(await page.$('.print-map-sheet .traque-ring[data-traque="1"] mask') !== null, 'the line around the traque on paper too');
    check(await page.$('.print-map-sheet .print-field-label') === null, 'no field numbers on the overview');
    const labels = await page.$$eval('.print-traque-sheet[data-traque="1"] .print-field-label', (all) => all.map((n) => n.dataset.label).sort());
    check(labels.join() === '1,2', 'the fields of traque 1 numbered on its page: ' + labels);
    check(await page.$('.print-traque-sheet[data-traque="2B"] .print-field-label') === null, 'a traque of one field needs no number');
    check(await text('.print-traque-sheet[data-traque="2B"] .print-title') === 'Traque 2B', 'the page of a traque has its code as title');
    check(await page.$$eval('.print-arrow', (a) => a.length) >= 1 && await page.$$eval('.print-dot', (a) => a.length) >= 1, 'arrows and dots on the printed map');
    check(await page.$$eval('.print-pin', (a) => a.length) >= 1, 'pins on the printed map');
    check(await page.$$eval('.print-traque-sheet tbody tr', (r) => r.length) === 3, 'one row per chosen field');
    check(/Gezien door een lid/.test(await text('.print-traque-sheet tr[data-id="' + FIELD.id + '"] .print-notes')), 'the description of the field is printed');
    const columns = await page.$$eval('.print-traque-sheet[data-traque="2B"] th', (all) => all.map((t) => t.textContent));
    check(columns.slice(0, 2).join() === 'Veld,Beschrijving' && !columns.some((c) => /Gewas|Opp|Jachtgebied/.test(c)), 'no crop, area or hunting ground: ' + columns);
    check(/maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag/.test(await text('.print-map-sheet .print-date')), 'the date with its weekday');
    const overflowing = await page.$$eval('.print-sheet', (all) => all.filter((s) => s.scrollHeight > s.clientHeight + 1).length);
    check(overflowing === 0, 'nothing runs off a page: ' + overflowing);
    await shot('afdrukken-voorbeeld');
    // The count on the map is printed along; it can be left out.
    check(await page.inputValue('#printCountSel') !== '' && await page.$$eval('.print-badge', (b) => b.length) >= 1, 'the count on the map is printed along');
    await page.selectOption('#printCountSel', '');
    await page.waitForTimeout(500);
    check(await page.$('.print-badge') === null && await page.$('.print-fields th.print-num') === null, 'printing without the count');
    await page.fill('#printTitle', 'Jachtdag 13 december');
    await page.press('#printTitle', 'Tab');
    await page.waitForTimeout(500);
    check(await text('.print-map-sheet .print-title') === 'Jachtdag 13 december', 'own title on the printed page');
    // The browser's print window, with the title and date as the name of the pdf.
    await page.evaluate(() => { window.print = () => { globalThis.__printedAs = document.title; }; });
    await page.click('#printGo');
    await page.waitForFunction(() => globalThis.__printedAs, null, { timeout: 20000 }).catch(() => {});
    const printedAs = await page.evaluate(() => globalThis.__printedAs);
    check(/^Jachtdag 13 december \d{2}-\d{2}-\d{4}$/.test(printedAs || ''), 'pdf named after title and date: ' + printedAs);
    await page.waitForTimeout(1200);
    check(await page.title() === 'Jacht Het Visputje', 'the page title is back after printing');
    // On paper: one A4 page per sheet, without the buttons.
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    fs.writeFileSync(path.join(outDir, 'afdruk.pdf'), pdf);
    const pdfPages = (pdf.toString('latin1').match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
    check(pdfPages === sheets.length, 'pdf has ' + pdfPages + ' pages for ' + sheets.length + ' sheets');
    await page.click('#printBack');
    check(await page.isVisible('#printBar') && await page.isHidden('#printView'), 'back to choosing, the choice kept');
    await page.click('#printCancel');
    check(await page.$('.field-shape.print-pick') === null && await page.isVisible('#countsToggle'), 'cancel clears the choice and brings back the map buttons');
    await tapWorld(FIELD.x, FIELD.y);
    check(await sheetOpen(), 'after printing a tap opens the field panel again');
    check(!(await page.isVisible('#splitBtn')), 'a lid cannot split a field');
    await page.click('#sheetClose');
    await page.waitForTimeout(300);

    // CNT-11: a count printed on one sheet: the map of the counted area, totals, a row per field.
    await page.click('#countsToggle');
    await page.click('#countsList .count-row[data-status="closed"] .count-print');
    await page.waitForSelector('#printView .print-count-sheet');
    await page.waitForTimeout(800);
    check((await page.$$('#printView .print-count-sheet')).length === 1 && (await page.$$('#printView .print-sheet')).length === 1, 'a count is printed on one sheet');
    check(await page.$$eval('.print-count-sheet tbody tr', (r) => r.length) === 1, 'one row per counted field');
    check(/3/.test(await text('.print-count-totals')), 'the totals of the count on the sheet: ' + await text('.print-count-totals'));
    check(!(await page.isVisible('#printDate')), 'no date or count to choose for a count');
    await shot('telling-afdrukken');
    await page.click('#printBack');
    await page.waitForTimeout(400);
    check(await page.isHidden('#printView') && await page.isHidden('#printBar'), 'back from a count goes straight to the map');
    await signOut();

    // DAT-02: the beheerder makes a backup, with the data straight from the server.
    await signIn(USERS.beheerder);
    await waitForText('#syncStatus', /Verbonden/);
    await page.click('#fabAccount');
    check(await page.isVisible('#exportBtn'), 'a beheerder sees the backup button');
    // Without a connection: a clear message instead of an incomplete backup.
    offlineOnPurpose = true;
    await context.setOffline(true);
    await page.click('#exportBtn');
    await waitForText('#exportInfo', /alleen met verbinding/);
    await context.setOffline(false);
    await waitForText('#syncStatus', /Verbonden/, 15000);
    offlineOnPurpose = false;
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
    check(/^visputje-\d{4}-\d{2}-\d{2}-\d{6}\.json$/.test(download.suggestedFilename()), 'backup file name ' + download.suggestedFilename());
    const backupFile = path.join(outDir, 'backup.json');
    await download.saveAs(backupFile);
    checkBackup(JSON.parse(fs.readFileSync(backupFile, 'utf8')), problems);
    await waitForText('#exportInfo', /^Gedownload: .*3 leden\./);
    await shot('back-up');
    // On a phone a second tap hands the file to the share sheet (for example Google Drive).
    await page.evaluate(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: true } : real(q));
      navigator.canShare = () => true;
      navigator.share = async ({ files }) => { globalThis.__sharedFile = { name: files[0].name, size: files[0].size }; };
    });
    await page.click('#exportBtn');
    await waitForText('#exportBtn', /Back-up bewaren/);
    await page.click('#exportBtn');
    await waitForText('#exportInfo', /^Doorgegeven: /);
    const shared = await page.evaluate(() => globalThis.__sharedFile);
    check(shared && /^visputje-.*\.json$/.test(shared.name) && shared.size > 200, 'phone hands the backup to the share sheet');
    await page.click('#fabAccount');
    // A count closed by mistake: only the beheerder opens it again.
    await page.click('#countsToggle');
    await page.click('#countsList .count-row[data-status="closed"] .count-reopen');
    await page.waitForSelector('#countsList .count-row[data-status="open"] .count-resume');
    check(true, 'an opened count can be counted in again');
    await shot('opnieuw-open');
    await page.click('#countsList .count-row[data-status="open"] .count-close');
    await page.click('#countSummaryConfirm');
    await waitForText('#countSummaryTitle', /afgesloten/i);
    await page.click('#countSummaryConfirm');

    // CNT-13: the beheerder turns the old count without a date into the count of September
    // 2026, after the backup above: hazen were traque numbers, fazanten were hazen.
    await page.click('#fabAccount');
    check(await page.isVisible('#legacyFixBtn'), 'a beheerder can turn the old count into a count with a date');
    await page.click('#legacyFixBtn');
    await page.waitForSelector('#legacyFix:not([hidden])');
    const fixRows = await page.$$eval('#legacyFixRows tr', (rows) => rows.map((r) => [...r.children].map((c) => c.textContent).join('|')));
    check(fixRows.join() === 'v11|2 / 0 / 0|0 / 0 / 0|2B (blijft)', 'the preview shows every change before anything is written: ' + fixRows);
    check(/Telling september 2026" van 01\/09\/2026/.test(await text('#legacyFixWhat')), 'the preview names the new count and its date');
    check(/1 veld heeft al een andere traque en houdt die/.test(await text('#legacyFixTraques')) && await page.isVisible('#legacyFixReplace'), 'a traque a field already has is kept, unless chosen otherwise');
    check(await page.isHidden('#legacyFixBackup') && !(await page.isDisabled('#legacyFixGo')), 'after a backup the old count can be turned');
    await shot('oude-telling-omzetten');
    await page.click('#legacyFixGo');
    await waitForText('#toast', /Omgezet/);
    await page.waitForTimeout(500);
    check(await page.isHidden('#legacyFix'), 'the window closes once it is done');
    await page.click('#countsToggle');
    const afterFix = await page.$$eval('#countsList .count-row', (rows) => rows.map((r) => r.dataset.status + ':' + r.querySelector('.count-name').textContent));
    check(afterFix.join() === 'closed:Voorjaarstelling,closed:Telling september 2026', 'the old count is gone, the count of September 2026 is there: ' + afterFix);
    await page.click('#fabAccount');
    check(await page.isHidden('#legacyFixBtn'), 'no button to turn the old count once it is done');
    await page.click('#fabAccount');
    await signOut();

    // AUTH-04: an account without membership sees nothing.
    await signIn(USERS.nieuw);
    await waitForText('#authMessageText', /niet geactiveerd/);
    await shot('niet-geactiveerd');
    await page.click('#authMessageSignOut');
    await page.waitForSelector('#authForm', { state: 'visible', timeout: 15000 });
  }

  // ---------- final database content ----------
  let db;
  if (emulator) db = await emulatorDump();
  else db = await page.evaluate(() => globalThis.__fakeDb.dump());
  fs.writeFileSync(path.join(outDir, 'final-db.json'), JSON.stringify(db, null, 2));
  if (!denied) checkFinalDb(db, problems);

  fs.writeFileSync(path.join(outDir, 'problems.txt'), problems.join('\n'));
  console.log('mode:', emulator ? 'emulator ' + emulator : (denied ? 'fake, denied' : 'fake'), '| steps:', step, '| problems:', problems.length);
  if (problems.length) console.log(problems.map((p) => '  - ' + p).join('\n'));

  await browser.close();
  server.close();
  process.exitCode = problems.length ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exit(1); });

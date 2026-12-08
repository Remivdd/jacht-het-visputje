// Browser walkthrough of the main user flows, against the fake Firestore.
// Takes a screenshot after each step and saves every write the app attempted.
// Used to check that a refactor changes nothing visible (compare two runs).
//
// Usage: node tests/e2e/scenario.cjs <app folder> <output folder> [--no-fonts] [--google-fonts] [--denied]
// Needs Playwright with Chromium (require('playwright')).

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [, , appDirArg, outDirArg, ...flags] = process.argv;
if (!appDirArg || !outDirArg) {
  console.error('Usage: node tests/e2e/scenario.cjs <app folder> <output folder> [--no-fonts] [--google-fonts] [--denied]');
  process.exit(2);
}
const appDir = path.resolve(appDirArg);
const outDir = path.resolve(outDirArg);
const noFonts = flags.includes('--no-fonts');
// Allow Google Fonts, to compare with versions that still load fonts from Google.
const googleFonts = flags.includes('--google-fonts');
const denied = flags.includes('--denied');
const fakeDir = __dirname;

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

// Test data: one counted field, one pin, an arrow, a dot and a pond note.
const FIELD = { id: 'v11', x: 6170, y: 8579 };
const SEED = {
  fields: { v11: { hazen: 2, patrijzen: 1, fazanten: 0, notes: 'Testveld' } },
  pins: { p1: { type: 'hoogzit', desc: 'Hoogzit noord', x: FIELD.x + 160, y: FIELD.y - 120, createdAt: '2026-09-20T10:00:00.000Z' } },
  drawings: {
    d1: { type: 'arrow', points: [{ x: FIELD.x - 300, y: FIELD.y + 200 }, { x: FIELD.x - 80, y: FIELD.y + 60 }], color: '#2563eb', createdAt: '2026-09-20T10:00:00.000Z' },
    d2: { type: 'dot', points: [{ x: FIELD.x + 220, y: FIELD.y + 160 }], color: '#16a34a', createdAt: '2026-09-20T10:00:00.000Z' },
  },
  water: { w1: { notes: 'Vijver aan de hoeve' } },
};
const POND = { id: 'w1', x: 6015, y: 9925 };

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const server = await serve(appDir);
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

  await page.addInitScript(([seed, isDenied]) => {
    globalThis.__FAKE_SEED = seed;
    globalThis.__FAKE_DENIED = isDenied;
  }, [SEED, denied]);
  await page.route('https://www.gstatic.com/firebasejs/**', (route) => {
    const name = route.request().url().endsWith('firebase-app.js') ? 'fake-firebase-app.js' : 'fake-firebase-firestore.js';
    route.fulfill({ path: path.join(fakeDir, name), contentType: 'text/javascript' });
  });
  if (!googleFonts) {
    await page.route('https://fonts.googleapis.com/**', (r) => r.abort());
    await page.route('https://fonts.gstatic.com/**', (r) => r.abort());
  }
  if (noFonts) await page.route('**/*.woff2', (r) => r.abort());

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
  async function tapWorld(wx, wy) {
    const p = await toScreen(wx, wy);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(150);
  }
  async function settle(ms) {
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(ms);
  }

  await page.goto(base);
  // Large aerial tiles keep decoding after the network is idle: give them time.
  await settle(2000);
  await shot('start');

  await page.click('.tab[data-id="10200072"]');
  await settle(2000);
  await shot('jachtgebied');

  await focus(FIELD.x, FIELD.y, 0.5, { x: 195, y: 420 });
  await settle(300);
  await shot('ingezoomd');

  await tapWorld(FIELD.x, FIELD.y);
  await page.waitForTimeout(300);
  await shot('veldpaneel');

  await page.click('#sheetAnimalsBtn');
  await shot('telling-vergrendeld');

  // On a phone the open field panel covers the lock button: close it first.
  await page.click('#sheetClose');
  await page.waitForTimeout(300);
  await page.click('#fabLock');
  await page.fill('#lockInput', '0000');
  await page.click('#lockOk');
  await shot('foute-code');
  await page.fill('#lockInput', '1379');
  await page.click('#lockOk');
  await page.waitForTimeout(2500);
  await shot('ontgrendeld');
  await tapWorld(FIELD.x, FIELD.y);
  await page.waitForTimeout(300);
  await page.click('#sheetAnimalsBtn');

  await page.click('.stepper[data-field="hazen"] button[data-d="1"]');
  await page.click('.stepper[data-field="fazanten"] button[data-d="1"]');
  await page.click('.stepper[data-field="patrijzen"] button[data-d="-1"]');
  await page.click('.stepper[data-field="patrijzen"] button[data-d="-1"]');
  await page.waitForTimeout(300);
  await shot('geteld');

  await page.fill('#fieldNotes', 'Testveld, maïs geoogst');
  await page.waitForTimeout(800);
  await page.click('#sheetClose');
  await page.waitForTimeout(400);
  await shot('paneel-dicht');

  await page.click('#fabPin');
  await page.waitForTimeout(2500);
  await tapWorld(FIELD.x - 200, FIELD.y - 200);
  await page.click('.icon-choice[data-icon="gevaar"]');
  await page.fill('#newPinDesc', 'Prikkeldraad <laag>');
  await shot('nieuwe-pin');
  await page.click('#newPinSave');
  await page.waitForTimeout(2500);
  await shot('pin-geplaatst');

  await page.click('#fabDraw');
  await page.click('.swatch[data-color="#eab308"]');
  await page.click('#optArrow');
  await tapWorld(FIELD.x - 150, FIELD.y + 100);
  await page.waitForTimeout(2500);
  await shot('pijl-begin');
  await tapWorld(FIELD.x + 150, FIELD.y - 50);
  await page.click('#optDot');
  await tapWorld(FIELD.x - 250, FIELD.y - 20);
  await page.click('#closeDraw');
  await page.waitForTimeout(300);
  await shot('getekend');

  await tapWorld(SEED.pins.p1.x, SEED.pins.p1.y);
  await shot('pin-popover');
  await page.click('#pinEditBtn');
  await page.waitForTimeout(200);
  if (await page.isVisible('#editPinDesc')) {
    await page.fill('#editPinDesc', 'Hoogzit noord, ladder los');
    await page.click('#editPinSave');
    await page.waitForTimeout(300);
  } else {
    problems.push('flow: pin edit popover closes immediately after "Bewerken"');
  }
  await tapWorld(SEED.pins.p1.x, SEED.pins.p1.y);
  await shot('pin-bewerkt');
  await page.click('#pinDelBtn');
  await page.waitForTimeout(300);
  await shot('pin-verwijderd');

  await tapWorld(SEED.drawings.d2.points[0].x, SEED.drawings.d2.points[0].y);
  await shot('tekening-popover');
  await page.click('#popover .del');
  await page.waitForTimeout(300);

  await page.click('#fabLock');
  await page.waitForTimeout(2500);
  await page.click('#zoomFit');
  await settle(300);
  await focus(POND.x, POND.y, 2, { x: 195, y: 420 });
  await settle(300);
  await tapWorld(POND.x, POND.y);
  await shot('vijver');
  await page.fill('#waterNoteInput', 'Vijver aan de hoeve, 2 m diep');
  await page.click('#waterNoteSave');
  await page.waitForTimeout(400);

  await page.click('#infoToggle');
  await shot('legende');

  const writes = await page.evaluate(() => globalThis.__fakeDb.writes.map((w) => {
    const data = w.data ? { ...w.data } : w.data;
    if (data) { delete data.createdAt; delete data.updatedAt; }
    return { ...w, data };
  }));
  fs.writeFileSync(path.join(outDir, 'writes.json'), JSON.stringify(writes, null, 2));
  fs.writeFileSync(path.join(outDir, 'problems.txt'), problems.join('\n'));
  console.log('steps:', step, '| writes:', writes.length, '| problems:', problems.length);
  if (problems.length) console.log(problems.join('\n'));

  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });

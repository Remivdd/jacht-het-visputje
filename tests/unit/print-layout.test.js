import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MM, PAGE_EDGE, HEAD_MM, FOOT_MM, mapBoxMm, chooseLayout, fitLayout, metresPerPixel, scaleBar, overlaps,
  printGroups, dayAndDate, pdfTitle,
} from '../../js/print-layout.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, a + ' is not ' + b);

test('PRT_02_printLayout_TheMapFillsTheSheetBelowTheTitle', () => {
  const l = mapBoxMm('landscape');
  assert.deepEqual(l, { w: 297 - 2 * PAGE_EDGE, h: 210 - 2 * PAGE_EDGE - HEAD_MM - FOOT_MM });
  const p = mapBoxMm('portrait');
  assert.deepEqual(p, { w: 210 - 2 * PAGE_EDGE, h: 297 - 2 * PAGE_EDGE - HEAD_MM - FOOT_MM });
});

test('PRT_02_printLayout_WideFieldsPrintAcrossTallFieldsUpright', () => {
  const wide = chooseLayout({ x: 1000, y: 1000, w: 3000, h: 800 });
  assert.equal(wide.orientation, 'landscape');
  const tall = chooseLayout({ x: 1000, y: 1000, w: 800, h: 3000 });
  assert.equal(tall.orientation, 'portrait');
});

test('PRT_02_printLayout_TheCropHasTheShapeOfTheMapAndHoldsTheFields', () => {
  const bounds = { x: 5000, y: 7000, w: 1200, h: 900 };
  const { box, crop, scale } = chooseLayout(bounds);
  // Same shape as the map on paper, at the scale given.
  close(crop.w * scale, box.w * MM);
  close(crop.h * scale, box.h * MM);
  // The chosen fields lie inside, with a margin, and in the middle.
  assert.ok(crop.x < bounds.x - 50 && crop.y < bounds.y - 50);
  assert.ok(crop.x + crop.w > bounds.x + bounds.w + 50 && crop.y + crop.h > bounds.y + bounds.h + 50);
  close(crop.x + crop.w / 2, bounds.x + bounds.w / 2);
  close(crop.y + crop.h / 2, bounds.y + bounds.h / 2);
});

test('PRT_02_printLayout_OneMapPixelIsAboutSixtyCentimetres', () => {
  const world = { w: 17595, h: 17471, bbox: { latMin: 50.77, lonMin: 2.9801, latMax: 50.86416, lonMax: 3.1302 } };
  const m = metresPerPixel(world);
  assert.ok(m > 0.59 && m < 0.61, String(m));
});

test('PRT_02_printLayout_TheScaleBarHasARoundLength', () => {
  // 0.6 m per map pixel, 0.5 CSS pixels per map pixel: 1 mm on paper is about 4.5 m.
  const bar = scaleBar(0.6, 0.5, 35);
  assert.equal(bar.metres, 100);
  assert.equal(bar.label, '100 m');
  assert.ok(bar.mm > 20 && bar.mm <= 35, String(bar.mm));
  const far = scaleBar(0.6, 0.05, 35);
  assert.equal(far.label, '1 km');
  assert.ok(far.mm <= 35);
});

test('PRT_02_printLayout_OnlyTilesInThePrintedPartAreLoaded', () => {
  const crop = { x: 100, y: 100, w: 200, h: 200 };
  assert.equal(overlaps(crop, { x: 250, y: 250, w: 100, h: 100 }), true);
  assert.equal(overlaps(crop, { x: 300, y: 100, w: 100, h: 100 }), false);
  assert.equal(overlaps(crop, { x: 0, y: 0, w: 99, h: 1000 }), false);
});

test('PRT_03_printLayout_TheMapOfATraqueFillsTheRoomLeft', () => {
  const bounds = { x: 2000, y: 3000, w: 400, h: 400 };
  // The same fields in a wide and in a low box: the crop takes the shape of the box.
  for (const box of [{ w: 277, h: 150 }, { w: 190, h: 95 }]) {
    const { crop, scale } = fitLayout(bounds, box);
    close(crop.w * scale, box.w * MM);
    close(crop.h * scale, box.h * MM);
    assert.ok(crop.x < bounds.x && crop.y < bounds.y, 'a margin around the fields');
    assert.ok(crop.x + crop.w > bounds.x + bounds.w && crop.y + crop.h > bounds.y + bounds.h);
    close(crop.x + crop.w / 2, bounds.x + bounds.w / 2);
  }
  // A smaller box shows the fields smaller.
  assert.ok(fitLayout(bounds, { w: 190, h: 95 }).scale < fitLayout(bounds, { w: 277, h: 150 }).scale);
});

test('PRT_03_printLayout_ChosenFieldsAreGroupedPerTraqueAndNumbered', () => {
  const fields = [
    { id: 'v1', pts: '0,0 10,0 10,10 0,10', cx: 5, cy: 50, gewas: 'Maïs', territory: 't1' },
    { id: 'v2', pts: '0,0 20,0 20,20 0,20', cx: 5, cy: 10, gewas: 'Gras', territory: 't1' },
    { id: 'v3', pts: '0,0 10,0 10,10 0,10', cx: 5, cy: 5, gewas: '', territory: 't2' },
    { id: 'v4', pts: '0,0 10,0 10,10 0,10', cx: 9, cy: 9, gewas: 'Bieten', territory: 't2' },
    { id: 'v5', pts: '0,0 10,0 10,10 0,10', cx: 1, cy: 1 },
    { id: 'v6', pts: '0,0 10,0 10,10 0,10', cx: 1, cy: 1 },
    { id: 'v7', pts: '0,0 10,0 10,10 0,10', cx: 1, cy: 70 },
  ];
  const data = {
    v1: { traque: '2A', notes: 'Langs de beek' }, v2: { traque: '2A' }, v3: { traque: '1B' }, v5: { traque: '2A' },
    v6: { notes: 42 }, v7: { traque: 1 },
  };
  const groups = printGroups(fields, data, ['v1', 'v2', 'v3', 'v4', 'v6', 'v7']);
  // Day by day, letter by letter, fields without a traque last; v5 was not chosen.
  assert.deepEqual(groups.map((g) => [g.code, g.day, g.color]), [
    ['1', 1, '#dc2626'], ['1B', 1, '#2563eb'], ['2A', 2, '#dc2626'], [null, null, null],
  ]);
  // North to south within a traque, numbered on its own page.
  assert.deepEqual(groups[2].fields.map((f) => [f.id, f.label]), [['v2', '1'], ['v1', '2']]);
  assert.equal(groups[2].fields[0].pts, fields[1].pts, 'the shape goes along, for the map');
  assert.deepEqual(groups[1].fields.map((f) => f.label), ['1']);
  assert.deepEqual(groups[3].fields.map((f) => [f.id, f.label]), [['v6', '1'], ['v4', '2']]);
  assert.equal(groups[2].fields[1].notes, 'Langs de beek');
  assert.equal(groups[3].fields[0].notes, '', 'notes that are not text are left out');
  // No crop, hunting ground or area on the pages.
  assert.deepEqual(Object.keys(groups[2].fields[0]).sort(), ['countId', 'cx', 'cy', 'fieldId', 'id', 'label', 'notes', 'part', 'pts']);
  assert.deepEqual(printGroups(fields, data, []), []);
});

test('TRQ_06_printLayout_EachPartOfASplitFieldIsPrintedInItsOwnTraque', () => {
  const fields = [
    { id: 'v1', pts: '0,0 100,0 100,40 0,40', cx: 50, cy: 20 },
    { id: 'v2', pts: '0,100 10,100 10,110 0,110', cx: 5, cy: 105 },
  ];
  const data = {
    v1: { traque: '1A', traque2: '1B', cut: [{ x: 70, y: -10 }, { x: 70, y: 50 }], notes: 'Beek' },
    v2: { traque: '1B' },
  };
  const groups = printGroups(fields, data, ['v1#1', 'v1#2', 'v2']);
  assert.deepEqual(groups.map((g) => [g.code, g.fields.map((f) => [f.id, f.label, f.countId])]), [
    ['1A', [['v1#1', '1', 'v1']]],
    // The counts of v1 go with its first part only, so they are not added up twice.
    ['1B', [['v1#2', '1', null], ['v2', '2', 'v2']]],
  ]);
  assert.equal(groups[1].fields[0].notes, 'Beek');
  assert.equal(groups[1].fields[0].cx, 85);
  // Only part 2 chosen.
  assert.deepEqual(printGroups(fields, data, ['v1#2']).map((g) => [g.code, g.fields.map((f) => f.countId)]), [['1B', ['v1']]]);
  // A field chosen whole and split afterwards: both parts.
  assert.deepEqual(printGroups(fields, data, ['v1']).map((g) => g.fields.map((f) => f.id)), [['v1#1'], ['v1#2']]);
});

test('PRT_02_printLayout_TheDateWithItsWeekday', () => {
  assert.equal(dayAndDate('2026-12-09'), 'woensdag 09/12/2026');
  assert.equal(dayAndDate('2026-12-13'), 'zondag 13/12/2026');
  assert.equal(dayAndDate('gisteren'), 'gisteren');
});

test('PRT_01_printLayout_ThePdfIsNamedAfterTheTitleAndTheDate', () => {
  assert.equal(pdfTitle('Jachtdag', '2026-12-09'), 'Jachtdag 09-12-2026');
  assert.equal(pdfTitle('  Traque 1/2: hazen  ', '2026-12-09'), 'Traque 1 2 hazen 09-12-2026');
  assert.equal(pdfTitle('', ''), 'Jachtdag');
});

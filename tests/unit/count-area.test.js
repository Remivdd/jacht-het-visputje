import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convexHull, countedAreas, areaHectares, countedHectares, AREA_REACH, AREA_MARGIN } from '../../js/count-area.js';
import { TEXT } from '../../js/texts.js';

const square = (id, x, y, size = 100) => ({ id, pts: [x, y, x + size, y, x + size, y + size, x, y + size].reduce((a, v, i) => a + (i % 2 ? ',' : (i ? ' ' : '')) + v, '') });

test('CNT_10_countArea_TheHullHoldsAllPoints', () => {
  const hull = convexHull([[0, 0], [10, 0], [10, 10], [0, 10], [5, 5], [5, 0]]);
  assert.deepEqual(hull.map(String).sort(), ['0,0', '0,10', '10,0', '10,10']);
  assert.deepEqual(convexHull([[1, 1]]), [[1, 1]]);
});

test('CNT_10_countArea_FieldsInBetweenLieInsideTheOutline', () => {
  assert.equal(square('a', 0, 0).pts, '0,0 100,0 100,100 0,100');
  // a and c counted, b lies between them and was not counted.
  const fields = [square('a', 0, 0), square('b', 150, 0), square('c', 300, 0)];
  const entries = { a: { hazen: 2 }, c: { hazen: 0, patrijzen: 1 } };
  const [area, ...rest] = countedAreas(fields, entries);
  assert.equal(rest.length, 0);
  assert.deepEqual(area.fieldIds, ['a', 'c']);
  const xs = area.outline.map((p) => p[0]);
  const ys = area.outline.map((p) => p[1]);
  assert.ok(Math.min(...xs) <= -AREA_MARGIN + 0.01 && Math.max(...xs) >= 400 + AREA_MARGIN - 0.01, 'outline a margin outside a and c');
  assert.ok(Math.min(...ys) <= -AREA_MARGIN + 0.01 && Math.max(...ys) >= 100 + AREA_MARGIN - 0.01);
  // The top of the outline, for the label.
  assert.ok(Math.abs(area.top.y + AREA_MARGIN) < 0.01);
  // Totals over the area; a field where nothing was seen still counts as counted.
  assert.deepEqual(area.totals, { hazen: 2, patrijzen: 1, fazanten: 0 });
});

test('CNT_10_countArea_CountsFarApartGetTheirOwnOutline', () => {
  const far = 100 + AREA_REACH + 50;
  const fields = [square('a', 0, 0), square('b', 120, 0), square('c', far + 100, 0)];
  const areas = countedAreas(fields, { a: { hazen: 1 }, b: { hazen: 1 }, c: { fazanten: 3 } });
  assert.deepEqual(areas.map((a) => a.fieldIds), [['a', 'b'], ['c']]);
  assert.deepEqual(countedAreas(fields, {}), []);
});

test('CNT_12_countArea_TheCountedAreaInHectares', () => {
  // Three fields of 100 by 100 map pixels in a row; a and c counted, b in between not.
  // At 0.5 m per pixel a field is 50 by 50 m: 0.25 ha.
  const fields = [square('a', 0, 0), square('b', 150, 0), square('c', 300, 0), square('far', 2000, 0)];
  const entries = { a: { hazen: 2 }, c: { patrijzen: 1 } };
  const [area] = countedAreas(fields, entries);
  assert.equal(areaHectares(fields, area.outline, 0.5), 0.75, 'the field in between counts along, the far one not');
  // A field with its middle given, as on the map.
  const withMiddle = fields.map((f, i) => ({ ...f, cx: [50, 200, 350, 2050][i], cy: 50 }));
  assert.equal(areaHectares(withMiddle, area.outline, 0.5), 0.75);
  // Two areas far apart: added up.
  const two = countedAreas(fields, { ...entries, far: { hazen: 1 } });
  assert.equal(countedHectares(fields, two, 0.5), 1);
  assert.equal(countedHectares(fields, [], 0.5), 0);
  assert.equal(TEXT.hectares(63.249), '63,2 ha');
  assert.equal(TEXT.hectares(0.75), '0,8 ha');
  assert.equal(TEXT.countArea(12), 'gebied 12,0 ha');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isTraqueNumber, traqueOf, traqueColor, traqueTextColor, parseTraqueInput, polygonArea, traqueGroups, pointsOf, boundsOf, ringStrokeWidth, TRAQUE_GAP, TRAQUE_LINE,
} from '../../js/traques.js';
import { DRAW_COLORS } from '../../js/config.js';

test('TRQ_01_traques_NumbersRunFrom1To99', () => {
  for (const ok of [1, 2, 50, 99]) assert.equal(isTraqueNumber(ok), true, String(ok));
  for (const wrong of [0, 100, -1, 2.5, '3', null, undefined, NaN]) assert.equal(isTraqueNumber(wrong), false, String(wrong));
  assert.equal(traqueOf({ traque: 4 }), 4);
  assert.equal(traqueOf({ traque: null }), null);
  assert.equal(traqueOf({ hazen: 2 }), null);
  assert.equal(traqueOf(undefined), null);
});

test('TRQ_01_traques_TypedNumberIsCheckedBeforeSaving', () => {
  assert.equal(parseTraqueInput('3'), 3);
  assert.equal(parseTraqueInput(' 12 '), 12);
  assert.equal(parseTraqueInput(''), null);
  assert.equal(parseTraqueInput('   '), null);
  for (const wrong of ['0', '100', '2,5', '2.5', 'x', '-1', '1e1']) assert.equal(parseTraqueInput(wrong), undefined, wrong);
});

test('TRQ_02_traques_TakeTheFourDrawingColoursInOrder', () => {
  assert.deepEqual(DRAW_COLORS, ['#dc2626', '#2563eb', '#16a34a', '#eab308']);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(traqueColor), [...DRAW_COLORS, DRAW_COLORS[0], DRAW_COLORS[1]]);
  // Traques that follow each other never share a colour.
  for (let n = 1; n < 99; n++) assert.notEqual(traqueColor(n), traqueColor(n + 1));
  assert.equal(traqueColor(0), null);
  assert.equal(traqueTextColor('#eab308'), '#1c1917');
  assert.equal(traqueTextColor('#2563eb'), '#ffffff');
});

test('TRQ_02_traques_GroupFieldsAndLabelTheLargestOnce', () => {
  assert.equal(polygonArea('0,0 10,0 10,10 0,10'), 100);
  assert.equal(polygonArea('0,0 0,10 10,10 10,0'), 100);
  const fields = [
    { id: 'v1', pts: '0,0 10,0 10,10 0,10', cx: 5, cy: 5 },
    { id: 'v2', pts: '0,0 30,0 30,30 0,30', cx: 15, cy: 15 },
    { id: 'v3', pts: '0,0 5,0 5,5 0,5', cx: 2, cy: 2 },
    { id: 'v4', pts: '0,0 5,0 5,5 0,5', cx: 2, cy: 2 },
  ];
  const data = { v1: { traque: 2 }, v2: { traque: 2 }, v3: { traque: 1, hazen: 4 }, v4: { traque: null } };
  assert.deepEqual(traqueGroups(fields, data), [
    { number: 1, color: '#dc2626', fieldIds: ['v3'], label: { id: 'v3', x: 2, y: 2 } },
    { number: 2, color: '#2563eb', fieldIds: ['v1', 'v2'], label: { id: 'v2', x: 15, y: 15 } },
  ]);
  assert.deepEqual(traqueGroups(fields, {}), []);
});

test('TRQ_02_traques_TheLineLiesAFewMetresOutsideTheFields', () => {
  assert.deepEqual(pointsOf(' 0,0 10,0  10,5 '), [[0, 0], [10, 0], [10, 5]]);
  const fields = [{ pts: '0,0 10,0 10,10 0,10' }, { pts: '20,5 30,5 30,40' }];
  assert.deepEqual(boundsOf(fields), { x: 0, y: 0, w: 30, h: 40 });
  assert.deepEqual(boundsOf(fields, 5), { x: -5, y: -5, w: 40, h: 50 });
  assert.equal(boundsOf([]), null);
  // The cut-out reaches GAP outside the fields; the line is LINE screen pixels beyond it.
  assert.equal(ringStrokeWidth(1), 2 * (TRAQUE_GAP + TRAQUE_LINE));
  assert.equal(ringStrokeWidth(2), 2 * TRAQUE_GAP + TRAQUE_LINE);
  assert.ok(ringStrokeWidth(0.5) > ringStrokeWidth(1), 'zoomed out, the line takes more map pixels');
});

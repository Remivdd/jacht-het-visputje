import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isTraqueNumber, parseTraque, traqueOf, traqueDay, traqueColor, traqueTextColor, compareTraques, parseTraqueInput,
  polygonArea, traqueGroups, traqueDays, pointsOf, boundsOf, ringStrokeWidth, pointInPolygon, distanceToPolygon,
  drawingTraques, TRAQUE_GAP, TRAQUE_LINE, DRAWING_REACH,
} from '../../js/traques.js';
import { DRAW_COLORS } from '../../js/config.js';

const [RED, BLUE, GREEN, YELLOW] = ['#dc2626', '#2563eb', '#16a34a', '#eab308'];

test('TRQ_01_traques_ACodeIsADayAndALetter', () => {
  assert.deepEqual(parseTraque('1A'), { code: '1A', day: 1, letter: 'A' });
  assert.deepEqual(parseTraque('12C'), { code: '12C', day: 12, letter: 'C' });
  // A day alone, as stored before the letters, still counts.
  assert.deepEqual(parseTraque(4), { code: '4', day: 4, letter: '' });
  for (const wrong of ['0A', '1a', 'A1', '1AB', '100A', ' 1A', '', null, 0, 100, 2.5]) {
    assert.equal(parseTraque(wrong), null, String(wrong));
  }
  for (const ok of [1, 2, 50, 99]) assert.equal(isTraqueNumber(ok), true, String(ok));
  for (const wrong of [0, 100, -1, 2.5, '3', null, undefined, NaN]) assert.equal(isTraqueNumber(wrong), false, String(wrong));
  assert.equal(traqueOf({ traque: '2B' }), '2B');
  assert.equal(traqueOf({ traque: 4 }), '4');
  // Text without a letter is not how a day alone is stored.
  assert.equal(traqueOf({ traque: '4' }), null);
  assert.equal(traqueOf({ traque: null }), null);
  assert.equal(traqueOf({ hazen: 2 }), null);
  assert.equal(traqueOf(undefined), null);
  assert.equal(traqueDay('10C'), 10);
  assert.equal(traqueDay('x'), null);
});

test('TRQ_01_traques_TypedCodeIsCheckedBeforeSaving', () => {
  assert.equal(parseTraqueInput('1A'), '1A');
  assert.equal(parseTraqueInput('1a'), '1A');
  assert.equal(parseTraqueInput(' 2 b '), '2B');
  assert.equal(parseTraqueInput('12c'), '12C');
  // A day alone is stored as a whole number, as before.
  assert.equal(parseTraqueInput('3'), 3);
  assert.equal(parseTraqueInput(' 12 '), 12);
  assert.equal(parseTraqueInput(''), null);
  assert.equal(parseTraqueInput('   '), null);
  for (const wrong of ['0', '100', '0A', '1AB', 'A1', '100A', '2,5', '2.5', 'x', '-1', '1e1', '1-A']) {
    assert.equal(parseTraqueInput(wrong), undefined, wrong);
  }
});

test('TRQ_02_traques_TheTraquesOfADayDifferInColour', () => {
  assert.deepEqual(DRAW_COLORS, [RED, BLUE, GREEN, YELLOW]);
  assert.deepEqual(['1A', '1B', '1C', '1D', '1E', '1F'].map(traqueColor), [RED, BLUE, GREEN, YELLOW, RED, BLUE]);
  // The letter decides, not the day: 2A is red like 1A.
  assert.equal(traqueColor('2A'), RED);
  assert.equal(traqueColor('7C'), GREEN);
  // A day without a letter keeps the colour it had.
  assert.deepEqual([1, 2, 3, 4, 5].map(traqueColor), [RED, BLUE, GREEN, YELLOW, RED]);
  assert.equal(traqueColor(0), null);
  assert.equal(traqueColor('1a'), null);
  assert.equal(traqueTextColor(YELLOW), '#1c1917');
  assert.equal(traqueTextColor(BLUE), '#ffffff');
});

test('TRQ_02_traques_SortedDayByDayAndLetterByLetter', () => {
  assert.deepEqual(['2A', '10A', '1B', '1', '1A', '2'].sort(compareTraques), ['1', '1A', '1B', '2', '2A', '10A']);
});

test('TRQ_02_traques_GroupFieldsAndLabelTheLargestOnce', () => {
  assert.equal(polygonArea('0,0 10,0 10,10 0,10'), 100);
  assert.equal(polygonArea('0,0 0,10 10,10 10,0'), 100);
  const fields = [
    { id: 'v1', pts: '0,0 10,0 10,10 0,10', cx: 5, cy: 5 },
    { id: 'v2', pts: '0,0 30,0 30,30 0,30', cx: 15, cy: 15 },
    { id: 'v3', pts: '0,0 5,0 5,5 0,5', cx: 2, cy: 2 },
    { id: 'v4', pts: '0,0 5,0 5,5 0,5', cx: 2, cy: 2 },
    { id: 'v5', pts: '0,0 5,0 5,5 0,5', cx: 3, cy: 3 },
  ];
  const data = { v1: { traque: '2A' }, v2: { traque: '2A' }, v3: { traque: '1B', hazen: 4 }, v4: { traque: null }, v5: { traque: 1 } };
  const groups = traqueGroups(fields, data);
  assert.deepEqual(groups.map(({ pieces, ...g }) => g), [
    { code: '1', day: 1, letter: '', color: RED, fieldIds: ['v5'], pieceIds: ['v5'], label: { id: 'v5', fieldId: 'v5', x: 3, y: 3 } },
    { code: '1B', day: 1, letter: 'B', color: BLUE, fieldIds: ['v3'], pieceIds: ['v3'], label: { id: 'v3', fieldId: 'v3', x: 2, y: 2 } },
    { code: '2A', day: 2, letter: 'A', color: RED, fieldIds: ['v1', 'v2'], pieceIds: ['v1', 'v2'], label: { id: 'v2', fieldId: 'v2', x: 15, y: 15 } },
  ]);
  // The pieces carry the shape of the field, for the line around the traque.
  assert.deepEqual(groups[2].pieces.map((p) => p.pts), [fields[0].pts, fields[1].pts]);
  assert.deepEqual(traqueGroups(fields, {}), []);
});

test('TRQ_06_traques_ThePartsOfASplitFieldGoToTheirOwnTraque', () => {
  const fields = [
    { id: 'v1', pts: '0,0 100,0 100,40 0,40', cx: 50, cy: 20 },
    { id: 'v2', pts: '100,0 130,0 130,40 100,40', cx: 115, cy: 20 },
  ];
  // v1 is split by a vertical line at x = 70: part 1 west, part 2 east, next to v2.
  const data = {
    v1: { traque: '1A', traque2: '1B', cut: [{ x: 70, y: -10 }, { x: 70, y: 50 }] },
    v2: { traque: '1B' },
  };
  const groups = traqueGroups(fields, data);
  assert.deepEqual(groups.map((g) => [g.code, g.fieldIds, g.pieceIds]), [
    ['1A', ['v1'], ['v1#1']],
    ['1B', ['v1', 'v2'], ['v1#2', 'v2']],
  ]);
  // The code of 1B stands on its largest piece, part 2 of v1 (30 by 40), not on v2.
  assert.deepEqual(groups[1].label, { id: 'v1#2', fieldId: 'v1', x: 85, y: 20 });
  // Both parts in the same traque: one traque, still in two pieces.
  const same = traqueGroups(fields, { v1: { ...data.v1, traque2: '1A' } });
  assert.deepEqual(same.map((g) => [g.code, g.pieceIds]), [['1A', ['v1#1', 'v1#2']]]);
  // A part without a traque is left out; a line that misses the field leaves it whole.
  assert.deepEqual(traqueGroups(fields, { v1: { ...data.v1, traque2: null } }).map((g) => g.pieceIds), [['v1#1']]);
  const missed = { v1: { traque: '1A', traque2: '1B', cut: [{ x: 500, y: 0 }, { x: 500, y: 10 }] } };
  assert.deepEqual(traqueGroups(fields, missed).map((g) => [g.code, g.pieceIds]), [['1A', ['v1']]]);
});

test('TRQ_05_traques_GroupedPerDayForTheLegend', () => {
  const groups = [{ code: '1A', day: 1 }, { code: '1B', day: 1 }, { code: '3A', day: 3 }];
  assert.deepEqual(traqueDays(groups).map((d) => [d.day, d.traques.map((t) => t.code)]), [[1, ['1A', '1B']], [3, ['3A']]]);
  assert.deepEqual(traqueDays([]), []);
});

test('TRQ_05_traques_DistanceFromAPointToAField', () => {
  const square = pointsOf('0,0 10,0 10,10 0,10');
  assert.equal(pointInPolygon(5, 5, square), true);
  assert.equal(pointInPolygon(15, 5, square), false);
  assert.equal(distanceToPolygon(5, 5, square), 0);
  assert.equal(distanceToPolygon(15, 5, square), 5);
  assert.equal(distanceToPolygon(13, 14, square), 5);
});

test('TRQ_05_traques_ArrowsAndDotsBelongToTheNearestTraqueInTheirColour', () => {
  const fields = [
    { id: 'a', pts: '0,0 100,0 100,100 0,100' },
    { id: 'b', pts: '1000,0 1100,0 1100,100 1000,100' },
    { id: 'c', pts: '0,1000 100,1000 100,1100 0,1100' },
  ];
  const groups = traqueGroups(fields, { a: { traque: '1A' }, b: { traque: '2A' }, c: { traque: '1B' } });
  const drawings = [
    // Red, pointing into 1A from outside: 1A.
    { id: 'd1', type: 'arrow', color: RED, points: [{ x: -150, y: 50 }, { x: 50, y: 50 }] },
    // Red, next to 2A: 2A, not 1A.
    { id: 'd2', type: 'dot', color: RED, points: [{ x: 1150, y: 50 }] },
    // Blue on 1A: 1A is red, the blue traque 1B is too far, so it belongs to none.
    { id: 'd3', type: 'dot', color: BLUE, points: [{ x: 50, y: 50 }] },
    // Blue just above 1B: 1B.
    { id: 'd4', type: 'dot', color: BLUE, points: [{ x: 50, y: 900 }] },
    // Red, far from every red traque: none.
    { id: 'd5', type: 'dot', color: RED, points: [{ x: 500, y: 100 + DRAWING_REACH + 200 }] },
    // Without a colour it is red.
    { id: 'd6', type: 'dot', points: [{ x: 50, y: -100 }] },
  ];
  const result = drawingTraques(drawings, groups);
  assert.deepEqual(Object.fromEntries(result), { d1: '1A', d2: '2A', d4: '1B', d6: '1A' });
  assert.equal(drawingTraques(drawings, []).size, 0);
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

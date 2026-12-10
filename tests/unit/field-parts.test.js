import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  centroid, isCut, sideOf, splitPolygon, cutSegment, fieldPieces, isSplit, pieceId, fieldOfPiece, partAt,
} from '../../js/field-parts.js';

const square = '0,0 100,0 100,100 0,100';
// A vertical line at x = 40, drawn from north to south (y grows to the south).
const cut = [{ x: 40, y: -50 }, { x: 40, y: 150 }];

const areaOf = (poly) => {
  let twice = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    twice += x1 * y2 - x2 * y1;
  }
  return Math.abs(twice) / 2;
};

test('TRQ_06_fieldParts_ALineIsTwoDifferentPoints', () => {
  assert.equal(isCut(cut), true);
  for (const wrong of [null, [], [{ x: 1, y: 1 }], [{ x: 1, y: 1 }, { x: 1, y: 1 }], [{ x: 1 }, { x: 2, y: 2 }], [{ x: NaN, y: 0 }, { x: 1, y: 1 }], 'x']) {
    assert.equal(isCut(wrong), false, JSON.stringify(wrong));
  }
});

test('TRQ_06_fieldParts_ALineSplitsAFieldInTwo', () => {
  const parts = splitPolygon(square, cut);
  assert.equal(parts.length, 2);
  assert.deepEqual(parts.map(areaOf), [4000, 6000]);
  // Part 1 is the side where the cross product is positive: here the west.
  assert.equal(sideOf(cut, 10, 50), 1);
  assert.equal(sideOf(cut, 90, 50), 2);
  assert.deepEqual(centroid(parts[0]), { x: 20, y: 50 });
  // A line beside the field, or one that cuts off a sliver, does not split it.
  assert.equal(splitPolygon(square, [{ x: 200, y: 0 }, { x: 200, y: 10 }]), null);
  assert.equal(splitPolygon(square, [{ x: 1, y: 0 }, { x: 1, y: 10 }]), null);
  assert.equal(splitPolygon(square, null), null);
});

test('TRQ_06_fieldParts_TheLineIsDrawnFromBorderToBorder', () => {
  assert.deepEqual(cutSegment(square, cut), [{ x: 40, y: 0 }, { x: 40, y: 100 }]);
  // The two points may lie inside the field: the line goes on to the border.
  assert.deepEqual(cutSegment(square, [{ x: 10, y: 50 }, { x: 20, y: 50 }]), [{ x: 0, y: 50 }, { x: 100, y: 50 }]);
  assert.equal(cutSegment(square, [{ x: 200, y: 0 }, { x: 200, y: 10 }]), null);
});

test('TRQ_06_fieldParts_PiecesOfTheMap', () => {
  const fields = [{ id: 'v1', pts: square, cx: 50, cy: 50 }, { id: 'v2', pts: '200,0 210,0 210,10', cx: 206, cy: 3 }];
  const data = { v1: { traque: '1A', traque2: '1B', cut }, v2: { traque: 2 } };
  const pieces = fieldPieces(fields, data);
  assert.deepEqual(pieces.map((p) => [p.id, p.fieldId, p.part, p.value, p.area]), [
    ['v1#1', 'v1', 1, '1A', 4000], ['v1#2', 'v1', 2, '1B', 6000], ['v2', 'v2', 0, 2, null],
  ]);
  assert.deepEqual([pieces[1].cx, pieces[1].cy], [70, 50]);
  assert.equal(pieces[2].pts, fields[1].pts);
  assert.equal(isSplit(fields[0], data.v1), true);
  assert.equal(isSplit(fields[1], data.v2), false);
  assert.equal(isSplit(fields[0], { cut: [{ x: 500, y: 0 }, { x: 500, y: 1 }] }), false);
  assert.equal(isSplit(fields[0], undefined), false);
  // Without a cut, or with a cut that misses the field, the field is one piece.
  assert.deepEqual(fieldPieces(fields, {}).map((p) => p.id), ['v1', 'v2']);
});

test('TRQ_06_fieldParts_WhichPartATapLandsIn', () => {
  const f = { id: 'v1', pts: square };
  assert.equal(partAt({ cut }, f, 10, 50), 1);
  assert.equal(partAt({ cut }, f, 90, 50), 2);
  assert.equal(partAt({}, f, 90, 50), 0);
  assert.equal(partAt(undefined, f, 90, 50), 0);
  assert.equal(pieceId('v1', 0), 'v1');
  assert.equal(pieceId('v1', 2), 'v1#2');
  assert.equal(fieldOfPiece('v1#2'), 'v1');
  assert.equal(fieldOfPiece('v1'), 'v1');
});

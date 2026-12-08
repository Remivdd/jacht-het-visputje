import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hasCounts, nextCount, countOf, countChange, zoomAround, screenToWorld, keepCenterOnResize,
  projectLatLon, isInsideBbox, distanceKm, arrowHead, badgeOffsets,
} from '../../js/geometry.js';

const close = (actual, expected, eps = 1e-9) => assert.ok(Math.abs(actual - expected) < eps, `${actual} != ${expected}`);

test('CNT_03_hasCounts_OnlyWhenAnAnimalIsCounted', () => {
  assert.equal(hasCounts({}), false);
  assert.equal(hasCounts({ hazen: 0, patrijzen: 0, fazanten: 0, notes: 'x' }), false);
  assert.equal(hasCounts({ fazanten: 1 }), true);
});

test('CNT_01_nextCount_NeverBelowZero', () => {
  assert.equal(nextCount(2, 1), 3);
  assert.equal(nextCount(1, -1), 0);
  assert.equal(nextCount(0, -1), 0);
  assert.equal(nextCount(undefined, 1), 1);
  assert.equal(nextCount(undefined, -1), 0);
});

test('CNT_04_countOf_ShowsZeroForMissingOrNegativeValues', () => {
  // Two people lowering the same count at once can leave -1 in the database.
  assert.equal(countOf({ hazen: 3 }, 'hazen'), 3);
  assert.equal(countOf({}, 'hazen'), 0);
  assert.equal(countOf(undefined, 'hazen'), 0);
  assert.equal(countOf({ hazen: -1 }, 'hazen'), 0);
  assert.equal(hasCounts({ hazen: -1, patrijzen: 1 }), true);
});

test('CNT_04_countChange_IsTheStepToSendAsIncrement', () => {
  assert.equal(countChange(2, 1), 1);
  assert.equal(countChange(2, -1), -1);
  assert.equal(countChange(0, -1), 0, 'nothing to send at zero');
  assert.equal(countChange(undefined, 1), 1);
  // A negative stored value is repaired by the next press.
  assert.equal(countChange(-1, 1), 2);
  assert.equal(countChange(-1, -1), 1);
});

test('MAP_06_keepCenterOnResize_KeepsTheMiddleOfTheMap', () => {
  const view = { scale: 0.5, tx: -2890, ty: -4027 };
  const middle = (v, w, h) => screenToWorld(v, w / 2, h / 2);
  const before = middle(view, 390, 640);
  const smaller = { ...view, ...keepCenterOnResize(view, { width: 390, height: 640 }, { width: 390, height: 300 }) };
  const after = middle(smaller, 390, 300);
  assert.equal(smaller.scale, 0.5);
  close(after.x, before.x);
  close(after.y, before.y);
  const back = { ...smaller, ...keepCenterOnResize(smaller, { width: 390, height: 300 }, { width: 390, height: 640 }) };
  close(back.tx, view.tx);
  close(back.ty, view.ty);
});

test('MAP_02_zoomAround_KeepsPointUnderCursor', () => {
  const view = { scale: 0.5, tx: 100, ty: -40, minScale: 0.1, maxScale: 40 };
  const before = screenToWorld(view, 200, 300);
  const next = zoomAround(view, 2, 200, 300);
  const after = screenToWorld({ ...view, ...next }, 200, 300);
  assert.equal(next.scale, 2);
  close(after.x, before.x);
  close(after.y, before.y);
});

test('MAP_02_zoomAround_ClampsToLimits', () => {
  const view = { scale: 1, tx: 0, ty: 0, minScale: 0.5, maxScale: 4 };
  assert.equal(zoomAround(view, 100, 0, 0).scale, 4);
  assert.equal(zoomAround(view, 0.01, 0, 0).scale, 0.5);
});

test('LOC_01_projectLatLon_MapsBoundingBoxCornersToMapCorners', () => {
  const world = { w: 1000, h: 500, bbox: { latMin: 50, latMax: 51, lonMin: 3, lonMax: 4 } };
  assert.deepEqual(projectLatLon(world, 51, 3), { x: 0, y: 0 });
  assert.deepEqual(projectLatLon(world, 50, 4), { x: 1000, y: 500 });
  assert.deepEqual(projectLatLon(world, 50.5, 3.5), { x: 500, y: 250 });
});

test('LOC_02_isInsideBbox_DetectsEachSide', () => {
  const bb = { latMin: 50, latMax: 51, lonMin: 3, lonMax: 4 };
  assert.equal(isInsideBbox(bb, 50.5, 3.5), true);
  assert.equal(isInsideBbox(bb, 49.9, 3.5), false);
  assert.equal(isInsideBbox(bb, 51.1, 3.5), false);
  assert.equal(isInsideBbox(bb, 50.5, 2.9), false);
  assert.equal(isInsideBbox(bb, 50.5, 4.1), false);
});

test('LOC_02_distanceKm_OneDegreeOfLatitudeIsAbout111Km', () => {
  close(distanceKm(50, 3, 51, 3), 111.19, 0.01);
  assert.equal(distanceKm(50.8, 3.05, 50.8, 3.05), 0);
});

test('DRW_01_arrowHead_StartsAtTipAndIsSymmetric', () => {
  const [tip, left, right] = arrowHead(0, 0, 100, 0);
  assert.deepEqual(tip, [100, 0]);
  close(left[0], right[0]);
  close(left[1], -right[1]);
  close(Math.hypot(left[0] - 100, left[1]), 16);
  assert.ok(left[0] < 100, 'arrowhead points back along the arrow');
});

test('CNT_03_badgeOffsets_CentresBadgesOnTheField', () => {
  assert.deepEqual(badgeOffsets(1, 42), [0]);
  assert.deepEqual(badgeOffsets(2, 42), [-21, 21]);
  assert.deepEqual(badgeOffsets(3, 42), [-42, 0, 42]);
});

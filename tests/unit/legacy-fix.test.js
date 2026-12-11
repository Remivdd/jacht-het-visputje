import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legacyFixPlan, fixedTraque, FIX_DATE, FIX_NAME } from '../../js/legacy-fix.js';

test('CNT_13_legacyFix_OldTraqueNumbersBecomeDayOneTraques', () => {
  assert.equal(fixedTraque(1), '1A');
  assert.equal(fixedTraque(3), '1C');
  assert.equal(fixedTraque(26), '1Z');
  assert.equal(fixedTraque(27), null);
  assert.equal(fixedTraque(0), null);
  assert.equal(FIX_DATE, '2026-09-01');
  assert.ok(FIX_NAME.length > 0 && FIX_NAME.length <= 80);
});

test('CNT_13_legacyFix_TheNumbersMoveToTheRightSpecies', () => {
  const data = {
    v12: { hazen: 2, patrijzen: 1, fazanten: 4, notes: 'x' },
    v3: { hazen: 1, patrijzen: 0, fazanten: 7 },
    v40: { hazen: 0, patrijzen: 3, fazanten: 0 },
    v5: { traque: '1A' },
    v6: { hazen: 0, patrijzen: 0, fazanten: 0 },
  };
  const plan = legacyFixPlan(data);
  // Only fields with numbers, in field order; hazen = old fazanten, patrijzen stay, fazanten 0.
  assert.deepEqual(plan.entries, [
    { fieldId: 'v3', hazen: 7, patrijzen: 0, fazanten: 0 },
    { fieldId: 'v12', hazen: 4, patrijzen: 1, fazanten: 0 },
    { fieldId: 'v40', hazen: 0, patrijzen: 3, fazanten: 0 },
  ]);
  assert.deepEqual(plan.totals, { hazen: 11, patrijzen: 4, fazanten: 0, fields: 3 });
  assert.deepEqual(plan.fields.map((f) => [f.fieldId, f.traque]), [['v3', '1A'], ['v12', '1B'], ['v40', null]]);
  assert.equal(plan.traques, 2);
  assert.deepEqual(plan.fields[1].old, { hazen: 2, patrijzen: 1, fazanten: 4 });
});

test('CNT_13_legacyFix_ATraqueAFieldAlreadyHasIsKeptUnlessReplaced', () => {
  const data = {
    v1: { hazen: 1, fazanten: 2, traque: '2B' },
    v2: { hazen: 2, fazanten: 1, traque: '1B' },
    v3: { hazen: 30, fazanten: 1 },
  };
  const plan = legacyFixPlan(data);
  assert.deepEqual(plan.fields.map((f) => [f.fieldId, f.wanted, f.traque, f.kept]), [
    ['v1', '1A', null, true],
    // Already the right traque: nothing to do.
    ['v2', '1B', null, false],
    // 30 has no letter: left out.
    ['v3', null, null, false],
  ]);
  assert.deepEqual([plan.traques, plan.kept, plan.skipped], [0, 1, 1]);
  const replaced = legacyFixPlan(data, true);
  assert.deepEqual(replaced.fields.map((f) => f.traque), ['1A', null, null]);
  assert.deepEqual([replaced.traques, replaced.kept], [1, 0]);
  assert.deepEqual(legacyFixPlan({}).entries, []);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countTotals, countedTerritories } from '../../js/counts.js';
import { TEXT } from '../../js/texts.js';

test('CNT_07_counts_TotalsPerSpeciesAndCountedFields', () => {
  const entries = {
    v1: { hazen: 3, patrijzen: 0, fazanten: 1, notes: 'x' },
    v2: { hazen: 2, patrijzen: 4 },
    v3: { notes: 'alleen een beschrijving', traque: 2 },
    v4: { hazen: -1, patrijzen: '2' },
  };
  assert.deepEqual(countTotals(entries), { hazen: 5, patrijzen: 6, fazanten: 1, fields: 3 });
  assert.deepEqual(countTotals({}), { hazen: 0, patrijzen: 0, fazanten: 0, fields: 0 });
  assert.deepEqual(countTotals(undefined), { hazen: 0, patrijzen: 0, fazanten: 0, fields: 0 });
});

test('CNT_08_counts_RegionIsTheHuntingGroundsCounted', () => {
  const fields = [
    { id: 'v1', territory: '11600025' }, { id: 'v2', territory: '10200072' },
    { id: 'v3', territory: '10200073' }, { id: 'v4', territory: '10200072' },
  ];
  assert.deepEqual(countedTerritories(fields, { v1: { hazen: 1 }, v2: { fazanten: 2 }, v3: { notes: 'x' }, v4: { hazen: 1 } }), ['10200072', '11600025']);
  assert.deepEqual(countedTerritories(fields, {}), []);
});

test('CNT_07_counts_FieldsAreCountedInDutch', () => {
  assert.equal(TEXT.countFields(1), '1 veld');
  assert.equal(TEXT.countFields(3), '3 velden');
});

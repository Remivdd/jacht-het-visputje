import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEGACY_COUNT, countTotals, countedTerritories, entryId, groupEntries, isOpen, sortCounts, isoDate, formatDate, countName, parseDateInput,
} from '../../js/counts.js';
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

test('CNT_05_counts_EntriesAreGroupedPerCountLikeTheFields', () => {
  assert.equal(entryId('abc', 'v11'), 'abc_v11');
  const docs = [
    { id: 'a_v1', count: 'a', field: 'v1', hazen: 2 },
    { id: 'a_v2', count: 'a', field: 'v2', patrijzen: 1 },
    { id: 'b_v1', count: 'b', field: 'v1', fazanten: 3 },
    { id: 'broken', hazen: 9 },
  ];
  const grouped = groupEntries(docs);
  assert.deepEqual(Object.keys(grouped).sort(), ['a', 'b']);
  assert.equal(grouped.a.v2.patrijzen, 1);
  assert.deepEqual(countTotals(grouped.a), { hazen: 2, patrijzen: 1, fazanten: 0, fields: 2 });
  assert.deepEqual(groupEntries(undefined), {});
});

test('CNT_07_counts_OpenCountsFirstThenTheMostRecentDate', () => {
  const counts = [
    { id: 'old', date: '2025-03-10', status: 'closed' },
    { id: 'new', date: '2026-03-14', status: 'closed' },
    { id: 'open', date: '2026-01-02', status: 'open' },
    { id: 'sameDayLater', date: '2026-03-14', status: 'closed', createdAt: '2026-03-14T18:00:00Z' },
  ];
  assert.deepEqual(sortCounts(counts).map((c) => c.id), ['open', 'sameDayLater', 'new', 'old']);
  assert.equal(isOpen(counts[2]), true);
  assert.equal(isOpen(counts[0]), false);
  assert.equal(isOpen(undefined), false);
  assert.deepEqual(sortCounts(undefined), []);
});

test('CNT_05_counts_DatesAreStoredSortableAndShownInDutch', () => {
  assert.equal(isoDate(new Date(2026, 11, 9, 23, 30)), '2026-12-09');
  assert.equal(isoDate(new Date(2026, 0, 3)), '2026-01-03');
  assert.equal(formatDate('2026-12-09'), '09/12/2026');
  assert.equal(formatDate('gisteren'), 'gisteren');
  assert.equal(parseDateInput('2026-02-28'), '2026-02-28');
  assert.equal(parseDateInput('2026-02-30'), null);
  assert.equal(parseDateInput('09/12/2026'), null);
  assert.equal(parseDateInput(''), null);
});

test('CNT_05_counts_AnEmptyNameBecomesTellingAndTheDate', () => {
  assert.equal(countName('  Voorjaar   patrijs ', '2026-03-14'), 'Voorjaar patrijs');
  assert.equal(countName('', '2026-03-14'), 'Telling 14/03/2026');
  assert.equal(countName('   ', '2026-03-14'), 'Telling 14/03/2026');
  assert.equal(countName('x'.repeat(100), '2026-03-14').length, 80);
});

test('CNT_09_counts_TheOldCountCanNeverBeARealCount', () => {
  // Same pattern as isCountId in firestore.rules.
  assert.equal(/^[A-Za-z0-9]{1,40}$/.test(LEGACY_COUNT), false);
});

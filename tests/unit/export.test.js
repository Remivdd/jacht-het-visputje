import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPORT_COLLECTIONS, buildExport, exportFilename, exportCounts } from '../../js/export.js';
import { TEXT } from '../../js/texts.js';

test('DAT_02_export_HoldsEveryCollectionOfTheApp', () => {
  assert.deepEqual(EXPORT_COLLECTIONS, ['fields', 'pins', 'drawings', 'water', 'counts', 'countEntries', 'members']);
});

test('DAT_02_export_KeepsTheDataAsReadWithTimeAndProject', () => {
  const collections = { fields: { v11: { hazen: 2 } }, pins: {} };
  const out = buildExport(collections, new Date(Date.UTC(2026, 11, 8, 18, 30, 5)), 'jacht-visputje');
  assert.deepEqual(out, { exportedAt: '2026-12-08T18:30:05.000Z', project: 'jacht-visputje', collections });
});

test('DAT_02_export_FileNameSortsByLocalDateAndTime', () => {
  assert.equal(exportFilename(new Date(2026, 0, 3, 7, 5, 9)), 'visputje-2026-01-03-070509.json');
  assert.equal(exportFilename(new Date(2026, 11, 31, 23, 59, 0)), 'visputje-2026-12-31-235900.json');
});

test('DAT_02_export_SaysWhatTheBackupHolds', () => {
  const counts = exportCounts({
    fields: { a: {}, b: {} }, pins: { p: {} }, drawings: {}, water: { w: {} }, counts: { c: {} }, countEntries: { c_a: {}, c_b: {} }, members: { m: {}, n: {} },
  });
  assert.deepEqual(counts, { fields: 2, pins: 1, drawings: 0, water: 1, counts: 1, countEntries: 2, members: 2 });
  assert.equal(TEXT.exportContents(counts), '2 velden, 1 pin, 0 tekeningen, 1 vijver, 1 telling, 2 getelde velden, 2 leden');
});

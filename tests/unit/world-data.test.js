// Checks the generated map data, so a regenerated data/world.json cannot silently break
// the app or move existing pins and drawings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { TERRITORY_NAMES } from '../../js/config.js';

const root = new URL('../../', import.meta.url);
const world = JSON.parse(readFileSync(new URL('data/world.json', root), 'utf8'));

test('MAP_01_world_HasTheThreeHuntingGrounds', () => {
  assert.deepEqual(Object.keys(world.territoryBounds).sort(), Object.keys(TERRITORY_NAMES).sort());
});

test('DAT_03_world_KeepsTheCoordinateSystemOfStoredPinsAndDrawings', () => {
  // Pins and drawings in Firestore are stored in these map pixels. Changing the size
  // or the bounding box would put them in the wrong place.
  assert.equal(world.w, 17595);
  assert.equal(world.h, 17471);
  assert.deepEqual(world.bbox, {
    latMin: 50.7699971541502, lonMin: 2.980099689430055,
    latMax: 50.864162845849805, lonMax: 3.130200310569945,
  });
});

test('FLD_01_world_FieldsHaveUniqueIdsAndKnownHuntingGround', () => {
  const ids = new Set();
  for (const f of world.fields) {
    assert.ok(f.id && f.pts && Number.isFinite(f.cx) && Number.isFinite(f.cy), 'field ' + f.id);
    assert.ok(f.territory in TERRITORY_NAMES, 'field ' + f.id + ' has unknown territory ' + f.territory);
    assert.ok(!ids.has(f.id), 'duplicate field id ' + f.id);
    ids.add(f.id);
  }
  assert.ok(world.fields.length > 0);
});

test('WTR_01_world_PondsHaveUniqueIds', () => {
  const ids = world.waterBodies.map((w) => w.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('MAP_01_world_EveryTileFileExists', () => {
  for (const tile of [...world.tiles, ...(world.bgTiles || [])]) {
    if (!tile.url) continue;
    assert.ok(existsSync(new URL(tile.url, root)), 'missing tile ' + tile.url);
  }
});

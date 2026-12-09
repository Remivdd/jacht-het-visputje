// Counts on the map and their totals (CNT-03, CNT-07, CNT-08). Pure: no DOM, no Firebase.
import { SPECIES } from './config.js';
import { countOf, hasCounts } from './geometry.js';

/** The counts stored on the fields themselves, without a date (CNT-09). */
export const LEGACY_COUNT = 'legacy';

/**
 * Totals per species over the counted fields, and how many fields have a count.
 * @param {object} entries  { fieldId: { hazen, patrijzen, fazanten, ... } }
 */
export function countTotals(entries) {
  const totals = { hazen: 0, patrijzen: 0, fazanten: 0, fields: 0 };
  for (const d of Object.values(entries || {})) {
    if (!hasCounts(d)) continue;
    totals.fields += 1;
    for (const k of SPECIES) totals[k] += countOf(d, k);
  }
  return totals;
}

/** The hunting grounds (territory ids) where something was counted: the region of a count. */
export function countedTerritories(fields, entries) {
  const ids = new Set();
  for (const f of fields) if (entries && hasCounts(entries[f.id])) ids.add(f.territory);
  return [...ids].sort();
}

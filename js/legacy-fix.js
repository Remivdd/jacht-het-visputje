// Turning the old count without a date into a count with a date, once (CNT-13, DAT-03).
// In that count the numbers were typed in the wrong boxes: "hazen" holds the traque
// numbers, "fazanten" the hares, "patrijzen" the partridges. Pure: no DOM, no database.
import { countOf, hasCounts } from './geometry.js';
import { traqueOf } from './traques.js';

export const FIX_NAME = 'Telling september 2026';
export const FIX_DATE = '2026-09-01';
// The old traque numbers become traques of day 1: 1 is 1A, 2 is 1B, and so on.
export const FIX_DAY = 1;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The traque code for an old traque number: 1 is "1A", 2 is "1B"; null past Z. */
export function fixedTraque(number) {
  return number >= 1 && number <= LETTERS.length ? FIX_DAY + LETTERS[number - 1] : null;
}

const byNumber = (a, b) => Number(a.slice(1)) - Number(b.slice(1)) || a.localeCompare(b);

/**
 * What the fix changes, to show first and then to write.
 * Returns {
 *   entries:  [{ fieldId, hazen, patrijzen, fazanten }]  what the new count holds per field,
 *   fields:   [{ fieldId, old: { hazen, patrijzen, fazanten }, traque, current, kept }]
 *             per field: its old numbers, the traque it gets (or null), the traque it has,
 *             and whether that one is kept,
 *   traques:  number of fields that get a traque,
 *   kept:     number of fields that keep another traque they already have,
 *   skipped:  number of fields whose old number has no letter (above 26),
 *   totals:   { hazen, patrijzen, fazanten, fields } of the new count,
 * }
 * @param {object} fieldsData the documents in `fields`, by id
 * @param {boolean} replace   also replace a traque a field already has
 */
export function legacyFixPlan(fieldsData, replace = false) {
  const ids = Object.keys(fieldsData || {}).filter((id) => hasCounts(fieldsData[id])).sort(byNumber);
  const plan = { entries: [], fields: [], traques: 0, kept: 0, skipped: 0, totals: { hazen: 0, patrijzen: 0, fazanten: 0, fields: 0 } };
  for (const fieldId of ids) {
    const d = fieldsData[fieldId];
    const old = { hazen: countOf(d, 'hazen'), patrijzen: countOf(d, 'patrijzen'), fazanten: countOf(d, 'fazanten') };
    const entry = { fieldId, hazen: old.fazanten, patrijzen: old.patrijzen, fazanten: 0 };
    plan.entries.push(entry);
    plan.totals.hazen += entry.hazen;
    plan.totals.patrijzen += entry.patrijzen;
    plan.totals.fields += 1;
    const wanted = old.hazen ? fixedTraque(old.hazen) : null;
    if (old.hazen && !wanted) plan.skipped += 1;
    const current = traqueOf(d);
    let traque = null;
    let kept = false;
    if (wanted && wanted !== current) {
      if (current === null || replace) traque = wanted;
      else kept = true;
    }
    if (traque) plan.traques += 1;
    if (kept) plan.kept += 1;
    plan.fields.push({ fieldId, old, wanted, traque, current, kept });
  }
  return plan;
}

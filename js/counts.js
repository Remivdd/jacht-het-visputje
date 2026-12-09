// Counts on the map and their totals (CNT-03, CNT-07, CNT-08). Pure: no DOM, no Firebase.
import { SPECIES } from './config.js';
import { countOf, hasCounts } from './geometry.js';

/**
 * The counts stored on the fields themselves, without a date (CNT-09). The underscore
 * keeps it apart from real counts: the rules only allow letters and digits in their ids.
 */
export const LEGACY_COUNT = '_legacy';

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

/** The id of what was counted on one field in one count: countEntries/{count}_{field}. */
export function entryId(countId, fieldId) {
  return countId + '_' + fieldId;
}

/**
 * Groups the countEntries documents per count, in the same shape as the fields:
 * { countId: { fieldId: { hazen, patrijzen, fazanten } } }.
 */
export function groupEntries(docs) {
  const byCount = {};
  for (const d of docs || []) {
    if (!d || typeof d.count !== 'string' || typeof d.field !== 'string') continue;
    (byCount[d.count] ??= {})[d.field] = d;
  }
  return byCount;
}

export function isOpen(count) {
  return Boolean(count) && count.status === 'open';
}

/** Open counts first, then the most recent date first (CNT-07). */
export function sortCounts(counts) {
  return [...(counts || [])].sort((a, b) => (
    (isOpen(b) - isOpen(a))
    || String(b.date || '').localeCompare(String(a.date || ''))
    || String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  ));
}

const pad = (n) => String(n).padStart(2, '0');

/** Today (or `when`) as stored: 2026-12-09, in local time. */
export function isoDate(when = new Date()) {
  return when.getFullYear() + '-' + pad(when.getMonth() + 1) + '-' + pad(when.getDate());
}

/** 2026-12-09 as written in Dutch: 09/12/2026. Anything else is shown as it is. */
export function formatDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso || '');
}

/** The name as typed, or "Telling 09/12/2026" when it was left empty. At most 80 characters. */
export function countName(typed, iso) {
  const name = String(typed || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  return name || 'Telling ' + formatDate(iso);
}

/** A date from a date box: a real day, or null. */
export function parseDateInput(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isoDate(d) === value ? value : null;
}

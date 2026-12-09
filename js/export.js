// Backup of all app data as one JSON file (DAT-02). Pure: no DOM, no Firebase, so the
// backup button in the app and scripts/export-data.mjs make the same file.

/** Everything the app stores. Only a beheerder may read members. */
export const EXPORT_COLLECTIONS = ['fields', 'pins', 'drawings', 'water', 'counts', 'countEntries', 'members'];

/**
 * @param {object} collections  { name: { id: data } }
 * @param {Date} when
 * @param {string} project      Firebase project id
 */
export function buildExport(collections, when, project) {
  return { exportedAt: when.toISOString(), project, collections };
}

const pad = (n) => String(n).padStart(2, '0');

/** visputje-2026-12-08-193005.json in local time, so files sort by date. */
export function exportFilename(when) {
  return 'visputje-' + when.getFullYear() + '-' + pad(when.getMonth() + 1) + '-' + pad(when.getDate())
    + '-' + pad(when.getHours()) + pad(when.getMinutes()) + pad(when.getSeconds()) + '.json';
}

/** Number of documents per collection, to tell what the backup holds. */
export function exportCounts(collections) {
  return Object.fromEntries(Object.entries(collections).map(([name, docs]) => [name, Object.keys(docs).length]));
}

import { DEFAULT_DRAW_COLOR } from './config.js';

// Shared, mutable app state. Kept in one object so every module sees the same values.
export const state = {
  // Map view: world coordinates are drawn at (x * scale + tx, y * scale + ty).
  scale: 1, tx: 0, ty: 0, minScale: 1, maxScale: 8,
  // Map mode, see docs/flow.md section 1: view | pin-new | draw-dot | draw-arrow | print-select | split
  mode: 'view',
  drawColor: DEFAULT_DRAW_COLOR,
  selectedFieldId: null,
  // The part of a split field that is open in the panel: 0 whole field, 1 or 2 (TRQ-06).
  selectedPart: 0,
  // Splitting a field: which field, and the first point tapped.
  splitField: null,
  splitStart: null,
  // Synced from Firestore
  fieldsData: {},
  pins: [],
  drawings: [],
  waterNotes: {},
  // Counts with a date (CNT-05): [{ id, name, date, status, ... }], and what was counted
  // in them as { countId: { fieldId: { hazen, patrijzen, fazanten } } }.
  counts: [],
  countsLoaded: false,
  countEntries: {},
  // Days whose traques are hidden on the map (TRQ-05), kept on the device, see traque-days.js.
  hiddenDays: new Set(),
  // The count on the map (CNT-03, CNT-07): null for none, the default.
  shownCount: null,
  // The open count this phone counts in (CNT-06), kept on the device, see active-count.js.
  activeCountId: null,
  // Local only
  lastGeo: null,
  // Role of the signed-in member (members/{uid}): lid | bewerker | beheerder
  role: null,
  watchId: null,
  arrowPreview: null,
  arrowStart: null,
};

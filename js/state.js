import { DEFAULT_DRAW_COLOR } from './config.js';

// Shared, mutable app state. Kept in one object so every module sees the same values.
export const state = {
  // Map view: world coordinates are drawn at (x * scale + tx, y * scale + ty).
  scale: 1, tx: 0, ty: 0, minScale: 1, maxScale: 8,
  // Map mode, see docs/flow.md section 1: view | pin-new | draw-dot | draw-arrow
  mode: 'view',
  drawColor: DEFAULT_DRAW_COLOR,
  selectedFieldId: null,
  // Synced from Firestore
  fieldsData: {},
  pins: [],
  drawings: [],
  waterNotes: {},
  // The count on the map (CNT-03, CNT-07): null for none, the default.
  shownCount: null,
  // Local only
  lastGeo: null,
  // Role of the signed-in member (members/{uid}): lid | bewerker | beheerder
  role: null,
  watchId: null,
  arrowPreview: null,
  arrowStart: null,
};

// Fixed settings that are not map geometry. Map geometry lives in data/world.json.

export const TERRITORY_NAMES = {
  '10200072': 'In Flanders Fields – Geluwe',
  '10200073': 'In Flanders Fields – Wervik',
  '11600025': 'De Harelbeek- en Heulebeekvallei',
};

// Species keys double as Firestore field names on documents in `fields`: do not rename.
export const SPECIES = ['hazen', 'patrijzen', 'fazanten'];

export const SPECIES_COLORS = { hazen: '#d97706', patrijzen: '#0f766e', fazanten: '#7c3aed' };

export const PIN_COLOR = '#e6197a';

// Keys are stored as `type` on documents in `pins`: do not rename.
export const PIN_TYPES = {
  opmerking: { label: 'Opmerking', icon: 'ico-opmerking' },
  voederton: { label: 'Voederton', icon: 'ico-voederton' },
  hoogzit: { label: 'Hoogzit', icon: 'ico-hoogzit' },
  gevaar: { label: 'Gevaar', icon: 'ico-gevaar' },
};

// Drawing colours: red, blue, green, yellow (DRW-02). Traques take them in this order
// (TRQ-02). Stored as `color` on documents in `drawings`.
export const DRAW_COLORS = ['#dc2626', '#2563eb', '#16a34a', '#eab308'];

export const DEFAULT_DRAW_COLOR = DRAW_COLORS[0];

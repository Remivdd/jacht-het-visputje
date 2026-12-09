// Traque numbers and colours (TRQ-01, TRQ-02). Pure: no DOM, no Firebase.
import { DRAW_COLORS } from './config.js';

export const TRAQUE_MAX = 99;

/** A traque number is a whole number from 1 to 99. */
export function isTraqueNumber(value) {
  return Number.isInteger(value) && value >= 1 && value <= TRAQUE_MAX;
}

/** The traque number stored on a field document, or null when it has none. */
export function traqueOf(fieldData) {
  const n = fieldData ? fieldData.traque : null;
  return isTraqueNumber(n) ? n : null;
}

/** 1 red, 2 blue, 3 green, 4 yellow, 5 red again: traques that follow each other differ. */
export function traqueColor(n) {
  return isTraqueNumber(n) ? DRAW_COLORS[(n - 1) % DRAW_COLORS.length] : null;
}

/** Dark text on yellow, white on the other colours, so the number stays readable. */
export function traqueTextColor(color) {
  return color === '#eab308' ? '#1c1917' : '#ffffff';
}

/**
 * What someone typed in the traque box: a number, null for an empty box (no traque),
 * or undefined when it is not a whole number from 1 to 99.
 */
export function parseTraqueInput(text) {
  const t = String(text ?? '').trim();
  if (t === '') return null;
  if (!/^\d{1,2}$/.test(t)) return undefined;
  const n = Number(t);
  return isTraqueNumber(n) ? n : undefined;
}

/** Area of a polygon given as "x,y x,y ..." (shoelace formula), in map pixels. */
export function polygonArea(pts) {
  const p = String(pts).trim().split(/\s+/).map((xy) => xy.split(',').map(Number));
  let twice = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    twice += x1 * y2 - x2 * y1;
  }
  return Math.abs(twice) / 2;
}

/**
 * The traques, sorted by number: { number, color, fieldIds, label: { id, x, y } }.
 * The number is shown once, on the largest field of the traque.
 * @param {Array} fields     WORLD.fields
 * @param {object} fieldsData  the documents in `fields`, by id
 */
export function traqueGroups(fields, fieldsData) {
  const groups = new Map();
  for (const f of fields) {
    const n = traqueOf(fieldsData[f.id]);
    if (n === null) continue;
    if (!groups.has(n)) groups.set(n, { number: n, color: traqueColor(n), fieldIds: [], label: null, area: -1 });
    const g = groups.get(n);
    g.fieldIds.push(f.id);
    const area = polygonArea(f.pts);
    if (area > g.area) {
      g.area = area;
      g.label = { id: f.id, x: f.cx, y: f.cy };
    }
  }
  return [...groups.values()]
    .sort((a, b) => a.number - b.number)
    .map(({ number, color, fieldIds, label }) => ({ number, color, fieldIds, label }));
}

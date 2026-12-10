// Traques (TRQ-01 to TRQ-05). Pure: no DOM, no Firebase.
// A traque has a code: the day it is hunted and a letter for the traque on that day,
// 1A, 1B, 2A ... In the database `traque` holds "1A" as text, or a whole number for a
// day without a letter (the numbers from before the letters keep working).
import { DRAW_COLORS } from './config.js';
import { fieldPieces } from './field-parts.js';

export const TRAQUE_MAX = 99;
const CODE = /^([1-9][0-9]?)([A-Z]?)$/;

/** A day without a letter, as stored before the letters: a whole number from 1 to 99. */
export function isTraqueNumber(value) {
  return Number.isInteger(value) && value >= 1 && value <= TRAQUE_MAX;
}

/** The parts of a stored traque or a code: { code, day, letter }, or null. */
export function parseTraque(value) {
  if (isTraqueNumber(value)) return { code: String(value), day: value, letter: '' };
  if (typeof value !== 'string') return null;
  const m = CODE.exec(value);
  return m ? { code: value, day: Number(m[1]), letter: m[2] } : null;
}

/** The traque code on a field document ("1A", or "1" for a day without a letter), or null. */
export function traqueOf(fieldData) {
  const value = fieldData ? fieldData.traque : null;
  // As stored: a day alone is a whole number, a day with a letter is text.
  if (typeof value === 'string' && !/[A-Z]$/.test(value)) return null;
  const t = parseTraque(value);
  return t ? t.code : null;
}

/** The day of a traque code, or null. */
export function traqueDay(code) {
  const t = parseTraque(code);
  return t ? t.day : null;
}

/**
 * The colour of a traque. Traques of one day differ: A red, B blue, C green, D yellow,
 * E red again. A day without a letter keeps the colour it had: 1 red, 2 blue, and so on.
 * These are the drawing colours, so arrows match their traque (TRQ-03).
 */
export function traqueColor(code) {
  const t = parseTraque(code);
  if (!t) return null;
  const i = t.letter ? t.letter.charCodeAt(0) - 65 : t.day - 1;
  return DRAW_COLORS[i % DRAW_COLORS.length];
}

/** Dark text on yellow, white on the other colours, so the code stays readable. */
export function traqueTextColor(color) {
  return color === '#eab308' ? '#1c1917' : '#ffffff';
}

/** Day by day, and within a day by letter; a day without a letter first. */
export function compareTraques(a, b) {
  const x = parseTraque(a);
  const y = parseTraque(b);
  return x.day - y.day || (x.letter < y.letter ? -1 : x.letter > y.letter ? 1 : 0);
}

/**
 * What someone typed in the traque box, as it is stored: "1A" for a day and a letter, a
 * whole number for a day alone, null for an empty box (no traque), or undefined when it
 * is no day from 1 to 99 with at most one letter. Small letters and spaces are fine.
 */
export function parseTraqueInput(text) {
  const t = String(text ?? '').replace(/\s+/g, '').toUpperCase();
  if (t === '') return null;
  const m = CODE.exec(t);
  if (!m) return undefined;
  return m[2] ? t : Number(m[1]);
}

/** The corners of a polygon given as "x,y x,y ...": [[x, y], ...]. */
export function pointsOf(pts) {
  return String(pts).trim().split(/\s+/).map((xy) => xy.split(',').map(Number));
}

/** Area of a polygon given as "x,y x,y ..." (shoelace formula), in map pixels. */
export function polygonArea(pts) {
  const p = pointsOf(pts);
  let twice = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    twice += x1 * y2 - x2 * y1;
  }
  return Math.abs(twice) / 2;
}

// The line around a traque lies a little outside the field boundaries (TRAQUE_GAP map
// pixels, about 6 m: one map pixel is about 0.6 m) and is TRAQUE_LINE screen pixels
// thick at any zoom. On paper the line is a little thicker (TRAQUE_PRINT_LINE CSS pixels).
export const TRAQUE_GAP = 10;
export const TRAQUE_LINE = 2;
export const TRAQUE_PRINT_LINE = 2.6;

/**
 * The line is drawn as the fields widened by GAP plus the line, minus the fields widened
 * by GAP: a stroke widens a shape by half its width on each side. This is the stroke
 * width of the outer shape at a zoom of `scale` screen pixels per map pixel.
 */
export function ringStrokeWidth(scale, line = TRAQUE_LINE) {
  return 2 * (TRAQUE_GAP + line / scale);
}

/** The box around some fields, with `margin` map pixels around it: { x, y, w, h }. */
export function boundsOf(fields, margin = 0) {
  let x1 = Infinity; let y1 = Infinity; let x2 = -Infinity; let y2 = -Infinity;
  for (const f of fields) {
    for (const [x, y] of pointsOf(f.pts)) {
      x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y);
    }
  }
  if (x1 === Infinity) return null;
  return { x: x1 - margin, y: y1 - margin, w: x2 - x1 + 2 * margin, h: y2 - y1 + 2 * margin };
}

/**
 * The traques, day by day and letter by letter:
 * { code, day, letter, color, fieldIds, pieceIds, pieces, label: { id, fieldId, x, y } }.
 * A traque is made of pieces: whole fields, or parts of split fields (TRQ-06). The code is
 * shown once, on the largest piece.
 * @param {Array} fields     WORLD.fields
 * @param {object} fieldsData  the documents in `fields`, by id
 */
export function traqueGroups(fields, fieldsData) {
  const groups = new Map();
  for (const p of fieldPieces(fields, fieldsData)) {
    const code = traqueOf({ traque: p.value });
    if (code === null) continue;
    if (!groups.has(code)) {
      const { day, letter } = parseTraque(code);
      groups.set(code, { code, day, letter, color: traqueColor(code), fieldIds: [], pieces: [], label: null, area: -1 });
    }
    const g = groups.get(code);
    g.pieces.push(p);
    if (!g.fieldIds.includes(p.fieldId)) g.fieldIds.push(p.fieldId);
    const area = p.area ?? polygonArea(p.pts);
    if (area > g.area) {
      g.area = area;
      g.label = { id: p.id, fieldId: p.fieldId, x: p.cx, y: p.cy };
    }
  }
  return [...groups.values()]
    .sort((a, b) => compareTraques(a.code, b.code))
    .map(({ code, day, letter, color, fieldIds, pieces, label }) => ({
      code, day, letter, color, fieldIds, pieceIds: pieces.map((p) => p.id), pieces, label,
    }));
}

/** The days that have traques, in order: [{ day, traques: [group, ...] }]. */
export function traqueDays(groups) {
  const days = new Map();
  for (const g of groups) {
    if (!days.has(g.day)) days.set(g.day, { day: g.day, traques: [] });
    days.get(g.day).traques.push(g);
  }
  return [...days.values()].sort((a, b) => a.day - b.day);
}

/** Whether a point lies inside a polygon [[x, y], ...]. */
export function pointInPolygon(x, y, p) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i];
    const [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Distance from a point to a polygon [[x, y], ...]: 0 inside, else to the nearest edge. */
export function distanceToPolygon(x, y, p) {
  if (pointInPolygon(x, y, p)) return 0;
  let best = Infinity;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [x1, y1] = p[j];
    const [x2, y2] = p[i];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len)) : 0;
    best = Math.min(best, Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)));
  }
  return best;
}

// An arrow or dot belongs to a traque in its colour that lies at most this far away, in
// map pixels (about 150 m): arrows often start outside the fields, posts lie along them.
export const DRAWING_REACH = 250;

/**
 * Which traque each arrow and dot belongs to (TRQ-05): the nearest traque in the same
 * colour, within DRAWING_REACH. Drawings in another colour, or far from any traque of
 * their colour, belong to none and always stay visible.
 * Returns a Map from drawing id to traque code.
 */
export function drawingTraques(drawings, groups) {
  const shapes = groups.map((g) => ({ code: g.code, color: g.color, polygons: g.pieces.map((p) => pointsOf(p.pts)) }));
  const result = new Map();
  for (const d of drawings) {
    const pts = d.points || [];
    const probe = d.type === 'arrow' && pts.length === 2
      ? [pts[0], { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 }, pts[1]]
      : pts;
    let best = null;
    let bestDistance = DRAWING_REACH;
    for (const s of shapes) {
      if (s.color !== String(d.color || DRAW_COLORS[0]).toLowerCase()) continue;
      for (const poly of s.polygons) {
        for (const p of probe) {
          const dist = distanceToPolygon(p.x, p.y, poly);
          if (dist <= bestDistance) { bestDistance = dist; best = s.code; }
        }
      }
    }
    if (best !== null) result.set(d.id, best);
  }
  return result;
}

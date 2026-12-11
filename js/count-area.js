// The area a count covers (CNT-10): one outline around the counted fields, the fields in
// between included, so you see where was counted and where not. Pure: no DOM.
import { pointsOf, polygonArea, pointInPolygon } from './traques.js';
import { centroid } from './field-parts.js';
import { SPECIES } from './config.js';
import { countOf } from './geometry.js';

// Fields closer than this, in map pixels (about 300 m), lie in one counted area; a count
// in two places far apart gets two outlines.
export const AREA_REACH = 500;
// How far the outline lies outside the fields, in map pixels (about 12 m).
export const AREA_MARGIN = 20;

/** The convex hull of [[x, y], ...], counter-clockwise, without repeated points. */
export function convexHull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

function boxOf(points) {
  let x1 = Infinity; let y1 = Infinity; let x2 = -Infinity; let y2 = -Infinity;
  for (const [x, y] of points) {
    x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y);
  }
  return { x1, y1, x2, y2 };
}

function gap(a, b) {
  const dx = Math.max(0, a.x1 - b.x2, b.x1 - a.x2);
  const dy = Math.max(0, a.y1 - b.y2, b.y1 - a.y2);
  return Math.hypot(dx, dy);
}

/**
 * The counted areas: the fields with an entry in the count (also those where nothing was
 * seen), grouped by distance, each with one outline a little outside its fields.
 * Returns [{ fieldIds, outline: [[x, y], ...], top: { x, y }, totals }], largest first.
 * @param {Array} fields    WORLD.fields
 * @param {object} entries  the counts of one count, by field id
 */
export function countedAreas(fields, entries, reach = AREA_REACH, margin = AREA_MARGIN) {
  const counted = fields.filter((f) => entries[f.id]).map((f) => {
    const pts = pointsOf(f.pts);
    return { id: f.id, pts, box: boxOf(pts) };
  });
  // Group fields that lie close together (union-find).
  const parent = counted.map((_, i) => i);
  const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  for (let i = 0; i < counted.length; i++) {
    for (let j = i + 1; j < counted.length; j++) {
      if (gap(counted[i].box, counted[j].box) <= reach) parent[root(i)] = root(j);
    }
  }
  const groups = new Map();
  counted.forEach((f, i) => {
    const r = root(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(f);
  });
  // Around each corner a small circle of points: the hull then keeps the margin all round.
  const ring = Array.from({ length: 12 }, (_, k) => [Math.cos(k * Math.PI / 6) * margin, Math.sin(k * Math.PI / 6) * margin]);
  const areas = [...groups.values()].map((group) => {
    const corners = [];
    for (const f of group) for (const [x, y] of f.pts) for (const [dx, dy] of ring) corners.push([x + dx, y + dy]);
    const outline = convexHull(corners);
    const topPoint = outline.reduce((a, b) => (b[1] < a[1] ? b : a));
    const totals = {};
    for (const k of SPECIES) totals[k] = group.reduce((sum, f) => sum + countOf(entries[f.id], k), 0);
    return { fieldIds: group.map((f) => f.id), outline, top: { x: topPoint[0], y: topPoint[1] }, totals };
  });
  return areas.sort((a, b) => b.fieldIds.length - a.fieldIds.length);
}

/**
 * The size of a counted area in hectares (CNT-12): every field whose middle lies inside its
 * outline, those where nothing was counted included, as the outline shows on the map.
 * @param {Array} fields        WORLD.fields
 * @param {Array} outline       [[x, y], ...] from countedAreas
 * @param {number} metresPerPx  metres per map pixel
 */
export function areaHectares(fields, outline, metresPerPx) {
  const box = boxOf(outline);
  let px = 0;
  for (const f of fields) {
    const c = Number.isFinite(f.cx) ? { x: f.cx, y: f.cy } : centroid(pointsOf(f.pts));
    if (c.x < box.x1 || c.x > box.x2 || c.y < box.y1 || c.y > box.y2) continue;
    if (pointInPolygon(c.x, c.y, outline)) px += polygonArea(f.pts);
  }
  return px * metresPerPx * metresPerPx / 10000;
}

/** The hectares of all counted areas of a count together. */
export function countedHectares(fields, areas, metresPerPx) {
  return areas.reduce((sum, a) => sum + areaHectares(fields, a.outline, metresPerPx), 0);
}

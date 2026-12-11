// Fields split in two by a line (TRQ-06), so half a field can go to one traque and the
// other half to another. The line runs through two points and is extended across the
// whole field; part 1 lies on one side of it, part 2 on the other. Pure: no DOM.
// In the database a field holds `cut: [{x, y}, {x, y}]`; `traque` is the traque of part 1
// and `traque2` that of part 2. Without a cut, `traque` is the traque of the whole field.

// A part smaller than this share of its field does not count: the line misses the field.
const MIN_SHARE = 0.02;

function parse(pts) {
  return String(pts).trim().split(/\s+/).map((xy) => xy.split(',').map(Number));
}

function area(p) {
  let twice = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    twice += x1 * y2 - x2 * y1;
  }
  return Math.abs(twice) / 2;
}

/** The centre of gravity of a polygon [[x, y], ...]; its first corner when it has no area. */
export function centroid(p) {
  let twice = 0; let cx = 0; let cy = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    const c = x1 * y2 - x2 * y1;
    twice += c;
    cx += (x1 + x2) * c;
    cy += (y1 + y2) * c;
  }
  if (Math.abs(twice) < 1e-9) return { x: p[0][0], y: p[0][1] };
  return { x: cx / (3 * twice), y: cy / (3 * twice) };
}

/** Whether `cut` is a line through two different points with numbers for coordinates. */
export function isCut(cut) {
  if (!Array.isArray(cut) || cut.length !== 2) return false;
  const [a, b] = cut;
  const ok = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  return ok(a) && ok(b) && (a.x !== b.x || a.y !== b.y);
}

/** Which side of the line a point lies on: 1 or 2. */
export function sideOf(cut, x, y) {
  const [a, b] = cut;
  return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= 0 ? 1 : 2;
}

/** The part of polygon `p` on one side of the line through a and b (1 or 2). */
export function clipToSide(p, a, b, side) {
  const s = side === 1 ? 1 : -1;
  const value = ([x, y]) => s * ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x));
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const cur = p[i];
    const next = p[(i + 1) % p.length];
    const vc = value(cur);
    const vn = value(next);
    if (vc >= 0) out.push(cur);
    if ((vc >= 0) !== (vn >= 0)) {
      const t = vc / (vc - vn);
      out.push([cur[0] + t * (next[0] - cur[0]), cur[1] + t * (next[1] - cur[1])]);
    }
  }
  return out;
}

/**
 * The two parts of a field cut by `cut`, as polygons [[x, y], ...], or null when the line
 * does not cut the field in two (it misses it, or one part is a sliver).
 */
export function splitPolygon(pts, cut) {
  if (!isCut(cut)) return null;
  const p = parse(pts);
  const whole = area(p);
  const [a, b] = cut;
  const one = clipToSide(p, a, b, 1);
  const two = clipToSide(p, a, b, 2);
  if (one.length < 3 || two.length < 3) return null;
  if (area(one) < MIN_SHARE * whole || area(two) < MIN_SHARE * whole) return null;
  return [one, two];
}

/**
 * Where the line of `cut` crosses the field: the two outermost crossings with its border,
 * for drawing the line and its handles. Null when the line misses the field.
 */
export function cutSegment(pts, cut) {
  if (!isCut(cut)) return null;
  const p = parse(pts);
  const [a, b] = cut;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let lo = Infinity; let hi = -Infinity;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    const ex = x2 - x1;
    const ey = y2 - y1;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) continue;
    // a + t (b - a) = p1 + u (p2 - p1)
    const t = ((x1 - a.x) * ey - (y1 - a.y) * ex) / den;
    const u = ((x1 - a.x) * dy - (y1 - a.y) * dx) / den;
    if (u < 0 || u > 1) continue;
    lo = Math.min(lo, t);
    hi = Math.max(hi, t);
  }
  if (!(hi > lo)) return null;
  return [{ x: a.x + lo * dx, y: a.y + lo * dy }, { x: a.x + hi * dx, y: a.y + hi * dy }];
}

const toPts = (poly) => poly.map(([x, y]) => Math.round(x * 10) / 10 + ',' + Math.round(y * 10) / 10).join(' ');
const cache = new Map();

/**
 * The pieces of the map that can be in a traque: a whole field, or each part of a split
 * field. { id, fieldId, part, pts, cx, cy, area, value } with id "v12" for a whole field
 * and "v12#1", "v12#2" for its parts; part is 0 for a whole field; value is what is
 * stored as its traque (traque or traque2).
 * @param {Array} fields      WORLD.fields
 * @param {object} fieldsData the documents in `fields`, by id
 */
export function fieldPieces(fields, fieldsData) {
  const pieces = [];
  for (const f of fields) {
    const d = fieldsData[f.id] || {};
    const parts = d.cut ? splitOf(f, d.cut) : null;
    if (!parts) {
      pieces.push({ id: f.id, fieldId: f.id, part: 0, pts: f.pts, cx: f.cx, cy: f.cy, area: null, value: d.traque });
      continue;
    }
    parts.forEach((poly, i) => {
      const c = centroid(poly);
      pieces.push({
        id: f.id + '#' + (i + 1), fieldId: f.id, part: i + 1, pts: toPts(poly), cx: c.x, cy: c.y, area: area(poly),
        value: i === 0 ? d.traque : d.traque2,
      });
    });
  }
  return pieces;
}

/** The parts of a field for a cut, remembered: the map is redrawn often. */
function splitOf(f, cut) {
  const key = f.id + ':' + JSON.stringify(cut);
  if (!cache.has(key)) {
    if (cache.size > 500) cache.clear();
    cache.set(key, splitPolygon(f.pts, cut));
  }
  return cache.get(key);
}

/** Whether a field is split in two by the line stored on it. */
export function isSplit(f, fieldData) {
  return Boolean(fieldData && fieldData.cut && splitOf(f, fieldData.cut));
}

/** The piece id for a field and a part: "v12" for a whole field, "v12#2" for part 2. */
export function pieceId(fieldId, part) {
  return part ? fieldId + '#' + part : fieldId;
}

/** The field id of a piece id. */
export function fieldOfPiece(id) {
  return String(id).split('#')[0];
}

/** The part a tap at (x, y) lands in: 0 for a field that is not split, else 1 or 2. */
export function partAt(fieldData, f, x, y) {
  if (!fieldData || !fieldData.cut || !splitOf(f, fieldData.cut)) return 0;
  return sideOf(fieldData.cut, x, y);
}

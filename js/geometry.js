// Pure functions: no DOM, no Firestore. Covered by tests/unit/geometry.test.js.

/** True when a field document has at least one animal counted. */
/** The count to show for a species: never missing and never below zero. */
export function countOf(d, species) {
  const n = Number(d && d[species]);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function hasCounts(d) {
  return countOf(d, 'hazen') + countOf(d, 'patrijzen') + countOf(d, 'fazanten') > 0;
}

/** New count after pressing + or -. A count never goes below zero (CNT-01). */
export function nextCount(current, delta) {
  return Math.max(0, (current || 0) + delta);
}

/**
 * The step to send as an atomic increment after pressing + or - (CNT-04).
 * `stored` is the value as synced, which can be negative when two people lowered the
 * same count at once; the next press then repairs it. 0 means there is nothing to send.
 */
export function countChange(stored, delta) {
  const raw = Number.isFinite(stored) ? stored : 0;
  return nextCount(Math.max(0, raw), delta) - raw;
}

/**
 * Zooms to newScale (clamped to the view's limits) while keeping the screen point
 * (cx, cy) on the same world point. Returns the new { scale, tx, ty }.
 */
export function zoomAround(view, newScale, cx, cy) {
  const scale = Math.max(view.minScale, Math.min(view.maxScale, newScale));
  const wx = (cx - view.tx) / view.scale;
  const wy = (cy - view.ty) / view.scale;
  return { scale, tx: cx - wx * scale, ty: cy - wy * scale };
}

/** Converts a point relative to the map viewport into world coordinates. */
export function screenToWorld(view, lx, ly) {
  return { x: (lx - view.tx) / view.scale, y: (ly - view.ty) / view.scale };
}

/** Projects GPS coordinates onto the map, using the bounding box of the map data. */
/**
 * New translation after the map area changed size, so the world point that was in the
 * middle stays in the middle at the same zoom (MAP-06). Sizes are { width, height }.
 */
export function keepCenterOnResize(view, oldSize, newSize) {
  return {
    tx: view.tx + (newSize.width - oldSize.width) / 2,
    ty: view.ty + (newSize.height - oldSize.height) / 2,
  };
}

export function projectLatLon(world, lat, lon) {
  const bb = world.bbox;
  const x = (lon - bb.lonMin) / (bb.lonMax - bb.lonMin) * world.w;
  const y = (bb.latMax - lat) / (bb.latMax - bb.latMin) * world.h;
  return { x, y };
}

export function isInsideBbox(bbox, lat, lon) {
  return !(lat < bbox.latMin || lat > bbox.latMax || lon < bbox.lonMin || lon > bbox.lonMax);
}

/** Great-circle distance in kilometres (haversine). */
export function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** The three corners of an arrowhead at (x2, y2), for an arrow from (x1, y1). */
export function arrowHead(x1, y1, x2, y2, headLen = 16) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  return [
    [x2, y2],
    [x2 - headLen * Math.cos(ang - 0.4), y2 - headLen * Math.sin(ang - 0.4)],
    [x2 - headLen * Math.cos(ang + 0.4), y2 - headLen * Math.sin(ang + 0.4)],
  ];
}

/** Horizontal offsets that centre `count` badges, `spacing` apart, on a field. */
export function badgeOffsets(count, spacing) {
  const totalW = (count - 1) * spacing;
  return Array.from({ length: count }, (_, i) => -totalW / 2 + i * spacing);
}

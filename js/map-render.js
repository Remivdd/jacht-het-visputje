// Draws the map as one large SVG. The static layers (tiles, ponds, streets, fields)
// are built once; badges, pins and drawings are redrawn when their data changes.
import { $, svgEl, setHref } from './dom.js';
import { WORLD } from './world-data.js';
import { state } from './state.js';
import { SPECIES, SPECIES_COLORS, PIN_COLOR, PIN_TYPES } from './config.js';
import { hasCounts, countOf, arrowHead, badgeOffsets } from './geometry.js';
import {
  traqueOf, traqueColor, traqueDay, traqueTextColor, traqueGroups, boundsOf, ringStrokeWidth, drawingTraques, TRAQUE_GAP,
} from './traques.js';
import { LEGACY_COUNT } from './counts.js';
import { isDayShown } from './traque-days.js';

/** The traques of the days shown in the legend (TRQ-05). */
function shownTraques() {
  return traqueGroups(WORLD.fields, state.fieldsData).filter((t) => isDayShown(t.day));
}

/** The counts of the count chosen in the overview, by field id; null when none is shown. */
function shownCounts() {
  if (!state.shownCount) return null;
  if (state.shownCount === LEGACY_COUNT) return state.fieldsData;
  return state.countEntries[state.shownCount] || {};
}

/** A group with one <image> per tile; also used for the printed map. */
export function imageLayer(tiles) {
  const g = svgEl('g');
  tiles.forEach((tile) => {
    if (!tile.url) return;
    const img = svgEl('image');
    setHref(img, tile.url);
    img.setAttribute('x', tile.x); img.setAttribute('y', tile.y);
    img.setAttribute('width', tile.w); img.setAttribute('height', tile.h);
    img.setAttribute('preserveAspectRatio', 'none');
    g.appendChild(img);
  });
  return g;
}

export function renderWorld() {
  const worldEl = $('#world');
  worldEl.innerHTML = '';
  worldEl.style.width = WORLD.w + 'px';
  worldEl.style.height = WORLD.h + 'px';

  const svg = svgEl('svg', { viewBox: '0 0 ' + WORLD.w + ' ' + WORLD.h, width: WORLD.w, height: WORLD.h });
  svg.appendChild(svgEl('rect', { x: 0, y: 0, width: WORLD.w, height: WORLD.h, fill: '#9a9a8e' }));

  // Grey background outside the hunting grounds, then the aerial photos on top.
  svg.appendChild(imageLayer(WORLD.bgTiles || []));
  svg.appendChild(imageLayer(WORLD.tiles));

  const waterG = svgEl('g', { id: 'waterG' });
  (WORLD.waterBodies || []).forEach((w) => {
    const p = svgEl('polygon', { points: w.pts, class: 'water-body' });
    p.dataset.id = w.id;
    waterG.appendChild(p);
  });
  svg.appendChild(waterG);

  const labelsG = svgEl('g', { id: 'labelsG' });
  (WORLD.streetLabels || []).forEach((l) => {
    const t = svgEl('text', {
      class: 'street-label', x: l.x, y: l.y, 'font-size': '13',
      transform: 'rotate(' + l.angle + ' ' + l.x + ' ' + l.y + ')',
    });
    t.textContent = l.name;
    labelsG.appendChild(t);
  });
  svg.appendChild(labelsG);

  const fieldsG = svgEl('g', { id: 'fieldsG' });
  WORLD.fields.forEach((f) => {
    const p = svgEl('polygon', { points: f.pts, class: 'field-shape' });
    p.dataset.id = f.id;
    if (state.fieldsData[f.id] && hasCounts(state.fieldsData[f.id])) p.classList.add('has-data');
    fieldsG.appendChild(p);
  });
  svg.appendChild(fieldsG);

  // Dynamic layers, filled by the render functions below. Order = drawing order.
  svg.appendChild(svgEl('g', { id: 'traqueG' }));
  svg.appendChild(svgEl('g', { id: 'badgesG' }));
  svg.appendChild(svgEl('g', { id: 'pinsG' }));
  svg.appendChild(svgEl('g', { id: 'drawG' }));
  const meG = svgEl('g', { id: 'meG' });
  meG.style.pointerEvents = 'none';
  svg.appendChild(meG);

  worldEl.appendChild(svg);
}

/**
 * Gives the fields of a traque a thin, soft outline in its colour (TRQ-02); the line
 * around the whole traque is drawn by renderTraques. While a count is shown, fields with
 * a count get an orange outline (CNT-03).
 */
export function refreshFieldOutlines() {
  const counts = shownCounts();
  document.querySelectorAll('.field-shape').forEach((p) => {
    const fd = state.fieldsData[p.dataset.id];
    p.classList.toggle('has-data', !!(counts && hasCounts(counts[p.dataset.id])));
    const code = traqueOf(fd);
    const color = code !== null && isDayShown(traqueDay(code)) ? traqueColor(code) : null;
    p.classList.toggle('in-traque', color !== null);
    if (color) p.style.setProperty('--traque', color);
    else p.style.removeProperty('--traque');
  });
}

/**
 * One line around each traque, a little outside its fields, so it reads as one area
 * (TRQ-02): the fields widened by the gap plus the line, with the fields widened by the
 * gap cut out by a mask. Fields close together merge into one outline.
 */
export function traqueRing(t, fields, maskPrefix = 'traqueMask') {
  const ring = svgEl('g', { class: 'traque-ring' });
  ring.dataset.traque = t.code;
  const box = boundsOf(fields, 600);
  const maskId = maskPrefix + t.code;
  const mask = svgEl('mask', { id: maskId, maskUnits: 'userSpaceOnUse', x: box.x, y: box.y, width: box.w, height: box.h });
  mask.appendChild(svgEl('rect', { x: box.x, y: box.y, width: box.w, height: box.h, fill: '#fff' }));
  const inner = svgEl('g', { fill: '#000', stroke: '#000', 'stroke-width': 2 * TRAQUE_GAP, 'stroke-linejoin': 'round' });
  const outer = svgEl('g', { class: 'traque-ring-line', fill: t.color, stroke: t.color, 'stroke-linejoin': 'round', mask: 'url(#' + maskId + ')' });
  for (const f of fields) {
    inner.appendChild(svgEl('polygon', { points: f.pts }));
    outer.appendChild(svgEl('polygon', { points: f.pts }));
  }
  mask.appendChild(inner);
  ring.append(mask, outer);
  return ring;
}

/** Keeps the line around the traques equally thick on screen at every zoom. */
export function updateTraqueLines() {
  const g = document.getElementById('traqueRingsG');
  if (g) g.setAttribute('stroke-width', ringStrokeWidth(state.scale));
}

/**
 * The code of a traque (1A) in a rounded label of its colour, centred on (x, y), `size`
 * map pixels high. Also used for the printed map.
 */
export function traqueLabel(t, x, y, size, outline) {
  const grp = svgEl('g', { class: 'traque-badge', transform: 'translate(' + x + ',' + y + ')' });
  grp.dataset.traque = t.code;
  const font = size;
  const w = Math.max(size * 2, font * 0.62 * t.code.length + size);
  grp.appendChild(svgEl('rect', {
    x: -w / 2, y: -size, width: w, height: 2 * size, rx: size, class: 'traque-circle', fill: t.color,
    ...(outline ? { stroke: '#fff', 'stroke-width': outline } : {}),
  }));
  const text = svgEl('text', { class: 'traque-text', 'font-size': font, fill: traqueTextColor(t.color) });
  text.textContent = t.code;
  grp.appendChild(text);
  return grp;
}

/** Each traque of a shown day: one line around it, and its code once, in its colour. */
export function renderTraques() {
  const g = document.getElementById('traqueG');
  if (!g) return;
  g.innerHTML = '';
  const groups = shownTraques();
  const rings = svgEl('g', { id: 'traqueRingsG' });
  for (const t of groups) {
    rings.appendChild(traqueRing(t, WORLD.fields.filter((f) => t.fieldIds.includes(f.id))));
  }
  g.appendChild(rings);
  updateTraqueLines();
  groups.forEach((t) => g.appendChild(traqueLabel(t, t.label.x, t.label.y, 30)));
}

const SPECIES_ICONS = { hazen: 'ico-haas', patrijzen: 'ico-patrijs', fazanten: 'ico-fasant' };

/**
 * For the count that is shown (CNT-03): per counted species a small label with a hare,
 * partridge or pheasant and the number, centred on the field, or just below the traque
 * number when that sits on the same field. Nothing when no count is shown.
 */
export function renderBadges() {
  const g = document.getElementById('badgesG');
  if (!g) return;
  g.innerHTML = '';
  const counts = shownCounts();
  if (!counts) return;
  const traqueLabels = new Set(shownTraques().map((t) => t.label.id));
  WORLD.fields.forEach((f) => {
    const d = counts[f.id];
    if (!d || !hasCounts(d)) return;
    const present = SPECIES.filter((k) => countOf(d, k) > 0);
    const offsets = badgeOffsets(present.length, 64);
    const y = f.cy + (traqueLabels.has(f.id) ? 50 : 0);
    present.forEach((k, i) => {
      const grp = svgEl('g', { class: 'count-badge', transform: 'translate(' + (f.cx + offsets[i]) + ',' + y + ')' });
      grp.dataset.species = k;
      grp.appendChild(svgEl('rect', { x: -29, y: -16, width: 58, height: 32, rx: 16, class: 'badge-circle', fill: SPECIES_COLORS[k] }));
      const icon = svgEl('use', { x: -25, y: -10, width: 20, height: 20, fill: '#fff' });
      setHref(icon, '#' + SPECIES_ICONS[k]);
      grp.appendChild(icon);
      const t = svgEl('text', { class: 'badge-text', 'font-size': '19', x: 10 });
      t.textContent = countOf(d, k);
      grp.appendChild(t);
      g.appendChild(grp);
    });
  });
}

export function renderPins() {
  const g = document.getElementById('pinsG');
  if (!g) return;
  g.innerHTML = '';
  state.pins.forEach((p) => {
    const meta = PIN_TYPES[p.type] || PIN_TYPES.opmerking;
    const grp = svgEl('g', { class: 'pin-hit', transform: 'translate(' + p.x + ',' + p.y + ')' });
    grp.dataset.id = p.id;
    grp.appendChild(svgEl('circle', {
      r: 15, fill: PIN_COLOR, stroke: '#fff', 'stroke-width': 2.5, 'vector-effect': 'non-scaling-stroke',
    }));
    const use = svgEl('use', {
      x: -9, y: -9, width: 18, height: 18, fill: '#fff', stroke: '#fff', 'stroke-width': 0.3,
    });
    setHref(use, '#' + meta.icon);
    grp.appendChild(use);
    grp.style.cursor = 'pointer';
    g.appendChild(grp);
  });
}

/** Arrows and dots; those of a traque of a hidden day stay hidden with it (TRQ-05). */
export function renderDrawings() {
  const g = document.getElementById('drawG');
  if (!g) return;
  g.innerHTML = '';
  const belongs = drawingTraques(state.drawings, traqueGroups(WORLD.fields, state.fieldsData), WORLD.fields);
  state.drawings.forEach((d) => {
    const code = belongs.get(d.id);
    if (code && !isDayShown(traqueDay(code))) return;
    const color = d.color || '#dc2626';
    if (d.type === 'dot') {
      const [{ x, y }] = d.points;
      const c = svgEl('circle', {
        cx: x, cy: y, r: 9, fill: color, stroke: '#fff', 'stroke-width': 2,
        'vector-effect': 'non-scaling-stroke', class: 'drawing-hit',
      });
      c.dataset.id = d.id;
      c.style.cursor = 'pointer';
      g.appendChild(c);
    } else if (d.type === 'arrow') {
      const [{ x: x1, y: y1 }, { x: x2, y: y2 }] = d.points;
      const grp = svgEl('g', { class: 'drawing-hit' });
      grp.dataset.id = d.id;
      grp.style.cursor = 'pointer';
      grp.appendChild(svgEl('line', {
        x1, y1, x2, y2, stroke: color, 'stroke-width': 4,
        'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke',
      }));
      const head = arrowHead(x1, y1, x2, y2).map((pt) => pt.join(',')).join(' ');
      grp.appendChild(svgEl('polygon', { points: head, fill: color }));
      // Wide invisible line on top, so the arrow is easy to tap.
      grp.appendChild(svgEl('line', {
        x1, y1, x2, y2, stroke: 'transparent', 'stroke-width': 22, 'vector-effect': 'non-scaling-stroke',
      }));
      g.appendChild(grp);
    }
  });
}

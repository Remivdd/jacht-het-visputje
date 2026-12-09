// Draws the map as one large SVG. The static layers (tiles, ponds, streets, fields)
// are built once; badges, pins and drawings are redrawn when their data changes.
import { $, svgEl, setHref } from './dom.js';
import { WORLD } from './world-data.js';
import { state } from './state.js';
import { SPECIES, SPECIES_COLORS, PIN_COLOR, PIN_TYPES } from './config.js';
import { hasCounts, countOf, arrowHead, badgeOffsets } from './geometry.js';
import { traqueOf, traqueColor, traqueTextColor, traqueGroups } from './traques.js';

function imageLayer(tiles) {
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
 * Colours the fields of a traque (TRQ-02), and marks fields that have a count with an
 * orange outline.
 */
export function refreshFieldOutlines() {
  document.querySelectorAll('.field-shape').forEach((p) => {
    const fd = state.fieldsData[p.dataset.id];
    p.classList.toggle('has-data', !!(fd && hasCounts(fd)));
    const color = traqueColor(traqueOf(fd));
    p.classList.toggle('in-traque', color !== null);
    if (color) p.style.setProperty('--traque', color);
    else p.style.removeProperty('--traque');
  });
}

/** The number of each traque once, in a circle of its colour, on its largest field. */
export function renderTraques() {
  const g = document.getElementById('traqueG');
  if (!g) return;
  g.innerHTML = '';
  traqueGroups(WORLD.fields, state.fieldsData).forEach((t) => {
    const grp = svgEl('g', { class: 'traque-badge', transform: 'translate(' + t.label.x + ',' + t.label.y + ')' });
    grp.dataset.traque = t.number;
    grp.appendChild(svgEl('circle', { r: 30, class: 'traque-circle', fill: t.color }));
    const text = svgEl('text', { class: 'traque-text', 'font-size': '30', fill: traqueTextColor(t.color) });
    text.textContent = t.number;
    grp.appendChild(text);
    g.appendChild(grp);
  });
}

/** One coloured badge per counted species, centred on the field (CNT-03). */
export function renderBadges() {
  const g = document.getElementById('badgesG');
  if (!g) return;
  g.innerHTML = '';
  WORLD.fields.forEach((f) => {
    const d = state.fieldsData[f.id];
    if (!d || !hasCounts(d)) return;
    const present = SPECIES.filter((k) => countOf(d, k) > 0);
    const offsets = badgeOffsets(present.length, 42);
    present.forEach((k, i) => {
      const grp = svgEl('g', { transform: 'translate(' + (f.cx + offsets[i]) + ',' + f.cy + ')' });
      grp.appendChild(svgEl('circle', { r: 20, class: 'badge-circle', fill: SPECIES_COLORS[k] }));
      const t = svgEl('text', { class: 'badge-text', 'font-size': '20' });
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

export function renderDrawings() {
  const g = document.getElementById('drawG');
  if (!g) return;
  g.innerHTML = '';
  state.drawings.forEach((d) => {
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

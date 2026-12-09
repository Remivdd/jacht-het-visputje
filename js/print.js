// Printing what is hunted on a day (PRT-01, PRT-02): pick fields or whole traques on the
// map, look at the pages, then print them or save them as a pdf with the browser's own
// print window. Page 1 is the aerial photo around the chosen fields with the traques,
// arrows, dots and pins; the next pages list the chosen fields per traque.
import { $, svgEl, setHref } from './dom.js';
import { WORLD } from './world-data.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { SPECIES, SPECIES_COLORS, PIN_COLOR, PIN_TYPES, TERRITORY_NAMES } from './config.js';
import { hasCounts, countOf, arrowHead } from './geometry.js';
import {
  traqueGroups, traqueTextColor, boundsOf, ringStrokeWidth, TRAQUE_GAP, TRAQUE_PRINT_LINE,
} from './traques.js';
import { LEGACY_COUNT, isoDate, formatDate, parseDateInput, sortCounts } from './counts.js';
import {
  MM, PAGE, chooseLayout, metresPerPixel, scaleBar, overlaps, printGroups, hectares, dayAndDate, pdfTitle,
} from './print-layout.js';
import { imageLayer, traqueRing } from './map-render.js';
import { flyToFields } from './map-view.js';
import { setMode } from './mode.js';
import { closeSheet } from './sheet.js';
import { hidePopover } from './popover.js';
import { cancelArrowPoint, closeDrawToolbar } from './drawings.js';

const SPECIES_ICONS = { hazen: 'ico-haas', patrijzen: 'ico-patrijs', fazanten: 'ico-fasant' };

// Sizes on paper, in CSS pixels (96 per inch), for the things drawn on the printed map.
const SIZE = {
  numberRadius: 9, numberFont: 11, labelFont: 9, labelHeight: 13,
  badgeWidth: 31, badgeHeight: 13, badgeFont: 8.5, gap: 2.5,
  pinRadius: 6.5, dotRadius: 4.2, arrowWidth: 2.6, arrowHead: 9,
  streetFont: 8.5, fieldLine: 0.6, chosenLine: 1.6, waterLine: 1.2,
};

/** The fields chosen to print, by id. Kept while going from the pages back to the map. */
const picked = new Set();
let images = [];
let savedTitle = null;

const worldField = (id) => WORLD.fields.find((f) => f.id === id);

// ---------- choosing the fields ----------

function markPicked() {
  document.querySelectorAll('.field-shape').forEach((p) => p.classList.toggle('print-pick', picked.has(p.dataset.id)));
}

/** The traque buttons in the bar, and how many fields are chosen. */
export function refreshPrintBar() {
  if (state.mode !== 'print-select') return;
  const chips = $('#printChips');
  chips.innerHTML = '';
  const groups = traqueGroups(WORLD.fields, state.fieldsData);
  for (const t of groups) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'print-chip';
    b.dataset.traque = t.number;
    b.style.setProperty('--chip', t.color);
    b.style.setProperty('--chip-ink', traqueTextColor(t.color));
    b.textContent = TEXT.printTraqueChip(t.number);
    b.setAttribute('aria-pressed', String(t.fieldIds.every((id) => picked.has(id))));
    b.onclick = () => toggleTraque(t);
    chips.append(b);
  }
  $('#printNoTraques').hidden = groups.length > 0;
  $('#printBarHint').textContent = picked.size ? TEXT.printPicked(picked.size) : TEXT.printPickHint;
  $('#printNext').disabled = picked.size === 0;
  $('#printClear').disabled = picked.size === 0;
  markPicked();
}

/** A whole traque at once: all its fields, or none when they were all chosen already. */
function toggleTraque(t) {
  const all = t.fieldIds.every((id) => picked.has(id));
  for (const id of t.fieldIds) {
    if (all) picked.delete(id); else picked.add(id);
  }
  // Show the chosen fields above the bar.
  if (!all) flyToFields([...picked].map(worldField).filter(Boolean), $('#printBar').offsetHeight + 24);
  refreshPrintBar();
}

/** A tap on a field while choosing: in or out. */
export function togglePrintField(id) {
  if (picked.has(id)) picked.delete(id); else picked.add(id);
  refreshPrintBar();
}

function startChoosing() {
  cancelArrowPoint();
  closeDrawToolbar();
  closeSheet();
  hidePopover();
  $('#countsPanel').classList.remove('show');
  $('#infoPanel').classList.remove('show');
  $('#accountPanel').classList.remove('show');
  setMode('print-select');
  document.body.classList.add('print-select');
  $('#printBar').hidden = false;
  refreshPrintBar();
}

function stopChoosing() {
  setMode('view');
  document.body.classList.remove('print-select');
  $('#printBar').hidden = true;
  document.querySelectorAll('.field-shape.print-pick').forEach((p) => p.classList.remove('print-pick'));
}

// ---------- the printed map ----------

/** The counts chosen in the options, by field id, or null for none. */
function chosenCounts() {
  const id = $('#printCountSel').value;
  if (!id) return null;
  if (id === LEGACY_COUNT) return state.fieldsData;
  return state.countEntries[id] || {};
}

function chosenCountName() {
  const sel = $('#printCountSel');
  return sel.value ? sel.options[sel.selectedIndex].textContent : '';
}

/** Waits for an <image> on the printed map, so the photo is in before printing. */
function track(layer) {
  for (const img of layer.querySelectorAll('image')) {
    images.push(new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    }));
  }
  return layer;
}

/**
 * What stands on a field, stacked in its middle: the traque number (on the largest field
 * of a traque), the label of a chosen field (3a), and the counted animals.
 */
function fieldStack(f, items, px) {
  const g = svgEl('g', { class: 'print-stack' });
  const heights = items.map((it) => it.height);
  const total = heights.reduce((a, b) => a + b, 0) + SIZE.gap * (items.length - 1);
  let y = f.cy - px(total) / 2;
  for (const it of items) {
    const mid = y + px(it.height) / 2;
    g.append(it.draw(f.cx, mid));
    y += px(it.height + SIZE.gap);
  }
  return g;
}

function numberItem(t, px) {
  return {
    height: 2 * SIZE.numberRadius,
    draw(x, y) {
      const g = svgEl('g', { class: 'print-number' });
      g.dataset.traque = t.number;
      g.append(svgEl('circle', { cx: x, cy: y, r: px(SIZE.numberRadius), fill: t.color, stroke: '#fff', 'stroke-width': px(1.4) }));
      const text = svgEl('text', { x, y, 'font-size': px(SIZE.numberFont), fill: traqueTextColor(t.color), class: 'print-number-text' });
      text.textContent = t.number;
      g.append(text);
      return g;
    },
  };
}

function labelItem(label, color, px) {
  const width = 7 + 6 * label.length;
  return {
    height: SIZE.labelHeight,
    draw(x, y) {
      const g = svgEl('g', { class: 'print-field-label' });
      g.dataset.label = label;
      g.append(svgEl('rect', {
        x: x - px(width) / 2, y: y - px(SIZE.labelHeight) / 2, width: px(width), height: px(SIZE.labelHeight),
        rx: px(3), fill: '#fff', stroke: color || '#3c4034', 'stroke-width': px(1),
      }));
      const text = svgEl('text', { x, y, 'font-size': px(SIZE.labelFont), class: 'print-label-text' });
      text.textContent = label;
      g.append(text);
      return g;
    },
  };
}

function badgesItem(d, px) {
  const present = SPECIES.filter((k) => countOf(d, k) > 0);
  const w = SIZE.badgeWidth;
  return {
    height: SIZE.badgeHeight,
    draw(x, y) {
      const g = svgEl('g', { class: 'print-badges' });
      present.forEach((k, i) => {
        const bx = x + px((i - (present.length - 1) / 2) * (w + 2));
        const b = svgEl('g', { class: 'print-badge' });
        b.dataset.species = k;
        b.append(svgEl('rect', {
          x: bx - px(w) / 2, y: y - px(SIZE.badgeHeight) / 2, width: px(w), height: px(SIZE.badgeHeight),
          rx: px(SIZE.badgeHeight / 2), fill: SPECIES_COLORS[k], stroke: '#fff', 'stroke-width': px(1),
        }));
        const icon = svgEl('use', { x: bx - px(w / 2 - 2), y: y - px(4.5), width: px(9), height: px(9), fill: '#fff' });
        setHref(icon, '#' + SPECIES_ICONS[k]);
        b.append(icon);
        const t = svgEl('text', { x: bx + px(4.5), y, 'font-size': px(SIZE.badgeFont), class: 'print-badge-text' });
        t.textContent = countOf(d, k);
        b.append(t);
        g.append(b);
      });
      return g;
    },
  };
}

function fieldBox(f) {
  if (!f.box) f.box = boundsOf([f]);
  return f.box;
}

function buildMap(layout, groups, counts) {
  const { crop, scale, box } = layout;
  const px = (n) => n / scale;
  const svg = svgEl('svg', {
    viewBox: crop.x + ' ' + crop.y + ' ' + crop.w + ' ' + crop.h, class: 'print-map', preserveAspectRatio: 'xMidYMid slice',
  });
  svg.style.width = box.w + 'mm';
  svg.style.height = box.h + 'mm';
  svg.append(svgEl('rect', { x: crop.x, y: crop.y, width: crop.w, height: crop.h, fill: '#9a9a8e' }));
  svg.append(track(imageLayer((WORLD.bgTiles || []).filter((t) => overlaps(crop, t)))));
  svg.append(track(imageLayer(WORLD.tiles.filter((t) => overlaps(crop, t)))));

  for (const w of WORLD.waterBodies || []) {
    svg.append(svgEl('polygon', { points: w.pts, fill: 'rgba(43,111,163,.35)', stroke: '#2b6fa3', 'stroke-width': px(SIZE.waterLine) }));
  }
  const visible = WORLD.fields.filter((f) => overlaps(crop, fieldBox(f)));
  const outlines = svgEl('g', { fill: 'none', stroke: 'rgba(255,255,255,.55)', 'stroke-width': px(SIZE.fieldLine), 'stroke-linejoin': 'round' });
  for (const f of visible) outlines.append(svgEl('polygon', { points: f.pts }));
  svg.append(outlines);

  // Everything around the chosen fields a little paler, so the hunted part stands out.
  const chosen = groups.flatMap((g) => g.fields.map((f) => worldField(f.id)));
  const fade = svgEl('mask', { id: 'printFade', maskUnits: 'userSpaceOnUse', x: crop.x, y: crop.y, width: crop.w, height: crop.h });
  fade.append(svgEl('rect', { x: crop.x, y: crop.y, width: crop.w, height: crop.h, fill: '#fff' }));
  const holes = svgEl('g', { fill: '#000', stroke: '#000', 'stroke-width': 2 * TRAQUE_GAP, 'stroke-linejoin': 'round' });
  for (const f of chosen) holes.append(svgEl('polygon', { points: f.pts }));
  fade.append(holes);
  svg.append(fade);
  svg.append(svgEl('rect', { x: crop.x, y: crop.y, width: crop.w, height: crop.h, fill: '#fff', opacity: 0.42, mask: 'url(#printFade)', class: 'print-fade' }));

  // The line around each traque on the map, as on screen but a little thicker.
  const traques = traqueGroups(WORLD.fields, state.fieldsData)
    .map((t) => ({ ...t, fields: t.fieldIds.map(worldField) }))
    .filter((t) => overlaps(crop, boundsOf(t.fields, TRAQUE_GAP)));
  const rings = svgEl('g', { 'stroke-width': ringStrokeWidth(scale, TRAQUE_PRINT_LINE) });
  for (const t of traques) rings.append(traqueRing(t, t.fields, 'printTraqueMask'));
  svg.append(rings);

  // The chosen fields: a soft line in their traque colour, or white without a traque.
  for (const g of groups) {
    const line = svgEl('g', {
      fill: 'none', stroke: g.color || '#fff', 'stroke-opacity': g.color ? 0.7 : 0.95,
      'stroke-width': px(g.color ? 0.9 : SIZE.chosenLine), 'stroke-linejoin': 'round', class: 'print-chosen',
    });
    for (const f of g.fields) line.append(svgEl('polygon', { points: worldField(f.id).pts }));
    svg.append(line);
  }

  const streets = svgEl('g', { class: 'print-streets' });
  for (const l of WORLD.streetLabels || []) {
    if (l.x < crop.x || l.x > crop.x + crop.w || l.y < crop.y || l.y > crop.y + crop.h) continue;
    const t = svgEl('text', {
      class: 'print-street', x: l.x, y: l.y, 'font-size': px(SIZE.streetFont), 'stroke-width': px(2.4),
      transform: 'rotate(' + l.angle + ' ' + l.x + ' ' + l.y + ')',
    });
    t.textContent = l.name;
    streets.append(t);
  }
  svg.append(streets);

  const drawings = svgEl('g', { class: 'print-drawings' });
  for (const d of state.drawings) {
    const color = d.color || '#dc2626';
    if (d.type === 'dot') {
      const [{ x, y }] = d.points;
      drawings.append(svgEl('circle', { cx: x, cy: y, r: px(SIZE.dotRadius), fill: color, stroke: '#fff', 'stroke-width': px(1.2), class: 'print-dot' }));
    } else if (d.type === 'arrow') {
      const [{ x: x1, y: y1 }, { x: x2, y: y2 }] = d.points;
      const a = svgEl('g', { class: 'print-arrow' });
      const head = arrowHead(x1, y1, x2, y2, px(SIZE.arrowHead));
      // The line stops at the base of the head, so the point stays sharp.
      const back = Math.hypot(x2 - x1, y2 - y1);
      const k = back > 0 ? Math.max(0, 1 - px(SIZE.arrowHead) * 0.6 / back) : 1;
      a.append(svgEl('line', {
        x1, y1, x2: x1 + (x2 - x1) * k, y2: y1 + (y2 - y1) * k, stroke: color, 'stroke-width': px(SIZE.arrowWidth), 'stroke-linecap': 'round',
      }));
      a.append(svgEl('polygon', { points: head.map((p) => p.join(',')).join(' '), fill: color }));
      drawings.append(a);
    }
  }
  svg.append(drawings);

  const pins = svgEl('g', { class: 'print-pins' });
  for (const p of state.pins) {
    const meta = PIN_TYPES[p.type] || PIN_TYPES.opmerking;
    const g = svgEl('g', { class: 'print-pin' });
    g.dataset.type = p.type;
    g.append(svgEl('circle', { cx: p.x, cy: p.y, r: px(SIZE.pinRadius), fill: PIN_COLOR, stroke: '#fff', 'stroke-width': px(1.2) }));
    const use = svgEl('use', { x: p.x - px(4), y: p.y - px(4), width: px(8), height: px(8), fill: '#fff' });
    setHref(use, '#' + meta.icon);
    g.append(use);
    pins.append(g);
  }
  svg.append(pins);

  // Per field: the traque number, the label and the counts, stacked so they never overlap.
  const labels = new Map();
  for (const g of groups) for (const f of g.fields) labels.set(f.id, { label: f.label, color: g.color, single: g.fields.length === 1 && g.number !== null });
  const stacks = new Map();
  const add = (id, item) => { if (!stacks.has(id)) stacks.set(id, []); stacks.get(id).push(item); };
  for (const t of traques) add(t.label.id, numberItem(t, px));
  for (const [id, l] of labels) {
    if (!l.single) add(id, labelItem(l.label, l.color, px));
    if (counts && hasCounts(counts[id])) add(id, badgesItem(counts[id], px));
  }
  const top = svgEl('g', { class: 'print-stacks' });
  for (const [id, items] of stacks) top.append(fieldStack(worldField(id), items, px));
  svg.append(top);
  return svg;
}

// ---------- the pages ----------

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function sheet(orientation, extra) {
  return el('section', 'print-sheet ' + orientation + ' ' + extra);
}

function header(title, date, sub) {
  const h = el('div', 'print-head');
  const left = el('div');
  left.append(el('div', 'print-title', title));
  if (sub) left.append(el('div', 'print-sub', sub));
  h.append(left, el('div', 'print-date', dayAndDate(date)));
  return h;
}

function speciesIcon(k) {
  const svg = svgEl('svg', { viewBox: '0 0 24 24', class: 'print-icon' });
  svg.style.background = SPECIES_COLORS[k];
  const use = svgEl('use', {});
  setHref(use, '#' + SPECIES_ICONS[k]);
  svg.append(use);
  return svg;
}

function totalsOf(fields, counts) {
  const sum = { hazen: 0, patrijzen: 0, fazanten: 0 };
  for (const f of fields) for (const k of SPECIES) sum[k] += countOf(counts[f.id], k);
  return sum;
}

function totalsSpan(sum) {
  const span = el('span', 'print-totals');
  for (const k of SPECIES) {
    const one = el('span', 'print-total');
    one.dataset.species = k;
    one.append(speciesIcon(k), document.createTextNode(String(sum[k])));
    span.append(one);
  }
  return span;
}

function footer(layout, groups, counts, mPerPx) {
  const f = el('div', 'print-foot');
  const legend = el('div', 'print-legend');
  for (const g of groups) {
    if (g.number === null) continue;
    const item = el('span', 'print-legend-item');
    const dot = el('span', 'print-dot', String(g.number));
    dot.style.background = g.color;
    dot.style.color = traqueTextColor(g.color);
    item.append(dot, document.createTextNode(TEXT.printTraque(g.number)));
    legend.append(item);
  }
  const { crop } = layout;
  const types = new Set(state.pins.filter((p) => p.x >= crop.x && p.x <= crop.x + crop.w && p.y >= crop.y && p.y <= crop.y + crop.h).map((p) => p.type));
  for (const [type, meta] of Object.entries(PIN_TYPES)) {
    if (!types.has(type)) continue;
    const item = el('span', 'print-legend-item');
    const icon = svgEl('svg', { viewBox: '0 0 24 24', class: 'print-icon' });
    icon.style.background = PIN_COLOR;
    const use = svgEl('use', {});
    setHref(use, '#' + meta.icon);
    icon.append(use);
    item.append(icon, document.createTextNode(meta.label));
    legend.append(item);
  }
  if (counts) {
    const item = el('span', 'print-legend-item', TEXT.printCountLine(chosenCountName()) + ': ');
    item.append(totalsSpan(totalsOf(groups.flatMap((g) => g.fields), counts)));
    legend.append(item);
  }
  const bar = scaleBar(mPerPx, layout.scale);
  const scale = el('div', 'print-scale');
  const line = el('div', 'print-scale-bar');
  line.style.width = bar.mm + 'mm';
  scale.append(line, el('span', '', bar.label));
  const north = el('div', 'print-north');
  north.innerHTML = '<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1 17 22 10 17 3 22z"/></svg>';
  north.append(el('span', '', TEXT.printNorth));
  const right = el('div', 'print-foot-right');
  right.append(scale, north);
  f.append(legend, right);
  f.append(el('div', 'print-made', TEXT.printMadeOn(formatDate(isoDate()))));
  return f;
}

function sectionFor(g, counts, continued) {
  const sec = el('section', 'print-group');
  sec.dataset.traque = g.number === null ? '' : g.number;
  const h = el('h2');
  if (g.number !== null) {
    const dot = el('span', 'print-dot', String(g.number));
    dot.style.background = g.color;
    dot.style.color = traqueTextColor(g.color);
    h.append(dot);
  }
  h.append(document.createTextNode((g.number === null ? TEXT.printNoTraque : TEXT.printTraque(g.number)) + (continued ? TEXT.printContinued : '')));
  const mPerPx = metresPerPixel(WORLD);
  const area = g.fields.reduce((a, f) => a + f.area, 0);
  const meta = el('span', 'print-group-meta', TEXT.printFieldCount(g.fields.length) + ', ' + hectares(area, mPerPx));
  h.append(meta);
  if (counts) h.append(totalsSpan(totalsOf(g.fields, counts)));
  const table = el('table');
  const head = el('tr');
  for (const c of TEXT.printColumns) head.append(el('th', '', c));
  if (counts) for (const k of SPECIES) head.append(el('th', 'print-num', TEXT.printSpeciesShort[k]));
  table.append(el('thead'));
  table.tHead.append(head);
  const body = el('tbody');
  table.append(body);
  sec.append(h, table);
  return { el: sec, body };
}

function rowFor(f, counts) {
  const tr = el('tr');
  tr.dataset.id = f.id;
  tr.append(
    el('td', 'print-label', f.label),
    el('td', '', f.gewas),
    el('td', 'print-area', hectares(f.area, metresPerPixel(WORLD))),
    el('td', '', TERRITORY_NAMES[f.territory] || ''),
    el('td', 'print-notes', f.notes),
  );
  if (counts) for (const k of SPECIES) tr.append(el('td', 'print-num', String(countOf(counts[f.id], k))));
  return tr;
}

/** The list of the chosen fields per traque, over as many sheets as it needs. */
function buildList(pages, orientation, groups, counts, title, date) {
  const overflow = (body) => body.scrollHeight > body.clientHeight + 1;
  let body;
  const newSheet = () => {
    const s = sheet(orientation, 'print-list');
    s.append(header(TEXT.printListTitle, date, title));
    body = el('div', 'print-list-body');
    s.append(body);
    pages.append(s);
  };
  newSheet();
  for (const g of groups) {
    let sec = sectionFor(g, counts, false);
    body.append(sec.el);
    for (const f of g.fields) {
      const row = rowFor(f, counts);
      sec.body.append(row);
      if (!overflow(body)) continue;
      if (sec.body.children.length > 1) {
        // The rest of this traque goes on a new sheet, under its name again.
        row.remove();
        newSheet();
        sec = sectionFor(g, counts, true);
        body.append(sec.el);
        sec.body.append(row);
      } else if (body.children.length > 1) {
        // The name of a traque never stays alone at the bottom of a sheet.
        sec.el.remove();
        newSheet();
        body.append(sec.el);
      }
    }
  }
}

function fitPreview() {
  const pages = $('#printPages');
  const first = pages.querySelector('.print-sheet');
  if (!first) return;
  const orientation = first.classList.contains('portrait') ? 'portrait' : 'landscape';
  const width = PAGE[orientation].w * MM;
  pages.style.zoom = String(Math.min(1, (window.innerWidth - 24) / width));
}

/** Builds the pages for the chosen fields with the options in the bar at the top. */
export function renderPrintPages() {
  const pages = $('#printPages');
  pages.innerHTML = '';
  pages.style.zoom = '';
  images = [];
  const groups = printGroups(WORLD.fields, state.fieldsData, picked);
  if (!groups.length) return;
  const title = $('#printTitle').value.trim() || TEXT.printDefaultTitle;
  const date = parseDateInput($('#printDate').value) || isoDate();
  const counts = chosenCounts();
  const chosen = groups.flatMap((g) => g.fields.map((f) => worldField(f.id)));
  const layout = chooseLayout(boundsOf(chosen));
  const mPerPx = metresPerPixel(WORLD);

  const territories = [...new Set(groups.flatMap((g) => g.fields.map((f) => TERRITORY_NAMES[f.territory])).filter(Boolean))];
  const traqueCount = groups.filter((g) => g.number !== null).length;
  const area = groups.reduce((a, g) => a + g.fields.reduce((b, f) => b + f.area, 0), 0);
  const sub = [territories.join(', '), (traqueCount ? TEXT.printTraqueCount(traqueCount) + ', ' : '') + TEXT.printFieldCount(chosen.length) + ', ' + hectares(area, mPerPx)]
    .filter(Boolean).join('  ·  ');

  const first = sheet(layout.orientation, 'print-map-sheet');
  const mapBox = el('div', 'print-mapbox');
  mapBox.append(buildMap(layout, groups, counts));
  first.append(header(title, date, sub), mapBox, footer(layout, groups, counts, mPerPx));
  pages.append(first);
  buildList(pages, layout.orientation, groups, counts, title, date);

  $('#printPageStyle').textContent = '@page{size:A4 ' + layout.orientation + ';margin:0}';
  fitPreview();
}

function fillCountOptions() {
  const sel = $('#printCountSel');
  const before = sel.value;
  sel.innerHTML = '';
  const add = (value, label) => {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    sel.append(o);
  };
  add('', TEXT.printNoCount);
  for (const c of sortCounts(state.counts)) add(c.id, c.name + ' · ' + formatDate(c.date));
  if (Object.values(state.fieldsData).some(hasCounts)) add(LEGACY_COUNT, TEXT.legacyCountName);
  const want = before || state.shownCount || '';
  sel.value = [...sel.options].some((o) => o.value === want) ? want : '';
}

function openPages() {
  if (!picked.size) return;
  $('#printBar').hidden = true;
  if (!$('#printDate').value) $('#printDate').value = isoDate();
  fillCountOptions();
  document.body.classList.add('print-open');
  $('#printView').hidden = false;
  renderPrintPages();
}

function closePages() {
  document.body.classList.remove('print-open');
  $('#printView').hidden = true;
  $('#printPages').innerHTML = '';
  $('#printBar').hidden = false;
  refreshPrintBar();
}

function restoreTitle() {
  if (savedTitle !== null) document.title = savedTitle;
  savedTitle = null;
}

async function printPages() {
  const button = $('#printGo');
  button.disabled = true;
  button.textContent = TEXT.printLoading;
  // The aerial photos must be in, or the pdf shows an empty map. At most 15 seconds.
  await Promise.race([Promise.all(images), new Promise((r) => setTimeout(r, 15000))]);
  button.disabled = false;
  button.textContent = TEXT.printGo;
  // The browser suggests the page title as the name of the pdf.
  savedTitle = document.title;
  document.title = pdfTitle($('#printTitle').value.trim() || TEXT.printDefaultTitle, $('#printDate').value);
  window.print();
  setTimeout(restoreTitle, 1000);
}

export function initPrint() {
  $('#printToggle').onclick = startChoosing;
  $('#printCancel').onclick = () => { picked.clear(); stopChoosing(); };
  $('#printClear').onclick = () => { picked.clear(); refreshPrintBar(); };
  $('#printNext').onclick = openPages;
  $('#printBack').onclick = closePages;
  $('#printGo').onclick = printPages;
  for (const id of ['#printTitle', '#printDate', '#printCountSel']) $(id).addEventListener('change', renderPrintPages);
  window.addEventListener('afterprint', restoreTitle);
  window.addEventListener('resize', () => { if (!$('#printView').hidden) fitPreview(); });
}


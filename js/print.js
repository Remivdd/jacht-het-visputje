// Printing what is hunted (PRT-01 to PRT-03): pick fields, whole traques or whole days on
// the map, look at the pages, then print them or save them as a pdf with the browser's own
// print window. First an overview of all chosen traques, then one page per traque with its
// map up close and its fields, numbered, with their description.
import { $, svgEl, setHref } from './dom.js';
import { WORLD } from './world-data.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { SPECIES, SPECIES_COLORS, PIN_COLOR, PIN_TYPES } from './config.js';
import { hasCounts, countOf, arrowHead } from './geometry.js';
import {
  traqueGroups, traqueDays, traqueTextColor, boundsOf, ringStrokeWidth, drawingTraques, TRAQUE_GAP, TRAQUE_PRINT_LINE,
} from './traques.js';
import { LEGACY_COUNT, isoDate, formatDate, parseDateInput, sortCounts } from './counts.js';
import {
  MM, PAGE, chooseLayout, fitLayout, metresPerPixel, scaleBar, overlaps, printGroups, dayAndDate, pdfTitle,
} from './print-layout.js';
import { imageLayer, traqueRing, traqueLabel } from './map-render.js';
import { flyToFields } from './map-view.js';
import { setMode } from './mode.js';
import { closeSheet } from './sheet.js';
import { hidePopover } from './popover.js';
import { cancelArrowPoint, closeDrawToolbar } from './drawings.js';

const SPECIES_ICONS = { hazen: 'ico-haas', patrijzen: 'ico-patrijs', fazanten: 'ico-fasant' };

// Sizes on paper, in CSS pixels (96 per inch), for the things drawn on the printed map.
const SIZE = {
  codeHalf: 9, labelFont: 9, labelHeight: 13,
  badgeWidth: 31, badgeHeight: 13, badgeFont: 8.5, gap: 2.5,
  pinRadius: 6.5, dotRadius: 4.2, arrowWidth: 2.6, arrowHead: 9,
  streetFont: 8.5, fieldLine: 0.6, chosenLine: 1.6, waterLine: 1.2,
};
// On the page of a traque the map keeps at least this height, in millimetres; fields that
// do not fit under it continue on the next sheet.
const MIN_MAP_MM = 95;

/** The fields chosen to print, by id. Kept while going from the pages back to the map. */
const picked = new Set();
let images = [];
let savedTitle = null;

const worldField = (id) => WORLD.fields.find((f) => f.id === id);

// ---------- choosing the fields ----------

function markPicked() {
  document.querySelectorAll('.field-shape').forEach((p) => p.classList.toggle('print-pick', picked.has(p.dataset.id)));
}

function chip(text, color, pressed, onclick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'print-chip';
  if (color) {
    b.style.setProperty('--chip', color);
    b.style.setProperty('--chip-ink', traqueTextColor(color));
  }
  b.textContent = text;
  b.setAttribute('aria-pressed', String(pressed));
  b.onclick = onclick;
  return b;
}

/** Per day a button for the whole day and one per traque, and how many fields are chosen. */
export function refreshPrintBar() {
  if (state.mode !== 'print-select') return;
  const chips = $('#printChips');
  chips.innerHTML = '';
  const days = traqueDays(traqueGroups(WORLD.fields, state.fieldsData));
  for (const { day, traques } of days) {
    const row = document.createElement('div');
    row.className = 'print-day';
    const ids = traques.flatMap((t) => t.fieldIds);
    const dayChip = chip(TEXT.dayName(day), null, ids.every((id) => picked.has(id)), () => toggleFields(ids));
    dayChip.classList.add('day');
    dayChip.dataset.day = day;
    row.append(dayChip);
    for (const t of traques) {
      const b = chip(t.code, t.color, t.fieldIds.every((id) => picked.has(id)), () => toggleFields(t.fieldIds));
      b.dataset.traque = t.code;
      row.append(b);
    }
    chips.append(row);
  }
  $('#printNoTraques').hidden = days.length > 0;
  $('#printBarHint').textContent = picked.size ? TEXT.printPicked(picked.size) : TEXT.printPickHint;
  $('#printNext').disabled = picked.size === 0;
  $('#printClear').disabled = picked.size === 0;
  markPicked();
}

/** A whole traque or day at once: all its fields, or none when they were all chosen already. */
function toggleFields(ids) {
  const all = ids.every((id) => picked.has(id));
  for (const id of ids) {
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
 * What stands on a field, stacked in its middle: the traque code (on the largest field of
 * a traque), the number of the field on the page of its traque, and the counted animals.
 */
function fieldStack(f, items, px) {
  const g = svgEl('g', { class: 'print-stack' });
  const total = items.reduce((a, it) => a + it.height, 0) + SIZE.gap * (items.length - 1);
  let y = f.cy - px(total) / 2;
  for (const it of items) {
    g.append(it.draw(f.cx, y + px(it.height) / 2));
    y += px(it.height + SIZE.gap);
  }
  return g;
}

function codeItem(t, px) {
  return {
    height: 2 * SIZE.codeHalf,
    draw(x, y) {
      const g = traqueLabel(t, x, y, px(SIZE.codeHalf), px(1.4));
      g.classList.add('print-number');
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

/**
 * The aerial photo of `layout` with on it the chosen traques, their arrows and dots, and
 * the pins. `focus` is the group the page is about: its fields stand out and carry their
 * number. On the overview `focus` is null and all chosen fields stand out.
 */
function buildMap(layout, groups, counts, focus) {
  const { crop, scale, box } = layout;
  const px = (n) => n / scale;
  const svg = svgEl('svg', {
    viewBox: crop.x + ' ' + crop.y + ' ' + crop.w + ' ' + crop.h, class: 'print-map', preserveAspectRatio: 'xMidYMid slice',
  });
  svg.style.width = box.w + 'mm';
  svg.style.height = box.h + 'mm';
  const id = (name) => name + (focus ? 'P' + (focus.code || 'none') : 'All');
  svg.append(svgEl('rect', { x: crop.x, y: crop.y, width: crop.w, height: crop.h, fill: '#9a9a8e' }));
  svg.append(track(imageLayer((WORLD.bgTiles || []).filter((t) => overlaps(crop, t)))));
  svg.append(track(imageLayer(WORLD.tiles.filter((t) => overlaps(crop, t)))));

  for (const w of WORLD.waterBodies || []) {
    svg.append(svgEl('polygon', { points: w.pts, fill: 'rgba(43,111,163,.35)', stroke: '#2b6fa3', 'stroke-width': px(SIZE.waterLine) }));
  }
  const outlines = svgEl('g', { fill: 'none', stroke: 'rgba(255,255,255,.55)', 'stroke-width': px(SIZE.fieldLine), 'stroke-linejoin': 'round' });
  for (const f of WORLD.fields) if (overlaps(crop, fieldBox(f))) outlines.append(svgEl('polygon', { points: f.pts }));
  svg.append(outlines);

  // Everything around the fields this page is about a little paler, so they stand out.
  const standOut = (focus ? [focus] : groups).flatMap((g) => g.fields.map((f) => worldField(f.id)));
  const fade = svgEl('mask', { id: id('printFade'), maskUnits: 'userSpaceOnUse', x: crop.x, y: crop.y, width: crop.w, height: crop.h });
  fade.append(svgEl('rect', { x: crop.x, y: crop.y, width: crop.w, height: crop.h, fill: '#fff' }));
  const holes = svgEl('g', { fill: '#000', stroke: '#000', 'stroke-width': 2 * TRAQUE_GAP, 'stroke-linejoin': 'round' });
  for (const f of standOut) holes.append(svgEl('polygon', { points: f.pts }));
  fade.append(holes);
  svg.append(fade);
  svg.append(svgEl('rect', { x: crop.x, y: crop.y, width: crop.w, height: crop.h, fill: '#fff', opacity: 0.42, mask: 'url(#' + id('printFade') + ')', class: 'print-fade' }));

  // Only the chosen traques: the line around each, as on screen but a little thicker.
  const codes = new Set(groups.map((g) => g.code).filter((c) => c !== null));
  const all = traqueGroups(WORLD.fields, state.fieldsData);
  const traques = all.filter((t) => codes.has(t.code))
    .map((t) => ({ ...t, fields: t.fieldIds.map(worldField) }))
    .filter((t) => overlaps(crop, boundsOf(t.fields, TRAQUE_GAP)));
  const rings = svgEl('g', { 'stroke-width': ringStrokeWidth(scale, TRAQUE_PRINT_LINE) });
  for (const t of traques) rings.append(traqueRing(t, t.fields, id('printMask')));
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

  // Arrows and dots of the chosen traques, and those that belong to no traque.
  const belongs = drawingTraques(state.drawings, all, WORLD.fields);
  const drawings = svgEl('g', { class: 'print-drawings' });
  for (const d of state.drawings) {
    if (belongs.has(d.id) && !codes.has(belongs.get(d.id))) continue;
    const color = d.color || '#dc2626';
    if (d.type === 'dot') {
      const [{ x, y }] = d.points;
      drawings.append(svgEl('circle', { cx: x, cy: y, r: px(SIZE.dotRadius), fill: color, stroke: '#fff', 'stroke-width': px(1.2), class: 'print-dot' }));
    } else if (d.type === 'arrow') {
      const [{ x: x1, y: y1 }, { x: x2, y: y2 }] = d.points;
      const a = svgEl('g', { class: 'print-arrow' });
      const head = arrowHead(x1, y1, x2, y2, px(SIZE.arrowHead));
      // The line stops at the base of the head, so the point stays sharp.
      const length = Math.hypot(x2 - x1, y2 - y1);
      const k = length > 0 ? Math.max(0, 1 - px(SIZE.arrowHead) * 0.6 / length) : 1;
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

  // Per field: the traque code, the number and the counts, stacked so they never overlap.
  const stacks = new Map();
  const add = (fieldId, item) => { if (!stacks.has(fieldId)) stacks.set(fieldId, []); stacks.get(fieldId).push(item); };
  for (const t of traques) add(t.label.id, codeItem(t, px));
  for (const g of groups) {
    for (const f of g.fields) {
      if (focus === g && g.fields.length > 1) add(f.id, labelItem(f.label, g.color, px));
      if (counts && hasCounts(counts[f.id])) add(f.id, badgesItem(counts[f.id], px));
    }
  }
  const top = svgEl('g', { class: 'print-stacks' });
  for (const [fieldId, items] of stacks) top.append(fieldStack(worldField(fieldId), items, px));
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

function codeChip(g) {
  const chip = el('span', 'print-code', g.code);
  chip.style.background = g.color;
  chip.style.color = traqueTextColor(g.color);
  return chip;
}

function header(title, date, sub, group) {
  const h = el('div', 'print-head');
  const left = el('div');
  const line = el('div', 'print-title');
  if (group && group.code !== null) {
    const swatch = el('span', 'print-swatch');
    swatch.style.background = group.color;
    line.append(swatch);
  }
  line.append(document.createTextNode(title));
  left.append(line);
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

/** The legend (traques, pins in view, the count), the scale bar and north. */
function footer(layout, legendGroups, countFields, counts, fixed) {
  const f = el('div', 'print-foot' + (fixed ? ' fixed' : ''));
  const legend = el('div', 'print-legend');
  // The traques day by day: "Dag 1 [1A] [1B]  Dag 2 [2A]".
  const days = new Map();
  for (const g of legendGroups) {
    if (g.code === null) continue;
    if (!days.has(g.day)) days.set(g.day, []);
    days.get(g.day).push(g);
  }
  for (const [day, groups] of days) {
    const item = el('span', 'print-legend-item print-legend-day');
    item.append(el('span', 'print-legend-day-name', TEXT.dayName(day)), ...groups.map(codeChip));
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
    item.append(totalsSpan(totalsOf(countFields, counts)));
    legend.append(item);
  }
  const bar = scaleBar(metresPerPixel(WORLD), layout.scale);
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

/** The table of the fields of one traque: number, description, and the counts. */
function tableFor(counts) {
  const table = el('table', 'print-fields');
  const head = el('tr');
  for (const c of TEXT.printColumns) head.append(el('th', '', c));
  if (counts) for (const k of SPECIES) head.append(el('th', 'print-num', TEXT.printSpeciesShort[k]));
  table.append(el('thead'));
  table.tHead.append(head);
  const body = el('tbody');
  table.append(body);
  return { table, body };
}

function rowFor(f, counts) {
  const tr = el('tr');
  tr.dataset.id = f.id;
  tr.append(el('td', 'print-label', f.label), el('td', 'print-notes', f.notes));
  if (counts) for (const k of SPECIES) tr.append(el('td', 'print-num', String(countOf(counts[f.id], k))));
  return tr;
}

function groupName(g) {
  return g.code === null ? TEXT.printNoTraque : TEXT.printTraque(g.code);
}

/** The rest of the fields of a traque that did not fit on its page, over as many sheets as needed. */
function continuation(pages, orientation, g, fields, counts, title, date) {
  const overflow = (body) => body.scrollHeight > body.clientHeight + 1;
  let body;
  const newSheet = () => {
    const s = sheet(orientation, 'print-list');
    s.dataset.traque = g.code || '';
    s.append(header(groupName(g) + TEXT.printContinued, date, title, g));
    const list = el('div', 'print-list-body');
    const t = tableFor(counts);
    list.append(t.table);
    s.append(list);
    pages.append(s);
    body = t.body;
    return list;
  };
  let list = newSheet();
  for (const f of fields) {
    const row = rowFor(f, counts);
    body.append(row);
    if (overflow(list) && body.children.length > 1) {
      row.remove();
      list = newSheet();
      body.append(row);
    }
  }
}

/** The page of one traque: its map up close, then its fields with their numbers. */
function traquePage(pages, orientation, g, groups, counts, title, date) {
  const s = sheet(orientation, 'print-traque-sheet');
  s.dataset.traque = g.code || '';
  const sub = [g.day ? TEXT.dayName(g.day) : '', title, TEXT.printFieldCount(g.fields.length)].filter(Boolean).join('  ·  ');
  const mapBox = el('div', 'print-mapbox grow');
  const tableBox = el('div', 'print-traque-table');
  const { table, body } = tableFor(counts);
  tableBox.append(table);
  const bounds = boundsOf(g.fields.map((f) => worldField(f.id)));
  // A first footer for the room it takes; the real one follows once the map is known.
  const first = footer(fitLayout(bounds, { w: PAGE[orientation].w - 20, h: MIN_MAP_MM }), [], g.fields, counts, true);
  s.append(header(groupName(g), date, sub, g), mapBox, tableBox, first);
  pages.append(s);
  // As many fields as fit while the map keeps its height; the rest on the next sheet.
  const rest = [];
  for (const f of g.fields) {
    if (rest.length) { rest.push(f); continue; }
    const row = rowFor(f, counts);
    body.append(row);
    if (mapBox.clientHeight < MIN_MAP_MM * MM && body.children.length > 1) {
      row.remove();
      rest.push(f);
    }
  }
  const box = { w: mapBox.clientWidth / MM, h: mapBox.clientHeight / MM };
  const layout = fitLayout(bounds, box);
  mapBox.append(buildMap(layout, groups, counts, g));
  first.replaceWith(footer(layout, [], g.fields, counts, true));
  if (rest.length) continuation(pages, orientation, g, rest, counts, title, date);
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
  // Measured at full size: the preview is scaled down only afterwards.
  pages.style.zoom = '';
  images = [];
  const groups = printGroups(WORLD.fields, state.fieldsData, picked);
  if (!groups.length) return;
  const title = $('#printTitle').value.trim() || TEXT.printDefaultTitle;
  const date = parseDateInput($('#printDate').value) || isoDate();
  const counts = chosenCounts();
  const chosen = groups.flatMap((g) => g.fields);
  const layout = chooseLayout(boundsOf(chosen.map((f) => worldField(f.id))));

  // The overview: all chosen traques on one map.
  const days = [...new Set(groups.map((g) => g.day).filter((d) => d !== null))].map(TEXT.dayName);
  const traqueCount = groups.filter((g) => g.code !== null).length;
  const sub = [days.join(', '), (traqueCount ? TEXT.printTraqueCount(traqueCount) + ', ' : '') + TEXT.printFieldCount(chosen.length)]
    .filter(Boolean).join('  ·  ');
  const first = sheet(layout.orientation, 'print-map-sheet');
  const mapBox = el('div', 'print-mapbox');
  mapBox.append(buildMap(layout, groups, counts, null));
  first.append(header(title, date, sub), mapBox, footer(layout, groups, chosen, counts, false));
  pages.append(first);

  // Then one page per traque.
  for (const g of groups) traquePage(pages, layout.orientation, g, groups, counts, title, date);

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

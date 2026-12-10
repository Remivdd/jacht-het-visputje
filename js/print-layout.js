// The layout of the printed pages (PRT-01 to PRT-03): which part of the map, at which
// scale, and how the chosen fields are grouped and labelled. No DOM, so it is unit tested.
import { traqueOf, traqueColor, traqueDay, compareTraques } from './traques.js';
import { fieldPieces } from './field-parts.js';

/** CSS pixels per millimetre: printing uses 96 CSS pixels per inch. */
export const MM = 96 / 25.4;

// An A4 sheet, the white edge around it, and the room for the title and the legend.
export const PAGE = { landscape: { w: 297, h: 210 }, portrait: { w: 210, h: 297 } };
export const PAGE_EDGE = 10;
export const HEAD_MM = 16;
export const FOOT_MM = 15;

/** The map on the first sheet, in millimetres: the sheet minus the edge, title and legend. */
export function mapBoxMm(orientation) {
  const page = PAGE[orientation];
  return { w: page.w - 2 * PAGE_EDGE, h: page.h - 2 * PAGE_EDGE - HEAD_MM - FOOT_MM };
}

// Room around the chosen fields, in map pixels: at least 60 (about 36 m), more for a large area.
function withMargin(bounds) {
  const margin = Math.max(60, 0.08 * Math.max(bounds.w, bounds.h));
  return { x: bounds.x - margin, y: bounds.y - margin, w: bounds.w + 2 * margin, h: bounds.h + 2 * margin };
}

/**
 * The part of the map that fills a box of `box` millimetres around `bounds` (map pixels,
 * { x, y, w, h }), with a margin, centred. Returns { box, crop, scale }, the scale in CSS
 * pixels per map pixel.
 */
export function fitLayout(bounds, box) {
  const want = withMargin(bounds);
  const scale = Math.min(box.w * MM / want.w, box.h * MM / want.h);
  const w = box.w * MM / scale;
  const h = box.h * MM / scale;
  return { box, crop: { x: want.x + (want.w - w) / 2, y: want.y + (want.h - h) / 2, w, h }, scale };
}

/**
 * The overview: the map on the first sheet around `bounds`, in the orientation in which
 * the fields come out largest. Returns { orientation, box (mm), crop (map pixels), scale }.
 */
export function chooseLayout(bounds) {
  let best = null;
  for (const orientation of ['landscape', 'portrait']) {
    const layout = { orientation, ...fitLayout(bounds, mapBoxMm(orientation)) };
    if (!best || layout.scale > best.scale + 1e-9) best = layout;
  }
  return best;
}

/** Metres per map pixel, from the latitude and longitude box of the map. */
export function metresPerPixel(world) {
  const bb = world.bbox;
  const lat = ((bb.latMin + bb.latMax) / 2) * Math.PI / 180;
  const across = (bb.lonMax - bb.lonMin) * Math.cos(lat) * 111320 / world.w;
  const down = (bb.latMax - bb.latMin) * 111320 / world.h;
  return (across + down) / 2;
}

/**
 * A scale bar of a round length (1, 2 or 5 times a power of ten metres) that is at most
 * `maxMm` long on paper. Returns { metres, mm, label }.
 */
export function scaleBar(metresPerPx, scale, maxMm = 35) {
  const metresPerMm = metresPerPx * MM / scale;
  const most = maxMm * metresPerMm;
  let metres = 1;
  for (let p = 1; p <= 100000; p *= 10) {
    for (const k of [1, 2, 5]) if (k * p <= most) metres = k * p;
  }
  const label = metres >= 1000 ? (metres / 1000) + ' km' : metres + ' m';
  return { metres, mm: metres / metresPerMm, label };
}

/** Whether two boxes { x, y, w, h } overlap. */
export function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/**
 * The chosen fields per traque, for the pages. Traques day by day and letter by letter,
 * fields without a traque last. Within a traque the fields go from north to south and are
 * numbered 1, 2, 3 on its own page. Each part of a split field (TRQ-06) counts as a field
 * of its own, in the traque of that part.
 * Returns [{ code, day, color, fields: [{ id, fieldId, part, pts, label, notes, cx, cy,
 * countId }] }]; code, day and color are null for the fields without a traque. countId is
 * the field whose counts go with it: counts belong to a whole field, so only its first
 * chosen part gets them.
 * @param {Array} fields      WORLD.fields
 * @param {object} fieldsData the documents in `fields`, by id
 * @param {Iterable} chosen   ids of the chosen fields and parts ("v12", "v12#2")
 */
export function printGroups(fields, fieldsData, chosen) {
  const ids = new Set(chosen);
  const groups = new Map();
  const counted = new Set();
  for (const p of fieldPieces(fields, fieldsData)) {
    // A field chosen whole and split afterwards: both parts.
    if (!ids.has(p.id) && !(p.part && ids.has(p.fieldId))) continue;
    const d = fieldsData[p.fieldId] || {};
    const code = traqueOf({ traque: p.value });
    const key = code === null ? '' : code;
    if (!groups.has(key)) groups.set(key, { code, day: code === null ? null : traqueDay(code), color: traqueColor(code), fields: [] });
    groups.get(key).fields.push({
      id: p.id, fieldId: p.fieldId, part: p.part, pts: p.pts, cx: p.cx, cy: p.cy,
      notes: typeof d.notes === 'string' ? d.notes : '',
      countId: counted.has(p.fieldId) ? null : p.fieldId,
    });
    counted.add(p.fieldId);
  }
  const list = [...groups.values()].sort((a, b) => {
    if (a.code === null) return 1;
    if (b.code === null) return -1;
    return compareTraques(a.code, b.code);
  });
  for (const g of list) {
    g.fields.sort((a, b) => a.cy - b.cy || a.cx - b.cx);
    g.fields.forEach((f, i) => { f.label = String(i + 1); });
  }
  return list;
}

const WEEKDAYS = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];

/** 2026-12-09 as "woensdag 09/12/2026"; anything else as it is. */
export function dayAndDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return String(iso || '');
  const day = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getDay();
  return WEEKDAYS[day] + ' ' + m[3] + '/' + m[2] + '/' + m[1];
}

/** The file name a browser suggests for the pdf: the title and the date, without odd characters. */
export function pdfTitle(title, iso) {
  const clean = String(title || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Jachtdag';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  return m ? clean + ' ' + m[3] + '-' + m[2] + '-' + m[1] : clean;
}

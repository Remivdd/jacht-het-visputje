// The layout of the printed page (PRT-01, PRT-02): which part of the map, at which
// scale, and how the chosen fields are grouped and labelled. No DOM, so it is unit tested.
import { traqueOf, traqueColor, polygonArea } from './traques.js';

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

/**
 * The part of the map to print around `bounds` (map pixels, { x, y, w, h }): a margin
 * around the chosen fields, widened to the shape of the map on the sheet. Takes the
 * orientation in which the fields come out largest.
 * Returns { orientation, box (mm), crop (map pixels), scale (CSS pixels per map pixel) }.
 */
export function chooseLayout(bounds) {
  const margin = Math.max(60, 0.08 * Math.max(bounds.w, bounds.h));
  const want = { x: bounds.x - margin, y: bounds.y - margin, w: bounds.w + 2 * margin, h: bounds.h + 2 * margin };
  let best = null;
  for (const orientation of ['landscape', 'portrait']) {
    const box = mapBoxMm(orientation);
    const scale = Math.min(box.w * MM / want.w, box.h * MM / want.h);
    if (!best || scale > best.scale + 1e-9) best = { orientation, box, scale };
  }
  const w = best.box.w * MM / best.scale;
  const h = best.box.h * MM / best.scale;
  const crop = { x: want.x + (want.w - w) / 2, y: want.y + (want.h - h) / 2, w, h };
  return { orientation: best.orientation, box: best.box, crop, scale: best.scale };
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

/** a, b, ..., z, aa, ab, ...: the letter of the field at position i in its traque. */
export function letter(i) {
  const one = String.fromCharCode(97 + (i % 26));
  return i < 26 ? one : letter(Math.floor(i / 26) - 1) + one;
}

/**
 * The chosen fields per traque, for the list and the labels on the map. Traques by
 * number, fields without a traque last. Within a group the fields go from north to south.
 * A field is labelled with its traque number and a letter (1a, 1b), or only the number
 * when it is the one field of its traque, or only a letter without a traque.
 * Returns [{ number, color, fields: [{ id, label, gewas, territory, notes, area }] }].
 * @param {Array} fields      WORLD.fields
 * @param {object} fieldsData the documents in `fields`, by id
 * @param {Iterable} chosen   ids of the chosen fields
 */
export function printGroups(fields, fieldsData, chosen) {
  const ids = new Set(chosen);
  const groups = new Map();
  for (const f of fields) {
    if (!ids.has(f.id)) continue;
    const d = fieldsData[f.id] || {};
    const n = traqueOf(d);
    const key = n === null ? 'none' : n;
    if (!groups.has(key)) groups.set(key, { number: n, color: traqueColor(n), fields: [] });
    groups.get(key).fields.push({
      id: f.id, gewas: f.gewas || '', territory: f.territory || '', notes: typeof d.notes === 'string' ? d.notes : '',
      area: polygonArea(f.pts), cx: f.cx, cy: f.cy,
    });
  }
  const list = [...groups.values()].sort((a, b) => {
    if (a.number === null) return 1;
    if (b.number === null) return -1;
    return a.number - b.number;
  });
  for (const g of list) {
    g.fields.sort((a, b) => a.cy - b.cy || a.cx - b.cx);
    g.fields.forEach((f, i) => {
      if (g.number === null) f.label = letter(i);
      else f.label = g.fields.length === 1 ? String(g.number) : g.number + letter(i);
    });
  }
  return list;
}

/** An area in map pixels as hectares with one decimal comma: "2,4 ha". */
export function hectares(areaPx, metresPerPx) {
  const ha = areaPx * metresPerPx * metresPerPx / 10000;
  return ha.toFixed(1).replace('.', ',') + ' ha';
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

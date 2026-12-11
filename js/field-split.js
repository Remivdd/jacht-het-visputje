// Splitting a field in two with a line (TRQ-06): two taps across the field start it, and
// two handles on the line move it afterwards. Each part then gets its own traque.
import { $, svgEl } from './dom.js';
import { WORLD } from './world-data.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { setMode } from './mode.js';
import { toast } from './toast.js';
import { mayEdit } from './permissions.js';
import { reportFailure } from './feedback.js';
import { saveFieldCut, clearFieldCut } from './store.js';
import { splitPolygon, cutSegment, isSplit } from './field-parts.js';
import { screenToWorld, onZoom, flyToFields } from './map-view.js';

// Sizes on screen, in pixels, whatever the zoom.
const HANDLE_RADIUS = 13;
const START_RADIUS = 7;

let whenDone = null;
let dragging = false;

const cutLayer = () => $('#cutG');
const fieldById = (id) => WORLD.fields.find((f) => f.id === id);
const polyPts = (poly) => poly.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ');

/**
 * Starts splitting a field: the next two taps on the map give the line. `done(part)` is
 * called with 1 once the field is split, to open its first part.
 */
export function startSplit(fieldId, done) {
  const f = fieldById(fieldId);
  if (!f || !mayEdit()) return;
  state.splitField = fieldId;
  state.splitStart = null;
  whenDone = done;
  setMode('split');
  document.body.classList.add('splitting');
  document.querySelectorAll('.field-shape').forEach((p) => p.classList.toggle('selected', p.dataset.id === fieldId));
  $('#splitBarHint').textContent = TEXT.splitHint;
  $('#splitBar').hidden = false;
  flyToFields([f], $('#splitBar').offsetHeight + 24);
  renderCutLayer();
}

/** Stops splitting without changing anything. */
export function cancelSplit() {
  if (state.mode !== 'split') return;
  const id = state.splitField;
  state.splitField = null;
  state.splitStart = null;
  whenDone = null;
  setMode('view');
  document.body.classList.remove('splitting');
  $('#splitBar').hidden = true;
  const shape = id && document.querySelector('.field-shape[data-id="' + id + '"]');
  if (shape) shape.classList.remove('selected');
  renderCutLayer();
}

/** A tap while splitting: the first point, or the second one that splits the field. */
export function splitTap(clientX, clientY) {
  const id = state.splitField;
  const f = fieldById(id);
  if (!f) { cancelSplit(); return; }
  const w = screenToWorld(clientX, clientY);
  const point = { x: w.x, y: w.y };
  if (!state.splitStart) {
    state.splitStart = point;
    $('#splitBarHint').textContent = TEXT.splitSecond;
    renderCutLayer();
    return;
  }
  const cut = [state.splitStart, point];
  if (!splitPolygon(f.pts, cut)) {
    state.splitStart = null;
    $('#splitBarHint').textContent = TEXT.splitHint;
    toast(TEXT.splitMisses, 3500);
    renderCutLayer();
    return;
  }
  const d = state.fieldsData[id] || {};
  // Both parts start in the traque the field was in; one of them can then be changed.
  reportFailure(saveFieldCut(id, cut, d.traque ?? null));
  const done = whenDone;
  cancelSplit();
  toast(TEXT.splitDone, 4000);
  if (done) done(1);
}

/** Makes a split field whole again; the field keeps the traque of part 1. */
export function clearSplit(fieldId) {
  reportFailure(clearFieldCut(fieldId));
  toast(TEXT.splitCleared);
}

/**
 * What is drawn above everything else for splitting: the first point while splitting, and
 * for the part open in the panel, its outline and (for a bewerker) the handles of the line.
 */
export function renderCutLayer() {
  const g = cutLayer();
  if (!g || dragging) return;
  g.innerHTML = '';
  if (state.mode === 'split') {
    if (state.splitStart) {
      g.appendChild(svgEl('circle', { cx: state.splitStart.x, cy: state.splitStart.y, r: START_RADIUS / state.scale, class: 'cut-start', 'data-r': START_RADIUS }));
    }
    return;
  }
  const id = state.selectedFieldId;
  const part = state.selectedPart;
  const f = id && fieldById(id);
  const d = id && state.fieldsData[id];
  if (!f || !part || !isSplit(f, d)) return;
  const parts = splitPolygon(f.pts, d.cut);
  const piece = svgEl('polygon', { points: polyPts(parts[part - 1]), class: 'piece-selected' });
  g.appendChild(piece);
  if (!mayEdit()) return;
  const seg = cutSegment(f.pts, d.cut);
  seg.forEach((p, i) => {
    const handle = svgEl('circle', { cx: p.x, cy: p.y, r: HANDLE_RADIUS / state.scale, class: 'cut-handle', 'data-r': HANDLE_RADIUS });
    handle.dataset.end = String(i);
    g.appendChild(handle);
  });
}

/** Keeps the handles the same size on screen at every zoom. */
function resizeMarks() {
  const g = cutLayer();
  if (!g) return;
  g.querySelectorAll('circle[data-r]').forEach((c) => c.setAttribute('r', Number(c.dataset.r) / state.scale));
}

/**
 * A drag that starts on a handle of the line moves that end of it (TRQ-06). Returns the
 * drag for the map view, or null when the drag is not on a handle.
 */
export function dragCutHandle(clientX, clientY, target) {
  const handle = target && target.closest && target.closest('.cut-handle');
  if (!handle || state.mode !== 'view' || !mayEdit()) return null;
  const id = state.selectedFieldId;
  const f = id && fieldById(id);
  const d = id && state.fieldsData[id];
  if (!f || !isSplit(f, d)) return null;
  const end = Number(handle.dataset.end);
  const seg = cutSegment(f.pts, d.cut);
  const fixed = seg[1 - end];
  const g = cutLayer();
  const piece = g.querySelector('.piece-selected');
  const handles = [...g.querySelectorAll('.cut-handle')];
  const halo = svgEl('line', { class: 'cut-line-halo' });
  const line = svgEl('line', { class: 'cut-line' });
  g.insertBefore(line, handles[0]);
  g.insertBefore(halo, line);
  const oldLine = document.querySelector('.cut-line[data-field="' + id + '"]');
  if (oldLine) oldLine.parentElement.classList.add('cut-moving');
  dragging = true;
  let cut = d.cut;
  let ok = true;

  function show() {
    const s = ok ? cutSegment(f.pts, cut) : [cut[0], cut[1]];
    for (const el of [halo, line]) {
      el.setAttribute('x1', s[0].x); el.setAttribute('y1', s[0].y);
      el.setAttribute('x2', s[1].x); el.setAttribute('y2', s[1].y);
    }
    line.classList.toggle('cut-invalid', !ok);
    if (ok) {
      const parts = splitPolygon(f.pts, cut);
      piece.setAttribute('points', polyPts(parts[(state.selectedPart || 1) - 1]));
      s.forEach((p, i) => { handles[i].setAttribute('cx', p.x); handles[i].setAttribute('cy', p.y); });
    } else {
      handles[end].setAttribute('cx', cut[end].x); handles[end].setAttribute('cy', cut[end].y);
    }
  }

  return {
    move(x, y) {
      const w = screenToWorld(x, y);
      const p = { x: w.x, y: w.y };
      // The same direction as before, so each part stays on its side of the line.
      cut = end === 0 ? [p, fixed] : [fixed, p];
      ok = Boolean(splitPolygon(f.pts, cut));
      show();
    },
    end(save) {
      dragging = false;
      if (oldLine) oldLine.parentElement.classList.remove('cut-moving');
      if (save && ok && cut !== d.cut) {
        reportFailure(saveFieldCut(id, cut));
        toast(TEXT.splitMoved);
      } else if (save && !ok) {
        toast(TEXT.splitMisses, 3500);
      }
      renderCutLayer();
    },
  };
}

export function initFieldSplit() {
  $('#splitCancel').onclick = cancelSplit;
  onZoom(resizeMarks);
}

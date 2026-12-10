// What a tap on the map does, per map mode (docs/flow.md section 1).
import { state } from './state.js';
import { setMode } from './mode.js';
import { screenToWorld } from './map-view.js';
import { onFieldTap, closeSheet } from './sheet.js';
import { showPinPopover, showNewPinPopover } from './pins.js';
import { hidePopover, showDrawingPopover, showWaterPopover } from './popover.js';
import { addDrawing, startArrowPoint, finishArrow } from './drawings.js';
import { togglePrintField } from './print.js';
import { splitTap } from './field-split.js';
import { partAt, pieceId } from './field-parts.js';
import { WORLD } from './world-data.js';

/** The part of a split field a tap lands in: 0 when the field is not split (TRQ-06). */
function tappedPart(fieldId, clientX, clientY) {
  const f = WORLD.fields.find((x) => x.id === fieldId);
  const w = screenToWorld(clientX, clientY);
  return partAt(state.fieldsData[fieldId], f, w.x, w.y);
}

// The tapped element is found with elementFromPoint instead of click listeners on the
// shapes: setPointerCapture on the viewport makes some browsers retarget the click to
// the viewport, so listeners on the shapes do not fire reliably.
export function handleTap(clientX, clientY) {
  hidePopover();
  const el = document.elementFromPoint(clientX, clientY);

  // Choosing what to print (PRT-01): a tap takes a field in or out, nothing else.
  if (state.mode === 'print-select') {
    const fieldEl = el && el.closest && el.closest('.field-shape');
    if (fieldEl) togglePrintField(pieceId(fieldEl.dataset.id, tappedPart(fieldEl.dataset.id, clientX, clientY)));
    return;
  }

  // Splitting a field (TRQ-06): the taps give the line, wherever they land.
  if (state.mode === 'split') {
    splitTap(clientX, clientY);
    return;
  }

  if (state.mode === 'view') {
    const hit = (selector) => el && el.closest && el.closest(selector);
    const fieldEl = hit('.field-shape');
    if (fieldEl) { onFieldTap(fieldEl.dataset.id, tappedPart(fieldEl.dataset.id, clientX, clientY)); return; }
    const pinEl = hit('.pin-hit');
    if (pinEl) {
      const p = state.pins.find((x) => x.id === pinEl.dataset.id);
      if (p) showPinPopover(p, clientX, clientY);
      return;
    }
    const drawEl = hit('.drawing-hit');
    if (drawEl) {
      const d = state.drawings.find((x) => x.id === drawEl.dataset.id);
      if (d) showDrawingPopover(d, clientX, clientY);
      return;
    }
    const waterEl = hit('.water-body');
    if (waterEl) { showWaterPopover(waterEl.dataset.id, clientX, clientY); return; }
    closeSheet();
    return;
  }

  const w = screenToWorld(clientX, clientY);
  if (state.mode === 'pin-new') {
    showNewPinPopover(w.x, w.y, clientX, clientY);
    setMode('view');
    return;
  }
  if (state.mode === 'draw-dot') {
    addDrawing('dot', [{ x: w.x, y: w.y }]);
    return;
  }
  if (state.mode === 'draw-arrow') {
    if (!state.arrowStart) {
      state.arrowStart = w;
      startArrowPoint(w);
    } else {
      finishArrow(state.arrowStart, w);
    }
  }
}

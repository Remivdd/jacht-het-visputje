// Drawing arrows and dots (DRW-01 to DRW-03) and the drawing toolbar.
import { $, svgEl } from './dom.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { toast } from './toast.js';
import { setMode } from './mode.js';
import { mayEdit, requireEdit } from './permissions.js';
import { reportFailure } from './feedback.js';
import { createDrawing, removeDrawing } from './store.js';
import { DRAW_COLORS } from './config.js';

export function addDrawing(type, points) {
  if (!mayEdit()) return;
  reportFailure(createDrawing(type, points, state.drawColor));
}

export function deleteDrawing(id) {
  if (!mayEdit()) return;
  reportFailure(removeDrawing(id));
}

// An arrow is drawn with two taps (start, end) instead of a drag: that works the same
// with mouse and touch, and avoids native text selection kicking in while dragging.
export function startArrowPoint(start) {
  const marker = svgEl('circle', {
    cx: start.x, cy: start.y, r: 9, fill: state.drawColor, opacity: '0.6', 'vector-effect': 'non-scaling-stroke',
  });
  document.getElementById('drawG').appendChild(marker);
  state.arrowPreview = marker;
  toast(TEXT.arrowTapEnd);
}

export function cancelArrowPoint() {
  if (state.arrowPreview) {
    state.arrowPreview.remove();
    state.arrowPreview = null;
  }
  state.arrowStart = null;
}

export function finishArrow(start, end) {
  cancelArrowPoint();
  // Ignore an arrow shorter than 4 screen pixels: that was a double tap, not an arrow.
  if (Math.hypot(end.x - start.x, end.y - start.y) < 4 / state.scale) return;
  addDrawing('arrow', [{ x: start.x, y: start.y }, { x: end.x, y: end.y }]);
}

function syncToolbarUI() {
  $('#optArrow').classList.toggle('active', state.mode === 'draw-arrow');
  $('#optDot').classList.toggle('active', state.mode === 'draw-dot');
  document.querySelectorAll('.toolbar .swatch').forEach((sw) => {
    sw.classList.toggle('active', sw.dataset.color === state.drawColor);
  });
}

/**
 * Opens the drawing toolbar. `color` preselects a colour, for example the colour of the
 * traque of the field the drawing starts from (TRQ-03).
 */
export function openDrawToolbar(color) {
  if (DRAW_COLORS.includes(color)) state.drawColor = color;
  $('#drawToolbar').classList.add('show');
  setMode('draw-dot');
  syncToolbarUI();
}

export function closeDrawToolbar() {
  $('#drawToolbar').classList.remove('show');
}

function stopDrawing() {
  cancelArrowPoint();
  setMode('view');
  closeDrawToolbar();
}

export function initDrawings() {
  for (const color of DRAW_COLORS) {
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.dataset.color = color;
    sw.style.background = color;
    $('#drawSwatches').append(sw);
  }
  $('#fabDraw').onclick = () => {
    if ($('#drawToolbar').classList.contains('show')) { stopDrawing(); return; }
    requireEdit(() => openDrawToolbar());
  };
  $('#optArrow').onclick = () => { cancelArrowPoint(); setMode('draw-arrow'); syncToolbarUI(); };
  $('#optDot').onclick = () => { cancelArrowPoint(); setMode('draw-dot'); syncToolbarUI(); };
  $('#closeDraw').onclick = stopDrawing;
  document.querySelectorAll('.toolbar .swatch').forEach((sw) => {
    sw.addEventListener('click', () => {
      state.drawColor = sw.dataset.color;
      syncToolbarUI();
    });
  });
}

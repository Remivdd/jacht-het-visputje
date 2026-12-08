// Drawing arrows and dots (DRW-01 to DRW-03) and the drawing toolbar.
import { $, svgEl } from './dom.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { toast } from './toast.js';
import { setMode } from './mode.js';
import { requireUnlock } from './lock.js';
import { createDrawing, removeDrawing } from './store.js';

export async function addDrawing(type, points) {
  if (!state.unlocked) return;
  try {
    await createDrawing(type, points, state.drawColor);
  } catch (e) {
    console.warn(e);
    toast(TEXT.saveFailed);
  }
}

export async function deleteDrawing(id) {
  if (!state.unlocked) return;
  try {
    await removeDrawing(id);
  } catch (e) {
    console.warn(e);
  }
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

export function openDrawToolbar() {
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
  $('#fabDraw').onclick = () => {
    if ($('#drawToolbar').classList.contains('show')) { stopDrawing(); return; }
    requireUnlock(openDrawToolbar);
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

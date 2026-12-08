import { $ } from './dom.js';
import { state } from './state.js';

/** Switches the map mode (docs/flow.md section 1) and updates the buttons and cursor. */
export function setMode(mode) {
  state.mode = mode;
  $('#fabDraw').classList.toggle('on', mode.startsWith('draw'));
  $('#fabPin').classList.toggle('on', mode.startsWith('pin'));
  $('#viewport').style.cursor = mode === 'draw-arrow' ? 'crosshair' : (mode === 'draw-dot' ? 'copy' : 'grab');
}

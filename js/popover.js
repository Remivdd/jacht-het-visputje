// The small floating window on the map, and its content for drawings and ponds.
// Pin popovers are in pins.js.
import { $ } from './dom.js';
import { state } from './state.js';
import { mayEdit } from './permissions.js';
import { TEXT } from './texts.js';
import { toast } from './toast.js';
import { deleteDrawing } from './drawings.js';
import { reportFailure, savedMessage } from './feedback.js';
import { saveWaterNotes } from './store.js';

export function positionPopover(pop, cx, cy, w) {
  const r = $('#viewport').getBoundingClientRect();
  const width = w || 150;
  pop.style.width = width + 'px';
  pop.style.left = Math.min(Math.max(8, cx - r.left - width / 2), r.width - width - 8) + 'px';
  pop.style.top = Math.min(cy - r.top, r.height - 160) + 'px';
  pop.classList.add('show');
}

export function hidePopover() {
  $('#popover').classList.remove('show');
}

export function showDrawingPopover(d, cx, cy) {
  const pop = $('#popover');
  const label = d.type === 'arrow' ? TEXT.arrow : TEXT.dot;
  pop.innerHTML = '<div class="lbl">' + label + '</div>' + (mayEdit() ? '<button class="del">' + TEXT.delete + '</button>' : '');
  const delBtn = pop.querySelector('.del');
  if (delBtn) delBtn.onclick = () => { hidePopover(); deleteDrawing(d.id); };
  positionPopover(pop, cx, cy);
}

export function showWaterPopover(id, cx, cy) {
  const pop = $('#popover');
  const note = state.waterNotes[id] || '';
  pop.innerHTML = '<div class="lbl">' + TEXT.pond + '</div>'
    + '<textarea class="notes-field" id="waterNoteInput" placeholder="' + TEXT.pondPlaceholder + '"></textarea>'
    + '<button class="save" id="waterNoteSave" style="align-self:flex-end">' + TEXT.save + '</button>';
  pop.querySelector('#waterNoteInput').value = note;
  pop.querySelector('#waterNoteSave').onclick = () => {
    reportFailure(saveWaterNotes(id, pop.querySelector('#waterNoteInput').value));
    hidePopover();
    toast(savedMessage());
  };
  positionPopover(pop, cx, cy, 220);
}

export function initPopover() {
  // A click anywhere outside the popover closes it. The path is taken from the event,
  // not from the target: a button inside the popover can replace the popover's content
  // ("Bewerken"), after which the target is no longer inside it (M5).
  const pop = $('#popover');
  document.addEventListener('click', (e) => { if (!e.composedPath().includes(pop)) hidePopover(); });
}

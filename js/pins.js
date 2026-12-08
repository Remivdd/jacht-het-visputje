// Pins: placing, viewing, editing and deleting (PIN-01, PIN-02).
import { $ } from './dom.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { PIN_TYPES } from './config.js';
import { toast } from './toast.js';
import { setMode } from './mode.js';
import { requireUnlock } from './lock.js';
import { closeDrawToolbar } from './drawings.js';
import { positionPopover, hidePopover } from './popover.js';
import { createPin, updatePin as storeUpdatePin, removePin } from './store.js';

async function addPin(type, desc, x, y) {
  if (!state.unlocked) return;
  try {
    await createPin(type, desc, x, y);
    toast(TEXT.pinPlaced);
  } catch (e) {
    console.warn(e);
    toast(TEXT.saveFailed);
  }
}

async function updatePin(id, type, desc) {
  if (!state.unlocked) return;
  try {
    await storeUpdatePin(id, type, desc);
  } catch (e) {
    console.warn(e);
    toast(TEXT.saveFailed);
  }
}

async function deletePin(id) {
  if (!state.unlocked) return;
  try {
    await removePin(id);
  } catch (e) {
    console.warn(e);
  }
}

function iconRowHtml(selectedKey) {
  return '<div class="icon-row">' + Object.entries(PIN_TYPES).map(([key, meta]) => (
    '<button type="button" class="icon-choice' + (key === selectedKey ? ' selected' : '') + '" data-icon="' + key + '" title="' + meta.label + '">'
    + '<svg viewBox="0 0 24 24"><use href="#' + meta.icon + '" xlink:href="#' + meta.icon + '"/></svg></button>'
  )).join('') + '</div>';
}

/** Makes the icon buttons selectable; returns a function that gives the chosen type. */
function wireIconRow(pop, initial) {
  let selected = initial;
  pop.querySelectorAll('.icon-choice').forEach((btn) => {
    btn.onclick = () => {
      selected = btn.dataset.icon;
      pop.querySelectorAll('.icon-choice').forEach((b) => b.classList.toggle('selected', b === btn));
    };
  });
  return () => selected;
}

export function showNewPinPopover(x, y, cx, cy) {
  const pop = $('#popover');
  pop.innerHTML = '<div class="lbl">' + TEXT.newPin + '</div>'
    + iconRowHtml('opmerking')
    + '<textarea class="notes-field" id="newPinDesc" placeholder="' + TEXT.descriptionPlaceholder + '"></textarea>'
    + '<button class="save" id="newPinSave">' + TEXT.place + '</button>';
  const getIcon = wireIconRow(pop, 'opmerking');
  pop.querySelector('#newPinSave').onclick = () => {
    addPin(getIcon(), pop.querySelector('#newPinDesc').value, x, y);
    hidePopover();
  };
  positionPopover(pop, cx, cy, 220);
  pop.querySelector('#newPinDesc').focus();
}

export function showPinPopover(p, cx, cy) {
  const pop = $('#popover');
  const meta = PIN_TYPES[p.type] || PIN_TYPES.opmerking;
  pop.innerHTML = '<div class="lbl">' + meta.label + '</div>'
    + '<div id="pinDescView" style="white-space:pre-wrap">' + (p.desc ? p.desc.replace(/</g, '&lt;') : '<span style="color:var(--ink-dim)">' + TEXT.noDescription + '</span>') + '</div>'
    + (state.unlocked ? '<div style="display:flex;gap:6px">'
      + '<button class="save" id="pinEditBtn">' + TEXT.edit + '</button>'
      + '<button class="del" id="pinDelBtn">' + TEXT.delete + '</button>'
      + '</div>' : '');
  const delBtn = pop.querySelector('#pinDelBtn');
  const editBtn = pop.querySelector('#pinEditBtn');
  if (delBtn) delBtn.onclick = () => { hidePopover(); deletePin(p.id); };
  if (editBtn) {
    editBtn.onclick = () => {
      pop.innerHTML = '<div class="lbl">' + TEXT.editPin + '</div>'
        + iconRowHtml(p.type)
        + '<textarea class="notes-field" id="editPinDesc">' + (p.desc || '').replace(/</g, '&lt;') + '</textarea>'
        + '<button class="save" id="editPinSave">' + TEXT.save + '</button>';
      const getIcon = wireIconRow(pop, p.type);
      pop.querySelector('#editPinSave').onclick = () => {
        updatePin(p.id, getIcon(), pop.querySelector('#editPinDesc').value);
        hidePopover();
      };
    };
  }
  positionPopover(pop, cx, cy, 220);
}

export function initPins() {
  $('#fabPin').onclick = () => {
    if (state.mode.startsWith('pin-')) { setMode('view'); return; }
    requireUnlock(() => {
      closeDrawToolbar();
      setMode('pin-new');
      toast(TEXT.pinTapMap);
    });
  };
}

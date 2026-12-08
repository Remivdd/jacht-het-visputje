// The field panel at the bottom: description, counts and the draw button (FLD, CNT).
import { $ } from './dom.js';
import { WORLD } from './world-data.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { SPECIES, SPECIES_COLORS, TERRITORY_NAMES } from './config.js';
import { nextCount } from './geometry.js';
import { toast } from './toast.js';
import { requireUnlock } from './lock.js';
import { openDrawToolbar } from './drawings.js';
import { saveFieldCount, saveFieldNotes } from './store.js';

const EMPTY_FIELD = { hazen: 0, patrijzen: 0, fazanten: 0 };

export function onFieldTap(id) {
  if (state.mode !== 'view') return;
  state.selectedFieldId = id;
  document.querySelectorAll('.field-shape').forEach((p) => p.classList.toggle('selected', p.dataset.id === id));
  openSheet(id);
}

function openSheet(id) {
  const f = WORLD.fields.find((x) => x.id === id);
  $('#sheetTitle').textContent = TEXT.field;
  $('#sheetSub').textContent = (f.gewas || TEXT.unknownCrop) + '  ·  ' + (TERRITORY_NAMES[f.territory] || '') + '  ·  ' + id;
  $('#sheetNote').textContent = TEXT.cropNote;
  fillSheetFromData(id);
  $('#countersSection').hidden = true;
  $('#sheetAnimalsBtn').classList.remove('active');
  $('#sheetAnimalsBtn').innerHTML = TEXT.countButtonHtml;
  $('#sheet').classList.add('show');
}

/** Shows the stored counts and description of a field in the panel. */
export function fillSheetFromData(id) {
  const d = state.fieldsData[id] || { ...EMPTY_FIELD, notes: '' };
  SPECIES.forEach((k) => {
    const val = document.querySelector('.stepper[data-field="' + k + '"] .val');
    if (val) val.textContent = d[k] || 0;
  });
  $('#fieldNotes').value = d.notes || '';
}

async function saveNotes() {
  if (!state.selectedFieldId) return;
  const cur = state.fieldsData[state.selectedFieldId] || EMPTY_FIELD;
  const notes = $('#fieldNotes').value;
  if ((cur.notes || '') === notes) return;
  try {
    await saveFieldNotes(state.selectedFieldId, notes);
  } catch (e) {
    console.warn(e);
    toast(TEXT.saveFailed);
  }
}

export function closeSheet() {
  saveNotes();
  $('#sheet').classList.remove('show');
  state.selectedFieldId = null;
  document.querySelectorAll('.field-shape.selected').forEach((p) => p.classList.remove('selected'));
}

/** Fills the species icons in the counter rows with their colours. */
export function wireSheetIcons() {
  const icons = { icoHaas: ['ico-haas', 'hazen'], icoPatrijs: ['ico-patrijs', 'patrijzen'], icoFasant: ['ico-fasant', 'fazanten'] };
  for (const [elId, [symbol, species]] of Object.entries(icons)) {
    document.getElementById(elId).innerHTML = '<use href="#' + symbol + '" xlink:href="#' + symbol + '" fill="' + SPECIES_COLORS[species] + '"/>';
  }
}

export function initSheet() {
  // Save the description half a second after the last keystroke, and when leaving the box.
  let notesDebounce = null;
  $('#fieldNotes').addEventListener('input', () => {
    clearTimeout(notesDebounce);
    notesDebounce = setTimeout(saveNotes, 500);
  });
  $('#fieldNotes').addEventListener('blur', saveNotes);

  $('#sheetClose').onclick = closeSheet;
  $('#sheetAnimalsBtn').onclick = () => {
    $('#countersSection').hidden = false;
    $('#sheetAnimalsBtn').classList.add('active');
  };
  // M6: on a phone the open panel covers the lock button, so it can be opened from here.
  $('#unlockHint').onclick = () => requireUnlock(() => {});
  $('#sheetDrawBtn').onclick = () => requireUnlock(() => {
    closeSheet();
    openDrawToolbar();
  });

  document.querySelectorAll('.stepper button').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!state.selectedFieldId || !state.unlocked) return;
      const species = btn.parentElement.dataset.field;
      const cur = state.fieldsData[state.selectedFieldId] || EMPTY_FIELD;
      const next = nextCount(cur[species], Number(btn.dataset.d));
      btn.parentElement.querySelector('.val').textContent = next;
      try {
        await saveFieldCount(state.selectedFieldId, species, next);
      } catch (e) {
        console.warn(e);
        toast(TEXT.saveFailed);
      }
    });
  });
}

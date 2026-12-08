// The field panel at the bottom: description, counts and the draw button (FLD, CNT).
import { $ } from './dom.js';
import { WORLD } from './world-data.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { SPECIES, SPECIES_COLORS, TERRITORY_NAMES } from './config.js';
import { countOf, countChange, nextCount } from './geometry.js';
import { toast } from './toast.js';
import { mayEdit, requireEdit } from './permissions.js';
import { openDrawToolbar } from './drawings.js';
import { reportFailure } from './feedback.js';
import { changeFieldCount, saveFieldNotes } from './store.js';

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
  const d = state.fieldsData[id] || {};
  SPECIES.forEach((k) => {
    const val = document.querySelector('.stepper[data-field="' + k + '"] .val');
    if (val) val.textContent = countOf(d, k);
  });
  // Someone typing keeps what they typed; a change from elsewhere shows up afterwards (L7).
  const notes = $('#fieldNotes');
  if (document.activeElement !== notes) notes.value = d.notes || '';
}

function saveNotes() {
  const id = state.selectedFieldId;
  if (!id) return;
  const notes = $('#fieldNotes').value;
  if (((state.fieldsData[id] || {}).notes || '') === notes) return;
  reportFailure(saveFieldNotes(id, notes));
}

function changeCount(species, delta) {
  const id = state.selectedFieldId;
  const step = countChange((state.fieldsData[id] || {})[species], delta);
  if (step === 0) return;
  const val = document.querySelector('.stepper[data-field="' + species + '"] .val');
  val.textContent = nextCount(countOf(state.fieldsData[id], species), delta);
  // Without a connection this stays pending until it is back; the local copy already
  // has the new count, so the screen does not wait. If the change is refused, show
  // what is really stored again.
  reportFailure(changeFieldCount(id, species, step), (e) => {
    if (state.selectedFieldId === id) fillSheetFromData(id);
    // A bewerker whose decrease is refused: the count would have gone below zero.
    if (e.code === 'permission-denied' && step < 0 && mayEdit()) toast(TEXT.countConflict, 4500);
  });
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
  $('#sheetDrawBtn').onclick = () => requireEdit(() => {
    closeSheet();
    openDrawToolbar();
  });

  document.querySelectorAll('.stepper button').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.selectedFieldId || !mayEdit()) return;
      changeCount(btn.parentElement.dataset.field, Number(btn.dataset.d));
    });
  });
}

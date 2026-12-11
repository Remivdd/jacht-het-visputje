// The field panel at the bottom: description, counts and the draw button (FLD, CNT).
// The counters count in the open count of this phone (CNT-06). Without one, they show
// the count that is on the map, without + and -.
import { $ } from './dom.js';
import { WORLD } from './world-data.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { SPECIES, SPECIES_COLORS, TERRITORY_NAMES } from './config.js';
import { countOf, countChange, nextCount } from './geometry.js';
import { traqueOf, traqueColor, parseTraqueInput } from './traques.js';
import { LEGACY_COUNT, formatDate } from './counts.js';
import { activeCount } from './active-count.js';
import { openCountsPanel } from './counts-panel.js';
import { toast } from './toast.js';
import { mayEdit, requireEdit } from './permissions.js';
import { openDrawToolbar } from './drawings.js';
import { reportFailure } from './feedback.js';
import { changeCountEntry, saveFieldNotes, saveFieldTraque } from './store.js';
import { isSplit } from './field-parts.js';
import { startSplit, clearSplit, renderCutLayer } from './field-split.js';

/**
 * Opens the panel of a field. `part` is the part of a split field that was tapped
 * (TRQ-06): 1 or 2, or 0 for a field that is not split.
 */
export function onFieldTap(id, part = 0) {
  if (state.mode !== 'view') return;
  state.selectedFieldId = id;
  state.selectedPart = part;
  // A split field shows the tapped part, not the whole field.
  document.querySelectorAll('.field-shape').forEach((p) => p.classList.toggle('selected', p.dataset.id === id && !part));
  openSheet(id);
}

const fieldById = (id) => WORLD.fields.find((x) => x.id === id);

/** The part of the open field the panel is about: 0 for a whole field, else 1 or 2. */
function openPart(id) {
  if (!isSplit(fieldById(id), state.fieldsData[id])) return 0;
  return state.selectedPart === 2 ? 2 : 1;
}

/** What is stored as the traque of a part: `traque`, or `traque2` for part 2. */
function storedTraque(id, part) {
  const d = state.fieldsData[id] || {};
  return part === 2 ? d.traque2 : d.traque;
}

function openSheet(id) {
  const f = fieldById(id);
  $('#sheetTitle').textContent = TEXT.field;
  $('#sheetSub').textContent = (f.gewas || TEXT.unknownCrop) + '  ·  ' + (TERRITORY_NAMES[f.territory] || '') + '  ·  ' + id;
  $('#sheetNote').textContent = TEXT.cropNote;
  fillSheetFromData(id);
  $('#countersSection').hidden = true;
  $('#sheetAnimalsBtn').classList.remove('active');
  $('#sheetAnimalsBtn').innerHTML = TEXT.countButtonHtml;
  $('#sheet').classList.add('show');
}

/**
 * What the counters show: the open count of this phone, which can be counted in, or else
 * the count shown on the map, only to look at. Null when neither.
 */
function counterSource() {
  const active = activeCount();
  if (active) {
    return { label: TEXT.countingIn(active.name, formatDate(active.date)), entries: state.countEntries[active.id] || {}, editable: mayEdit() };
  }
  if (state.shownCount === LEGACY_COUNT) {
    return { label: TEXT.countViewing(TEXT.legacyCountName), entries: state.fieldsData, editable: false };
  }
  const shown = state.counts.find((c) => c.id === state.shownCount);
  if (shown) {
    return { label: TEXT.countViewing(shown.name + ' · ' + formatDate(shown.date)), entries: state.countEntries[shown.id] || {}, editable: false };
  }
  return null;
}

function fillCounters(id) {
  const source = counterSource();
  $('#counterRows').hidden = !source;
  $('#countersNone').hidden = Boolean(source);
  $('#countersSection').classList.toggle('readonly', !source || !source.editable);
  $('#countersFor').hidden = !source;
  if (!source) {
    $('#countersNoneText').textContent = mayEdit() ? TEXT.countNoneHere : TEXT.countNoneLid;
    return;
  }
  $('#countersFor').textContent = source.label;
  const d = source.entries[id] || {};
  SPECIES.forEach((k) => {
    const val = document.querySelector('.stepper[data-field="' + k + '"] .val');
    if (val) val.textContent = countOf(d, k);
  });
}

/** Shows the counts, traque and description of a field in the panel. */
export function fillSheetFromData(id) {
  const d = state.fieldsData[id] || {};
  fillCounters(id);
  // Someone typing keeps what they typed; a change from elsewhere shows up afterwards (L7).
  const notes = $('#fieldNotes');
  if (document.activeElement !== notes) notes.value = d.notes || '';
  const part = openPart(id);
  const wasSplit = state.selectedPart !== 0;
  state.selectedPart = part;
  const traque = traqueOf({ traque: storedTraque(id, part) });
  const text = traque === null ? '' : String(traque);
  const input = $('#traqueInput');
  // The box is saved for the field and part it shows, also when another one opens.
  if (document.activeElement !== input) {
    input.value = text;
    input.dataset.field = id;
    input.dataset.part = String(part);
    input.dataset.saved = text;
  } else if (input.dataset.field === id && Number(input.dataset.part) === part) {
    input.dataset.saved = text;
  }
  input.disabled = !mayEdit();
  $('#traqueDot').hidden = traque === null;
  if (traque !== null) $('#traqueDot').style.background = traqueColor(traque);
  // Splitting (TRQ-06).
  $('#splitInfo').hidden = !part;
  $('#splitInfo').textContent = part ? (mayEdit() ? TEXT.splitPart(part) : TEXT.splitPartLid(part)) : '';
  $('#splitBtn').hidden = Boolean(part);
  $('#splitClearBtn').hidden = !part;
  // The field was split or made whole by someone else: the outline follows.
  if (wasSplit !== (part !== 0)) {
    document.querySelectorAll('.field-shape').forEach((p) => p.classList.toggle('selected', p.dataset.id === id && !part));
  }
  renderCutLayer();
}

function saveNotes() {
  const id = state.selectedFieldId;
  if (!id) return;
  const notes = $('#fieldNotes').value;
  if (((state.fieldsData[id] || {}).notes || '') === notes) return;
  reportFailure(saveFieldNotes(id, notes));
}

/** Saves the traque code when it changed and is valid (TRQ-01). */
function saveTraque() {
  const input = $('#traqueInput');
  const id = input.dataset.field;
  const part = Number(input.dataset.part) || 0;
  if (!id || !state.selectedFieldId || !mayEdit()) return;
  const wanted = parseTraqueInput(input.value);
  if (wanted === undefined) {
    toast(TEXT.traqueInvalid, 3500);
    input.value = input.dataset.saved || '';
    return;
  }
  // Leaving the box and closing the panel both save: only the first one writes.
  const text = wanted === null ? '' : String(wanted);
  input.value = text;
  if (text === input.dataset.saved) return;
  input.dataset.saved = text;
  reportFailure(saveFieldTraque(id, wanted, part), () => {
    if (state.selectedFieldId === id) fillSheetFromData(id);
  });
  toast(TEXT.traqueSaved(wanted));
}

function changeCount(species, delta) {
  const id = state.selectedFieldId;
  const count = activeCount();
  if (!count) return;
  const entry = (state.countEntries[count.id] || {})[id] || {};
  const step = countChange(entry[species], delta);
  if (step === 0) return;
  const val = document.querySelector('.stepper[data-field="' + species + '"] .val');
  val.textContent = nextCount(countOf(entry, species), delta);
  // Without a connection this stays pending until it is back; the local copy already
  // has the new count, so the screen does not wait. If the change is refused, show
  // what is really stored again.
  reportFailure(changeCountEntry(count.id, id, species, step), (e) => {
    if (state.selectedFieldId === id) fillSheetFromData(id);
    // A bewerker whose decrease is refused: the count would have gone below zero.
    if (e.code === 'permission-denied' && step < 0 && mayEdit() && activeCount()) toast(TEXT.countConflict, 4500);
  });
}

export function closeSheet() {
  saveNotes();
  saveTraque();
  $('#sheet').classList.remove('show');
  state.selectedFieldId = null;
  state.selectedPart = 0;
  document.querySelectorAll('.field-shape.selected').forEach((p) => p.classList.remove('selected'));
  renderCutLayer();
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
    if (state.selectedFieldId) fillCounters(state.selectedFieldId);
    $('#countersSection').hidden = false;
    $('#sheetAnimalsBtn').classList.add('active');
  };
  $('#countersOpenPanel').onclick = () => {
    closeSheet();
    openCountsPanel();
  };
  // Saved when leaving the box or pressing enter; typing "12" does not save 1 first.
  $('#traqueInput').addEventListener('change', saveTraque);
  $('#traqueInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
  $('#sheetDrawBtn').onclick = () => requireEdit(() => {
    // Arrows drawn from a field in a traque get the colour of that traque (TRQ-03); for a
    // split field, the traque of the open part.
    const id = state.selectedFieldId;
    const color = traqueColor(traqueOf({ traque: storedTraque(id, openPart(id)) }));
    closeSheet();
    openDrawToolbar(color);
  });
  $('#splitBtn').onclick = () => requireEdit(() => {
    const id = state.selectedFieldId;
    if (!id) return;
    closeSheet();
    startSplit(id, (part) => onFieldTap(id, part));
  });
  $('#splitClearBtn').onclick = () => requireEdit(() => {
    const id = state.selectedFieldId;
    if (!id) return;
    clearSplit(id);
    state.selectedPart = 0;
    fillSheetFromData(id);
  });

  document.querySelectorAll('.stepper button').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.selectedFieldId || !mayEdit() || !activeCount()) return;
      changeCount(btn.parentElement.dataset.field, Number(btn.dataset.d));
    });
  });
}

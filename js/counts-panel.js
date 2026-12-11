// The overview of the counts (CNT-05 to CNT-09). Counts are not on the map by default,
// that is too busy (CNT-03): tapping a count here shows it, tapping it again hides it.
// A bewerker starts a count here, counts on in an open one ("Verder tellen") and closes
// it, which shows the total of that day with the region (CNT-08).
import { $, svgEl, setHref } from './dom.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { WORLD } from './world-data.js';
import { SPECIES, SPECIES_COLORS, TERRITORY_NAMES } from './config.js';
import {
  LEGACY_COUNT, countTotals, countedTerritories, sortCounts, isOpen, isoDate, formatDate, countName, parseDateInput,
} from './counts.js';
import { activeCount, setActiveCount } from './active-count.js';
import { mayEdit, requireEdit } from './permissions.js';
import { reportFailure } from './feedback.js';
import { toast } from './toast.js';
import { startCount, closeCount, reopenCount } from './store.js';
import { flyToFields } from './map-view.js';
import { hasCounts } from './geometry.js';
import { countedAreas, countedHectares } from './count-area.js';
import { metresPerPixel } from './print-layout.js';

const SPECIES_ICONS = { hazen: 'ico-haas', patrijzen: 'ico-patrijs', fazanten: 'ico-fasant' };

let onChange = () => {};
let onPrint = () => {};
// The count whose total is on screen in the closing dialog, and whether it is closed yet.
let summary = null;

/** Every count to list: the ones with a date, then the old one without a date (CNT-09). */
function availableCounts() {
  const list = sortCounts(state.counts).map((c) => {
    const entries = state.countEntries[c.id] || {};
    return { ...c, entries, totals: countTotals(entries) };
  });
  const legacy = countTotals(state.fieldsData);
  if (legacy.fields > 0) {
    list.push({ id: LEGACY_COUNT, name: TEXT.legacyCountName, legacy: true, entries: state.fieldsData, totals: legacy });
  }
  return list;
}

function findCount(id) {
  return availableCounts().find((c) => c.id === id) || null;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className, text, onClick) {
  const b = el('button', className, text);
  b.type = 'button';
  b.onclick = (e) => {
    e.stopPropagation();
    onClick();
  };
  return b;
}

/** Per species a small icon with the number. */
export function totalsLine(totals, className = 'count-totals') {
  const line = el('div', className);
  for (const k of SPECIES) {
    const item = el('span', 'count-total');
    item.dataset.species = k;
    item.title = TEXT.speciesName[k];
    const icon = svgEl('svg', { class: 'mini-icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
    icon.style.background = SPECIES_COLORS[k];
    const use = svgEl('use');
    setHref(use, '#' + SPECIES_ICONS[k]);
    icon.appendChild(use);
    // The name only shows in the large total when closing a count.
    item.append(icon, el('span', 'count-number', String(totals[k])), el('span', 'count-label', TEXT.speciesName[k].toLowerCase()));
    line.appendChild(item);
  }
  return line;
}

/**
 * "In Flanders Fields Geluwe · 3 velden · gebied 12,4 ha": where was counted (CNT-08), and
 * how large the whole counted area is (CNT-12).
 */
function regionText(c) {
  const region = countedTerritories(WORLD.fields, c.entries).map((t) => TERRITORY_NAMES[t] || t);
  const areas = countedAreas(WORLD.fields, c.entries || {});
  const size = areas.length ? [TEXT.countArea(countedHectares(WORLD.fields, areas, metresPerPixel(WORLD)))] : [];
  return [...region, TEXT.countFields(c.totals.fields), ...size].join(' · ');
}

function metaText(c) {
  if (c.legacy) return TEXT.countNoDate;
  return formatDate(c.date) + ' · ' + (isOpen(c) ? TEXT.countOpen : TEXT.countClosed);
}

function countRow(c) {
  const shown = state.shownCount === c.id;
  const here = activeCount();
  const row = el('div', 'count-row');
  row.dataset.id = c.id;
  row.dataset.status = c.legacy ? 'legacy' : c.status;
  row.classList.toggle('shown', shown);
  row.classList.toggle('counting-here', Boolean(here && here.id === c.id));

  const main = el('button', 'count-main');
  main.type = 'button';
  main.setAttribute('aria-pressed', String(shown));
  main.append(
    el('div', 'count-name', c.name),
    el('div', 'count-meta', metaText(c)),
    el('div', 'count-region', regionText(c)),
    totalsLine(c.totals),
    el('div', 'count-state', shown ? TEXT.countShown : TEXT.countTapToShow),
  );
  main.onclick = () => select(c.id);
  row.appendChild(main);

  const actions = el('div', 'count-actions');
  // Anyone may print a count: one sheet with the counted area and the totals (CNT-11).
  actions.appendChild(button('small-btn count-print', TEXT.countPrint, () => { closePanel(); onPrint(c.id); }));
  if (c.legacy) {
    row.appendChild(actions);
    return row;
  }
  if (isOpen(c)) {
    if (here && here.id === c.id) actions.appendChild(el('span', 'count-here', TEXT.countingHere));
    else if (mayEdit()) actions.appendChild(button('small-btn primary count-resume edit-only', TEXT.countResume, () => resume(c.id)));
    if (mayEdit()) actions.appendChild(button('small-btn count-close edit-only', TEXT.countClose, () => openSummary(c.id)));
  } else if (state.role === 'beheerder') {
    actions.appendChild(button('small-btn count-reopen admin-only', TEXT.countReopen, () => reopen(c.id)));
  }
  if (actions.childElementCount) row.appendChild(actions);
  return row;
}

/** Redraws the list; call it when the data changes, so the totals follow along. */
export function renderCountsList() {
  const counts = availableCounts();
  // A count that no longer exists cannot stay on the map. Wait for the counts to load,
  // so a count shown at start-up is not dropped before it arrived; a count just started
  // on this phone arrives a moment after it is shown.
  if (state.shownCount && state.countsLoaded && state.shownCount !== state.activeCountId
    && !counts.some((c) => c.id === state.shownCount)) {
    state.shownCount = null;
    onChange();
  }
  const list = $('#countsList');
  list.textContent = '';
  if (!counts.length) list.appendChild(el('div', 'panel-hint', TEXT.countsEmpty));
  for (const c of counts) list.appendChild(countRow(c));
  $('#countsToggle').classList.toggle('active', state.shownCount !== null);
  $('#countsToggle').classList.toggle('counting', activeCount() !== null);
  if (summary) renderSummary();
}

function closePanel() {
  $('#countsPanel').classList.remove('show');
  closeNewCountForm();
}

function show(id) {
  state.shownCount = id;
  renderCountsList();
  onChange();
}

/** Shows a count on the map from elsewhere in the app, for example after the old count was turned into it. */
export function showCount(id) {
  show(id);
}

function select(id) {
  state.shownCount = state.shownCount === id ? null : id;
  // Close the overview, so the map is visible straight away.
  closePanel();
  renderCountsList();
  onChange();
  // Show the whole counted area (CNT-10).
  const c = state.shownCount ? findCount(id) : null;
  if (!c) return;
  const counted = WORLD.fields.filter((f) => (c.legacy ? hasCounts(c.entries[f.id]) : c.entries[f.id]));
  if (counted.length) flyToFields(counted);
}

// ---------- starting, resuming, closing ----------

function openNewCountForm() {
  requireEdit(() => {
    $('#newCountName').value = '';
    $('#newCountDate').value = isoDate();
    $('#newCountForm').hidden = false;
    $('#newCountBtn').hidden = true;
    $('#newCountName').focus();
  });
}

function closeNewCountForm() {
  $('#newCountForm').hidden = true;
  $('#newCountBtn').hidden = false;
}

function submitNewCount(e) {
  e.preventDefault();
  if (!mayEdit()) return;
  const date = parseDateInput($('#newCountDate').value);
  if (!date) {
    toast(TEXT.countDateInvalid, 3500);
    return;
  }
  const name = countName($('#newCountName').value, date);
  const { id, saved } = startCount(name, date);
  reportFailure(saved, () => {
    if (state.activeCountId === id) setActiveCount(null);
    renderCountsList();
  });
  setActiveCount(id, { id, name, date, status: 'open' });
  closePanel();
  toast(TEXT.countStarted(name), 4000);
  show(id);
}

function resume(id) {
  requireEdit(() => {
    const c = findCount(id);
    if (!isOpen(c)) return;
    setActiveCount(id);
    closePanel();
    toast(TEXT.countResumed(c.name), 4000);
    show(id);
  });
}

function reopen(id) {
  if (state.role !== 'beheerder') return;
  reportFailure(reopenCount(id));
  toast(TEXT.countReopened);
}

/** The closing dialog: first the total so far and a question, then the end total. */
function openSummary(id) {
  requireEdit(() => {
    summary = { id, closed: false };
    renderSummary();
    $('#countSummary').hidden = false;
  });
}

function renderSummary() {
  const c = findCount(summary.id);
  if (!c) {
    hideSummary();
    return;
  }
  // Someone else closed it while this dialog was open: this is the end total now.
  if (!isOpen(c)) summary.closed = true;
  $('#countSummaryTitle').textContent = summary.closed ? TEXT.countSummaryClosed : TEXT.countSummaryAsk;
  $('#countSummaryName').textContent = c.name + ' · ' + formatDate(c.date);
  const totals = $('#countSummaryTotals');
  totals.textContent = '';
  totals.appendChild(totalsLine(c.totals, 'count-totals big'));
  $('#countSummaryRegion').textContent = c.totals.fields ? regionText(c) : TEXT.countNothingCounted;
  $('#countSummaryHint').textContent = summary.closed ? TEXT.countSummaryEnd : TEXT.countSummaryAskHint;
  $('#countSummaryCancel').hidden = summary.closed;
  $('#countSummaryConfirm').textContent = summary.closed ? TEXT.countSummaryDone : TEXT.countClose;
}

function hideSummary() {
  summary = null;
  $('#countSummary').hidden = true;
}

function confirmSummary() {
  if (!summary) return;
  if (summary.closed) {
    hideSummary();
    return;
  }
  const id = summary.id;
  reportFailure(closeCount(id), () => {
    if (summary && summary.id === id) {
      summary.closed = false;
      renderSummary();
    }
  });
  if (state.activeCountId === id) setActiveCount(null);
  summary.closed = true;
  closePanel();
  // The end total is what this count holds; show it on the map as well.
  show(id);
}

/**
 * `changed()` runs when another count (or none) is shown, to redraw the map; `print(id)`
 * opens the pages of a count.
 */
export function initCountsPanel({ changed, print }) {
  onChange = changed;
  onPrint = print;
  $('#countsToggle').onclick = () => {
    const open = $('#countsPanel').classList.toggle('show');
    if (open) {
      $('#infoPanel').classList.remove('show');
      renderCountsList();
    } else {
      closeNewCountForm();
    }
  };
  $('#newCountBtn').onclick = openNewCountForm;
  $('#newCountCancel').onclick = closeNewCountForm;
  $('#newCountForm').addEventListener('submit', submitNewCount);
  $('#countSummaryCancel').onclick = hideSummary;
  $('#countSummaryConfirm').onclick = confirmSummary;
  renderCountsList();
}

/** Opens the overview, for example from the field panel when no count runs here. */
export function openCountsPanel() {
  $('#infoPanel').classList.remove('show');
  $('#countsPanel').classList.add('show');
  renderCountsList();
}

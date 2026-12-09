// The overview of the counts (CNT-07). Counts are not on the map by default, that is too
// busy (CNT-03): tapping a count here shows it, tapping it again hides it.
import { $, svgEl, setHref } from './dom.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { WORLD } from './world-data.js';
import { SPECIES, SPECIES_COLORS, TERRITORY_NAMES } from './config.js';
import { LEGACY_COUNT, countTotals, countedTerritories } from './counts.js';

const SPECIES_ICONS = { hazen: 'ico-haas', patrijzen: 'ico-patrijs', fazanten: 'ico-fasant' };
const SPECIES_LABELS = { hazen: 'hazen', patrijzen: 'patrijzen', fazanten: 'fazanten' };

let onChange = () => {};

/** The counts to list. For now only the counts stored on the fields, without a date. */
function availableCounts() {
  const totals = countTotals(state.fieldsData);
  if (totals.fields === 0) return [];
  return [{ id: LEGACY_COUNT, name: TEXT.legacyCountName, entries: state.fieldsData, totals }];
}

function div(className, text) {
  const el = document.createElement('div');
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function totalsLine(totals) {
  const line = div('count-totals');
  for (const k of SPECIES) {
    const item = document.createElement('span');
    item.className = 'count-total';
    item.dataset.species = k;
    item.title = SPECIES_LABELS[k];
    const icon = svgEl('svg', { class: 'mini-icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
    icon.style.background = SPECIES_COLORS[k];
    const use = svgEl('use');
    setHref(use, '#' + SPECIES_ICONS[k]);
    icon.appendChild(use);
    const n = document.createElement('span');
    n.textContent = String(totals[k]);
    item.append(icon, n);
    line.appendChild(item);
  }
  return line;
}

/** Redraws the list; call it when the data changes, so the totals follow along. */
export function renderCountsList() {
  const counts = availableCounts();
  // A count that no longer exists cannot stay on the map.
  if (state.shownCount && !counts.some((c) => c.id === state.shownCount)) {
    state.shownCount = null;
    onChange();
  }
  const list = $('#countsList');
  list.textContent = '';
  if (!counts.length) list.appendChild(div('panel-hint', TEXT.countsEmpty));
  for (const c of counts) {
    const shown = state.shownCount === c.id;
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'count-row';
    row.dataset.id = c.id;
    row.setAttribute('aria-pressed', String(shown));
    const region = countedTerritories(WORLD.fields, c.entries).map((t) => TERRITORY_NAMES[t] || t);
    row.append(
      div('count-name', c.name),
      div('count-region', [...region, TEXT.countFields(c.totals.fields)].join(' · ')),
      totalsLine(c.totals),
      div('count-state', shown ? TEXT.countShown : TEXT.countTapToShow),
    );
    row.onclick = () => select(c.id);
    list.appendChild(row);
  }
  $('#countsToggle').classList.toggle('active', state.shownCount !== null);
}

function select(id) {
  state.shownCount = state.shownCount === id ? null : id;
  // Close the overview, so the map is visible straight away.
  $('#countsPanel').classList.remove('show');
  renderCountsList();
  onChange();
}

/** `changed()` runs when another count (or none) is shown, to redraw the map. */
export function initCountsPanel({ changed }) {
  onChange = changed;
  $('#countsToggle').onclick = () => {
    const open = $('#countsPanel').classList.toggle('show');
    if (open) {
      $('#infoPanel').classList.remove('show');
      renderCountsList();
    }
  };
  renderCountsList();
}

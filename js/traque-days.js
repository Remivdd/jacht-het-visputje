// Showing or hiding the traques of a day on the map (TRQ-05), from the bar on the map or the
// legend. Which days
// are hidden is kept on this device only: one hunter hiding day 2 changes nothing for others.
import { $ } from './dom.js';
import { WORLD } from './world-data.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { traqueGroups, traqueDays, traqueTextColor } from './traques.js';

const KEY = 'visputje.hiddenDays';

/** Reads the hidden days from the device at start-up. */
export function loadHiddenDays() {
  let days = [];
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (Array.isArray(stored)) days = stored.filter(Number.isInteger);
  } catch {
    // Nothing stored, or no storage in private mode: all days shown.
  }
  state.hiddenDays = new Set(days);
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify([...state.hiddenDays]));
  } catch {
    // Private mode without storage: the choice holds until the app is closed.
  }
}

/** Whether the traques of this day show on the map. */
export function isDayShown(day) {
  return !state.hiddenDays.has(day);
}

let onChanged = () => {};

/** Shows or hides one day, keeps the choice on this device and redraws. */
function setDayShown(day, shown) {
  if (shown) state.hiddenDays.delete(day); else state.hiddenDays.add(day);
  save();
  renderDayToggles(onChanged);
  onChanged();
}

/**
 * The days with traques get a button each in the bar on the map, and a row each in the
 * legend: tapping one shows or hides that day. `changed()` runs after a day was shown or
 * hidden.
 */
export function renderDayToggles(changed) {
  onChanged = changed;
  const days = traqueDays(traqueGroups(WORLD.fields, state.fieldsData));
  renderDayBar(days);
  renderLegendDays(days);
}

/** One button per day on the map, always in reach (TRQ-05). */
function renderDayBar(days) {
  const bar = $('#dayBar');
  if (!bar) return;
  bar.hidden = days.length === 0;
  const chips = $('#dayBarChips');
  chips.innerHTML = '';
  for (const { day, traques } of days) {
    const shown = isDayShown(day);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'day-chip';
    btn.dataset.day = day;
    btn.setAttribute('aria-pressed', String(shown));
    btn.title = shown ? TEXT.dayHide(day) : TEXT.dayShow(day);
    const name = document.createElement('span');
    name.textContent = TEXT.dayName(day);
    const dots = document.createElement('span');
    dots.className = 'day-dots';
    for (const t of traques.slice(0, 4)) {
      const dot = document.createElement('span');
      dot.className = 'day-dot';
      dot.style.background = t.color;
      dots.append(dot);
    }
    btn.append(name, dots);
    btn.addEventListener('click', () => setDayShown(day, !isDayShown(day)));
    chips.append(btn);
  }
}

/** One row per day in the legend: a box to show or hide the day, and its traques. */
function renderLegendDays(days) {
  const box = $('#legendDays');
  if (!box) return;
  box.innerHTML = '';
  $('#legendDaysEmpty').hidden = days.length > 0;
  for (const { day, traques } of days) {
    const row = document.createElement('label');
    row.className = 'day-toggle';
    row.dataset.day = day;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = isDayShown(day);
    input.addEventListener('change', () => setDayShown(day, input.checked));
    const name = document.createElement('span');
    name.className = 'day-name';
    name.textContent = TEXT.dayName(day);
    const chips = document.createElement('span');
    chips.className = 'day-chips';
    for (const t of traques) {
      const chip = document.createElement('span');
      chip.className = 'legend-traque';
      chip.style.background = t.color;
      chip.style.color = traqueTextColor(t.color);
      chip.textContent = t.code;
      chips.append(chip);
    }
    row.append(input, name, chips);
    box.append(row);
  }
}

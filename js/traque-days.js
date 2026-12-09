// Showing or hiding the traques of a day on the map (TRQ-05), from the legend. Which days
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

/**
 * One row per day in the legend: a box to show or hide the day, and its traques in their
 * colours. `changed()` runs after a box was ticked or unticked.
 */
export function renderDayToggles(changed) {
  const box = $('#legendDays');
  if (!box) return;
  box.innerHTML = '';
  const days = traqueDays(traqueGroups(WORLD.fields, state.fieldsData));
  $('#legendDaysEmpty').hidden = days.length > 0;
  for (const { day, traques } of days) {
    const row = document.createElement('label');
    row.className = 'day-toggle';
    row.dataset.day = day;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = isDayShown(day);
    input.addEventListener('change', () => {
      if (input.checked) state.hiddenDays.delete(day); else state.hiddenDays.add(day);
      save();
      changed();
    });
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

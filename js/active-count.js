// The open count this phone counts in (CNT-06). Kept on the device, so after the phone
// died or the app was closed, counting goes on in the same count. Another phone joins it
// with "Verder tellen" in the overview of the counts.
import { state } from './state.js';
import { isOpen } from './counts.js';

const KEY = 'visputje.activeCount';
// A count started on this phone a moment ago: the database reports it a little later.
let justStarted = null;

function read() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function write(id) {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode without storage: counting still works until the app is closed.
  }
}

/** Reads the count from the device at start-up. */
export function loadActiveCount() {
  state.activeCountId = read();
}

/** `started` is the new count itself, when this phone just started it. */
export function setActiveCount(id, started = null) {
  state.activeCountId = id || null;
  justStarted = started && started.id === state.activeCountId ? started : null;
  write(state.activeCountId);
}

/** The count this phone counts in, while it is open; otherwise null. */
export function activeCount() {
  if (!state.activeCountId) return null;
  const count = state.counts.find((c) => c.id === state.activeCountId);
  if (count) return isOpen(count) ? count : null;
  return justStarted;
}

/**
 * After new counts arrived: when the count of this phone was closed (here or on another
 * phone), this phone stops counting in it. Returns that count, to say so once.
 */
export function dropClosedActiveCount() {
  if (!state.activeCountId) return null;
  const count = state.counts.find((c) => c.id === state.activeCountId);
  if (!count || isOpen(count)) return null;
  setActiveCount(null);
  return count;
}

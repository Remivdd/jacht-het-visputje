// The connection status in the header (SYN-03).
import { $ } from './dom.js';
import { TEXT } from './texts.js';
import { toast } from './toast.js';
import { syncState } from './sync-status.js';

// Right after opening, the data comes from the local copy while the app connects;
// that is not "offline" yet.
const START_GRACE_MS = 5000;

const input = { online: navigator.onLine, starting: true, fromCache: true, pendingWrites: false, error: null };

function render() {
  const chip = $('#syncStatus');
  const state = syncState(input);
  chip.dataset.state = state;
  chip.textContent = TEXT.sync[state];
}

/** Takes the latest sync state from store.js: { fromCache, pendingWrites, error }. */
export function updateSyncStatus(status) {
  Object.assign(input, status);
  render();
}

/** Shows the status; called once the data starts syncing. */
export function initSyncChip() {
  $('#syncStatus').hidden = false;
  window.addEventListener('online', () => { input.online = true; render(); });
  window.addEventListener('offline', () => { input.online = false; render(); });
  setTimeout(() => { input.starting = false; render(); }, START_GRACE_MS);
  $('#syncStatus').onclick = () => toast(TEXT.syncHelp[syncState(input)], 5000);
  render();
}

// Works out what the connection status in the header shows (SYN-03).
// Pure: the inputs come from the browser and from Firestore, see sync-chip.js.

/**
 * @param {object} s
 * @param {boolean} s.online        the browser thinks it has a network
 * @param {boolean} s.starting      the app opened a few seconds ago
 * @param {boolean} s.fromCache     at least one list still shows saved data, not the server's
 * @param {boolean} s.pendingWrites changes are waiting for the server
 * @param {string|null} s.error     Firestore error code of a list that stopped syncing
 * @returns {'ok'|'connecting'|'sending'|'offline'|'offlinePending'|'denied'|'error'}
 */
export function syncState({ online, starting, fromCache, pendingWrites, error }) {
  if (error === 'permission-denied') return 'denied';
  if (error) return 'error';
  if (online && fromCache && starting) return 'connecting';
  if (!online || fromCache) return pendingWrites ? 'offlinePending' : 'offline';
  return pendingWrites ? 'sending' : 'ok';
}

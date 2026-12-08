import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncState } from '../../js/sync-status.js';
import { TEXT } from '../../js/texts.js';

const base = { online: true, starting: false, fromCache: false, pendingWrites: false, error: null };

test('SYN_03_syncState_ConnectedWhenEverythingCameFromTheServer', () => {
  assert.equal(syncState(base), 'ok');
});

test('SYN_03_syncState_ConnectingWhileStartingFromCache', () => {
  assert.equal(syncState({ ...base, starting: true, fromCache: true }), 'connecting');
  assert.equal(syncState({ ...base, starting: false, fromCache: true }), 'offline');
});

test('SYN_03_syncState_OfflineWithoutNetwork', () => {
  assert.equal(syncState({ ...base, online: false }), 'offline');
  assert.equal(syncState({ ...base, online: false, pendingWrites: true }), 'offlinePending');
  assert.equal(syncState({ ...base, fromCache: true, pendingWrites: true }), 'offlinePending');
});

test('SYN_03_syncState_SendingWhileWritesWait', () => {
  assert.equal(syncState({ ...base, pendingWrites: true }), 'sending');
});

test('SYN_03_syncState_ErrorsWinOverEverythingElse', () => {
  assert.equal(syncState({ ...base, online: false, error: 'permission-denied' }), 'denied');
  assert.equal(syncState({ ...base, error: 'unavailable' }), 'error');
});

test('SYN_03_syncState_EveryStateHasAText', () => {
  for (const state of ['ok', 'connecting', 'sending', 'offline', 'offlinePending', 'denied', 'error']) {
    assert.equal(typeof TEXT.sync[state], 'string', state);
    assert.equal(typeof TEXT.syncHelp[state], 'string', state);
    // Must fit next to the title on a phone.
    assert.ok(TEXT.sync[state].length <= 15, state + ' text too long');
  }
  assert.match(TEXT.sync.denied, /Geen toegang/);
  assert.match(TEXT.sync.offline, /Offline/);
});

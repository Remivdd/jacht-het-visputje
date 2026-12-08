// Edit lock: counting, pins and drawing need the code; viewing and notes stay open.
// The code is readable in the public source, so this only prevents accidental edits.
// Milestone 3 replaces it with sign-in and database rules (docs/adr/0002).
import { $ } from './dom.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { toast } from './toast.js';

const LOCK_CODE = '1379';

let afterUnlock = null;
let onLockedHandler = () => {};

function setUnlocked(unlocked) {
  state.unlocked = unlocked;
  $('#fabLock').classList.toggle('on', unlocked);
  $('#fabLock').title = unlocked ? TEXT.lockClose : TEXT.lockOpen;
  $('#lockShackle').setAttribute('d', unlocked ? 'M8 11V8a4 4 0 0 1 7.6-1.7' : 'M8 11V8a4 4 0 0 1 8 0v3');
  $('#sheet').classList.toggle('locked', !unlocked);
  if (!unlocked) {
    onLockedHandler();
    toast(TEXT.locked);
  } else {
    toast(TEXT.unlocked);
  }
}

function openLockModal(then) {
  afterUnlock = then || null;
  $('#lockError').textContent = '';
  $('#lockInput').value = '';
  $('#lockModal').hidden = false;
  setTimeout(() => $('#lockInput').focus(), 50);
}

function closeLockModal() {
  $('#lockModal').hidden = true;
  afterUnlock = null;
}

function tryUnlock() {
  if ($('#lockInput').value === LOCK_CODE) {
    const then = afterUnlock;
    closeLockModal();
    setUnlocked(true);
    if (then) then();
  } else {
    $('#lockError').textContent = TEXT.wrongCode;
    $('#lockInput').value = '';
  }
}

/** Runs `then` right away when unlocked, otherwise after the code has been entered. */
export function requireUnlock(then) {
  if (state.unlocked) then();
  else openLockModal(then);
}

/** `onLocked` runs when the user closes the lock, to leave any editing mode. */
export function initLock({ onLocked }) {
  onLockedHandler = onLocked;
  $('#lockOk').onclick = tryUnlock;
  $('#lockCancel').onclick = closeLockModal;
  $('#lockInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') tryUnlock(); });
  $('#fabLock').onclick = () => (state.unlocked ? setUnlocked(false) : openLockModal(null));
}

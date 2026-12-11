// Signing in and out, and the membership of the signed-in user (AUTH-04, AUTH-05).
import { $ } from './dom.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { accountView, canEdit } from './roles.js';
import {
  auth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
} from './firebase.js';
import { watchMember, clearLocalCopy } from './store.js';
import { setActiveCount } from './active-count.js';
import { initBackup, resetBackup } from './backup.js';
import { isUserName, signInAddress, shownLogin } from './login-name.js';

const input = { authReady: false, user: null, member: undefined, memberError: null };
let stopMember = null;
let leaving = false;
let onReady = () => {};

function render() {
  const view = accountView(input);
  $('#authScreen').hidden = view === 'ready';
  $('#authForm').hidden = view !== 'signIn';
  $('#authMessage').hidden = view === 'signIn' || view === 'ready';
  if (TEXT.account[view]) $('#authMessageText').textContent = TEXT.account[view];
  // Someone who is stuck (no membership, no access) can still sign out.
  $('#authMessageSignOut').hidden = !input.user;
  if (view !== 'ready') return;

  state.role = input.member.role;
  document.body.classList.toggle('can-edit', canEdit(state.role));
  document.body.classList.toggle('is-admin', state.role === 'beheerder');
  $('#accountName').textContent = input.member.name || shownLogin(input.user.email);
  $('#accountRole').textContent = TEXT.roleLabel[state.role];
  $('#accountEmail').textContent = shownLogin(input.user.email);
  onReady(state.role);
}

/**
 * Signs out and removes the copy of the data on this device, so the next person on a
 * shared phone sees nothing. The page reloads to start clean.
 */
async function leave() {
  if (leaving) return;
  leaving = true;
  try {
    await signOut(auth);
  } catch (e) {
    console.warn(e);
  }
  // The next person on this phone does not count on in this count.
  setActiveCount(null);
  try {
    await clearLocalCopy();
  } catch (e) {
    // Another open tab still uses the copy; signing out there clears it.
    console.warn(e);
  }
  location.reload();
}

async function submitSignIn(e) {
  e.preventDefault();
  const email = signInAddress($('#authEmail').value);
  const password = $('#authPassword').value;
  $('#authError').textContent = '';
  $('#authInfo').textContent = '';
  if (!email || !password) {
    $('#authError').textContent = TEXT.authError('auth/missing-password');
    return;
  }
  $('#authSubmit').disabled = true;
  try {
    await signInWithEmailAndPassword(auth, email, password);
    $('#authPassword').value = '';
  } catch (err) {
    $('#authError').textContent = TEXT.authError(err.code);
  } finally {
    $('#authSubmit').disabled = false;
  }
}

async function requestReset() {
  const email = $('#authEmail').value.trim();
  $('#authError').textContent = '';
  $('#authInfo').textContent = '';
  if (!email) {
    $('#authError').textContent = TEXT.resetNeedsEmail;
    return;
  }
  // A name account has no mailbox: the beheerder sets its password in the console.
  if (isUserName(email)) {
    $('#authInfo').textContent = TEXT.resetForName;
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    $('#authInfo').textContent = TEXT.resetSent;
  } catch (err) {
    // Same answer whether the address exists or not; only a connection problem differs.
    if (err.code === 'auth/network-request-failed') $('#authError').textContent = TEXT.authError(err.code);
    else $('#authInfo').textContent = TEXT.resetSent;
  }
}

/**
 * Shows the sign-in screen until a member is signed in. `ready(role)` runs each time the
 * membership is known or changes.
 */
export function initAccount({ ready }) {
  onReady = ready;
  $('#authForm').addEventListener('submit', submitSignIn);
  $('#authReset').onclick = requestReset;
  $('#authMessageSignOut').onclick = leave;
  $('#signOutBtn').onclick = leave;
  $('#fabAccount').onclick = () => {
    if (!$('#accountPanel').classList.toggle('show')) resetBackup();
  };
  initBackup();

  onAuthStateChanged(auth, (user) => {
    input.authReady = true;
    if (stopMember) { stopMember(); stopMember = null; }
    if (!user) {
      // Signed out in another tab: clean up here too.
      if (input.user) { leave(); return; }
      Object.assign(input, { user: null, member: undefined, memberError: null });
      render();
      return;
    }
    Object.assign(input, { user, member: undefined, memberError: null });
    render();
    stopMember = watchMember(user.uid, (member) => {
      input.member = member;
      input.memberError = null;
      render();
    }, (err) => {
      console.warn('membership', err);
      input.memberError = err.code || 'unknown';
      render();
    });
  });
  render();
}

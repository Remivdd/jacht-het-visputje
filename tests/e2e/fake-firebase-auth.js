// In-memory stand-in for firebase-auth.js during browser tests.
// Accounts: set globalThis.__FAKE_USERS = { 'email': { password, uid } } before the app
// loads. The signed-in user is kept in sessionStorage, so it survives a reload like the
// real SDK keeps it in IndexedDB.

const KEY = '__fakeAuthUser';
const listeners = [];

function stored() {
  const raw = sessionStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : null;
}

const auth = { currentUser: stored(), languageCode: null };

function notify() {
  for (const cb of listeners) queueMicrotask(() => cb(auth.currentUser));
}

function authError(code) {
  const err = new Error('Firebase: Error (' + code + ').');
  err.code = code;
  return err;
}

export function getAuth() {
  return auth;
}

export function connectAuthEmulator() {
  throw new Error('The fake sign-in cannot connect to an emulator');
}

export function onAuthStateChanged(_auth, cb) {
  listeners.push(cb);
  queueMicrotask(() => cb(auth.currentUser));
  return () => listeners.splice(listeners.indexOf(cb), 1);
}

export async function signInWithEmailAndPassword(_auth, email, password) {
  const account = (globalThis.__FAKE_USERS || {})[email];
  if (!account || account.password !== password) throw authError('auth/invalid-credential');
  auth.currentUser = { uid: account.uid, email };
  sessionStorage.setItem(KEY, JSON.stringify(auth.currentUser));
  notify();
  return { user: auth.currentUser };
}

export async function signOut() {
  auth.currentUser = null;
  sessionStorage.removeItem(KEY);
  notify();
}

export async function sendPasswordResetEmail() {}

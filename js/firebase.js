// Firebase setup. Who may read or write is decided by the database rules (firestore.rules).
import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { getAuth, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

export {
  doc, setDoc, updateDoc, deleteDoc, addDoc, collection, onSnapshot, increment, writeBatch,
  getDocsFromServer, terminate, clearIndexedDbPersistence,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

export {
  onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const app = initializeApp(firebaseConfig);

// Keep a copy of the data in the browser (IndexedDB), so the app shows the last known
// counts, pins and drawings without a connection and sends changes once it is back
// (SYN-02). Several open tabs share the copy. Where the browser cannot store it, the
// SDK falls back to memory and the app still works online. Signing out clears it.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

// Sign-in stays on the device (IndexedDB), also in an app on the home screen.
export const auth = getAuth(app);
auth.languageCode = 'nl';

// Tests only: ?emulator=127.0.0.1:8080 talks to a local Firestore emulator, and to the
// Auth emulator on port 9099 of the same host, instead of the real project. Only
// accepted when both the app and the emulator run on this computer, so a link can never
// send someone's data or password to another machine.
const THIS_COMPUTER = ['localhost', '127.0.0.1'];
const [emulatorHost, emulatorPort] = (new URLSearchParams(location.search).get('emulator') || '').split(':');
if (THIS_COMPUTER.includes(location.hostname) && THIS_COMPUTER.includes(emulatorHost)) {
  connectFirestoreEmulator(db, emulatorHost, Number(emulatorPort));
  connectAuthEmulator(auth, 'http://' + emulatorHost + ':9099', { disableWarnings: true });
}

// Firebase setup. The config below identifies the project; it is not a secret.
// Who may read or write is decided by the Firestore security rules (firestore.rules).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { getAuth, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

export {
  doc, setDoc, updateDoc, deleteDoc, addDoc, collection, onSnapshot, increment,
  terminate, clearIndexedDbPersistence,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

export {
  onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const firebaseConfig = {
  apiKey: 'AIzaSyAUbTvvBU-AUu0ixnEDiJT6WcaRViwCLOA',
  authDomain: 'jacht-visputje.firebaseapp.com',
  projectId: 'jacht-visputje',
  storageBucket: 'jacht-visputje.firebasestorage.app',
  messagingSenderId: '700069104806',
  appId: '1:700069104806:web:3629c21d68fabe55cb3867',
};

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
// accepted on localhost, so a shared link can never send someone's data elsewhere.
const emulator = new URLSearchParams(location.search).get('emulator');
if (emulator && ['localhost', '127.0.0.1'].includes(location.hostname)) {
  const [host, port] = emulator.split(':');
  connectFirestoreEmulator(db, host, Number(port));
  connectAuthEmulator(auth, 'http://' + host + ':9099', { disableWarnings: true });
}

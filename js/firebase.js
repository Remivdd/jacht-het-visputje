// Firebase setup. The config below identifies the project; it is not a secret.
// Who may read or write is decided by the Firestore security rules (docs/adr/0002).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js';
import { getFirestore, connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js';

export {
  doc, setDoc, updateDoc, deleteDoc, addDoc, collection, onSnapshot,
} from 'https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyAUbTvvBU-AUu0ixnEDiJT6WcaRViwCLOA',
  authDomain: 'jacht-visputje.firebaseapp.com',
  projectId: 'jacht-visputje',
  storageBucket: 'jacht-visputje.firebasestorage.app',
  messagingSenderId: '700069104806',
  appId: '1:700069104806:web:3629c21d68fabe55cb3867',
};

export const db = getFirestore(initializeApp(firebaseConfig));

// Tests only: ?emulator=127.0.0.1:8080 talks to a local Firestore emulator instead of the
// real database. Only accepted on localhost, so a shared link can never send someone's
// data elsewhere.
const emulator = new URLSearchParams(location.search).get('emulator');
if (emulator && ['localhost', '127.0.0.1'].includes(location.hostname)) {
  const [host, port] = emulator.split(':');
  connectFirestoreEmulator(db, host, Number(port));
}

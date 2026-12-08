// Read-only export of all app data to a JSON file: a backup before the database rules
// or the data model change (milestone 3, DAT-02). This script never writes to the database.
// The beheerder can make the same file with the backup button in the app (js/export.js).
//
// Run in the repository folder, after `npm install`:
//
//   node scripts/export-data.mjs --email=jij@voorbeeld.be
//       Signs in first and asks for the password. Needed once firestore.rules is live;
//       a beheerder also gets the members.
//
//   node scripts/export-data.mjs
//       Reads without signing in. Only works while the database is open to everyone.
//
//   node scripts/export-data.mjs --emulator=127.0.0.1:8080 [--email=...]
//       Against the local emulators instead of the real project (for testing).
//
// The file is written to export/, which is kept out of git and out of the hosting.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { initializeApp } from 'firebase/app';
import {
  getFirestore, connectFirestoreEmulator, collection, getDocs, terminate,
} from 'firebase/firestore';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { firebaseConfig } from '../js/firebase-config.js';
import { EXPORT_COLLECTIONS, buildExport, exportFilename } from '../js/export.js';
const arg = (name) => (process.argv.find((a) => a.startsWith('--' + name + '=')) || '').split('=')[1];

/** Asks for the password without showing it on screen. */
function askPassword(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl.stdoutMuted = false;
    rl._writeToOutput = (s) => { if (!rl.stdoutMuted) rl.output.write(s); };
    rl.question(question, (answer) => { rl.close(); process.stdout.write('\n'); resolve(answer); });
    rl.stdoutMuted = true;
  });
}

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);
  const auth = getAuth(app);
  const emulator = arg('emulator');
  if (emulator) {
    const [host, port] = emulator.split(':');
    connectFirestoreEmulator(db, host, Number(port));
    connectAuthEmulator(auth, 'http://' + host + ':9099', { disableWarnings: true });
  }

  const email = arg('email');
  if (email) {
    const password = process.env.VISPUTJE_PASSWORD || await askPassword('Wachtwoord voor ' + email + ': ');
    await signInWithEmailAndPassword(auth, email, password);
  }

  const when = new Date();
  const collections = {};
  for (const name of EXPORT_COLLECTIONS) {
    try {
      const snap = await getDocs(collection(db, name));
      collections[name] = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
      console.log(name + ': ' + snap.size + ' documenten');
    } catch (e) {
      if (e.code !== 'permission-denied') throw e;
      if (name !== 'members') throw new Error('Geen toegang tot ' + name + '. Meld je aan met --email=jouw@adres.be.');
      console.log(name + ': overgeslagen, alleen een beheerder mag die lezen');
    }
  }

  const out = buildExport(collections, when, firebaseConfig.projectId + (emulator ? ' (emulator)' : ''));
  mkdirSync('export', { recursive: true });
  const file = 'export/' + exportFilename(when);
  writeFileSync(file, JSON.stringify(out, null, 2));
  console.log('Bewaard in ' + file);

  if (email) await signOut(auth);
  await terminate(db);
}

main().then(() => process.exit(0), (e) => {
  console.error('Export mislukt: ' + (e.code || '') + ' ' + e.message);
  process.exit(1);
});

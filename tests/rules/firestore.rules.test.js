// Tests for firestore.rules against the Firestore emulator. Run with: npm run test:rules
// (starts the emulator, needs Java). Never touches the real database.
import { test, before, beforeEach, after } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment, assertFails, assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, getDocs, increment,
} from 'firebase/firestore';

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
let env;

const NOW = '2026-12-08T10:00:00.000Z';
const MEMBERS = {
  lidUid: { name: 'Lid', role: 'lid' },
  bewerkerUid: { name: 'Bewerker', role: 'bewerker' },
  beheerderUid: { name: 'Beheerder', role: 'beheerder' },
};

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-visputje-rules',
    firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8'), host, port: Number(port) },
  });
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [uid, data] of Object.entries(MEMBERS)) await setDoc(doc(db, 'members', uid), data);
    // Documents as the current app wrote them, before sign-in existed (DAT-03).
    await setDoc(doc(db, 'fields', 'v11'), { hazen: 2, patrijzen: 1, fazanten: 0, notes: 'Testveld', updatedAt: NOW, legacy: true });
    await setDoc(doc(db, 'water', 'w1'), { notes: 'Vijver' });
    await setDoc(doc(db, 'pins', 'p1'), { type: 'hoogzit', desc: 'Hoogzit', x: 6000, y: 8400, createdAt: NOW });
    await setDoc(doc(db, 'drawings', 'd1'), { type: 'dot', points: [{ x: 6100, y: 8500 }], color: '#16a34a', createdAt: NOW });
  });
});

after(async () => {
  await env.cleanup();
});

const as = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();
const stamp = (uid) => ({ updatedBy: uid, updatedAt: NOW });
const newPin = (uid, extra = {}) => ({ type: 'gevaar', desc: 'Prikkeldraad', x: 6170, y: 8579, createdAt: NOW, createdBy: uid, ...extra });
const newArrow = (uid, extra = {}) => ({
  type: 'arrow', points: [{ x: 6000, y: 8600 }, { x: 6300, y: 8500 }], color: '#eab308', createdAt: NOW, createdBy: uid, ...extra,
});

test('AUTH_01_rules_NobodyWithoutAnAccountCanReadOrWrite', async () => {
  const db = as(null);
  for (const name of ['fields', 'water', 'pins', 'drawings', 'members']) {
    await assertFails(getDocs(collection(db, name)));
  }
  await assertFails(setDoc(doc(db, 'fields', 'v11'), { notes: 'x' }, { merge: true }));
  await assertFails(deleteDoc(doc(db, 'pins', 'p1')));
});

test('AUTH_01_rules_AnAccountWithoutMembershipCanReadNothing', async () => {
  const db = as('strangerUid');
  for (const name of ['fields', 'water', 'pins', 'drawings']) {
    await assertFails(getDocs(collection(db, name)));
  }
  await assertFails(getDoc(doc(db, 'members', 'lidUid')));
});

test('AUTH_01_rules_UnknownCollectionsAreClosedEvenForTheAdministrator', async () => {
  const db = as('beheerderUid');
  await assertFails(setDoc(doc(db, 'other', 'x'), { a: 1 }));
  await assertFails(getDoc(doc(db, 'other', 'x')));
});

test('AUTH_03_rules_EveryMemberCanReadTheSharedData', async () => {
  const db = as('lidUid');
  for (const name of ['fields', 'water', 'pins', 'drawings']) {
    await assertSucceeds(getDocs(collection(db, name)));
  }
});

test('AUTH_05_rules_MembersSeeOnlyTheirOwnMembershipUnlessAdministrator', async () => {
  await assertSucceeds(getDoc(doc(as('lidUid'), 'members', 'lidUid')));
  await assertFails(getDoc(doc(as('lidUid'), 'members', 'bewerkerUid')));
  await assertSucceeds(getDocs(collection(as('beheerderUid'), 'members')));
});

test('AUTH_05_rules_LidCanWriteNotesButNotCounts', async () => {
  const db = as('lidUid');
  await assertSucceeds(setDoc(doc(db, 'fields', 'v11'), { notes: 'Maïs geoogst', ...stamp('lidUid') }, { merge: true }));
  await assertSucceeds(setDoc(doc(db, 'fields', 'v12'), { notes: 'Nieuw veld', ...stamp('lidUid') }, { merge: true }));
  await assertSucceeds(setDoc(doc(db, 'water', 'w1'), { notes: '2 m diep', ...stamp('lidUid') }, { merge: true }));
  await assertFails(setDoc(doc(db, 'fields', 'v11'), { hazen: increment(1), ...stamp('lidUid') }, { merge: true }));
  await assertFails(addDoc(collection(db, 'pins'), newPin('lidUid')));
  await assertFails(addDoc(collection(db, 'drawings'), newArrow('lidUid')));
  await assertFails(deleteDoc(doc(db, 'pins', 'p1')));
  await assertFails(deleteDoc(doc(db, 'drawings', 'd1')));
});

test('DAT_04_rules_EveryChangeNamesTheSignedInUser', async () => {
  const db = as('lidUid');
  await assertFails(setDoc(doc(db, 'fields', 'v11'), { notes: 'x' }, { merge: true }));
  await assertFails(setDoc(doc(db, 'fields', 'v11'), { notes: 'x', ...stamp('bewerkerUid') }, { merge: true }));
  await assertFails(setDoc(doc(db, 'water', 'w1'), { notes: 'x' }, { merge: true }));
  await assertFails(addDoc(collection(as('bewerkerUid'), 'pins'), newPin('lidUid')));
  await assertFails(addDoc(collection(as('bewerkerUid'), 'drawings'), newArrow('lidUid')));
});

test('CNT_04_rules_BewerkerCountsWithIncrementsAndNeverBelowZero', async () => {
  const db = as('bewerkerUid');
  await assertSucceeds(setDoc(doc(db, 'fields', 'v11'), { hazen: increment(1), ...stamp('bewerkerUid') }, { merge: true }));
  await assertSucceeds(setDoc(doc(db, 'fields', 'v11'), { patrijzen: increment(-1), ...stamp('bewerkerUid') }, { merge: true }));
  // patrijzen is now 0: going lower is refused (CNT-01), also when two people press at once.
  await assertFails(setDoc(doc(db, 'fields', 'v11'), { patrijzen: increment(-1), ...stamp('bewerkerUid') }, { merge: true }));
  await assertFails(setDoc(doc(db, 'fields', 'v11'), { fazanten: 1.5, ...stamp('bewerkerUid') }, { merge: true }));
  await assertFails(setDoc(doc(db, 'fields', 'v11'), { fazanten: '3', ...stamp('bewerkerUid') }, { merge: true }));
  const after = (await getDoc(doc(db, 'fields', 'v11'))).data();
  if (after.hazen !== 3 || after.patrijzen !== 0) throw new Error('unexpected counts ' + JSON.stringify(after));
});

test('DAT_03_rules_OlderDocumentsWithOtherKeysStayEditable', async () => {
  // v11 has a "legacy" key that the rules do not know; changing the notes still works.
  await assertSucceeds(setDoc(doc(as('lidUid'), 'fields', 'v11'), { notes: 'ok', ...stamp('lidUid') }, { merge: true }));
  // Adding unknown keys does not.
  await assertFails(setDoc(doc(as('beheerderUid'), 'fields', 'v11'), { extra: 1, ...stamp('beheerderUid') }, { merge: true }));
});

test('TRQ_01_rules_BewerkerGivesAFieldATraqueNumberOrRemovesIt', async () => {
  const db = as('bewerkerUid');
  const set = (traque) => setDoc(doc(db, 'fields', 'v11'), { traque, ...stamp('bewerkerUid') }, { merge: true });
  await assertSucceeds(set(1));
  await assertSucceeds(set(99));
  await assertSucceeds(set(null));
  await assertSucceeds(setDoc(doc(db, 'fields', 'v12'), { traque: 3, ...stamp('bewerkerUid') }, { merge: true }));
  for (const wrong of [0, 100, -1, 2.5, '3', true, [1], { n: 1 }]) await assertFails(set(wrong));
  const after = (await getDoc(doc(db, 'fields', 'v11'))).data();
  if (after.traque !== null || after.hazen !== 2) throw new Error('unexpected field ' + JSON.stringify(after));
});

test('TRQ_04_rules_OnlyEditorsSetTraqueNumbers', async () => {
  await assertFails(setDoc(doc(as('lidUid'), 'fields', 'v11'), { traque: 2, ...stamp('lidUid') }, { merge: true }));
  await assertFails(setDoc(doc(as('lidUid'), 'fields', 'v11'), { traque: 2, notes: 'x', ...stamp('lidUid') }, { merge: true }));
  await assertFails(setDoc(doc(as(null), 'fields', 'v11'), { traque: 2 }, { merge: true }));
  await assertSucceeds(setDoc(doc(as('beheerderUid'), 'fields', 'v11'), { traque: 2, ...stamp('beheerderUid') }, { merge: true }));
  // A lid can still change the notes of a field that has a traque.
  await assertSucceeds(setDoc(doc(as('lidUid'), 'fields', 'v11'), { notes: 'Traque 2', ...stamp('lidUid') }, { merge: true }));
});

test('FLD_01_rules_OnlyFieldsAndPondsFromTheMap', async () => {
  const db = as('beheerderUid');
  await assertFails(setDoc(doc(db, 'fields', 'evil'), { notes: 'x', ...stamp('beheerderUid') }));
  await assertFails(setDoc(doc(db, 'water', 'v11'), { notes: 'x', ...stamp('beheerderUid') }));
  await assertFails(setDoc(doc(db, 'fields', 'v11'), { notes: 'x'.repeat(2001), ...stamp('beheerderUid') }, { merge: true }));
});

test('PIN_01_rules_BewerkerPlacesEditsAndDeletesPins', async () => {
  const db = as('bewerkerUid');
  const ref = await assertSucceeds(addDoc(collection(db, 'pins'), newPin('bewerkerUid')));
  await assertSucceeds(updateDoc(ref, { type: 'hoogzit', desc: 'Ladder los', ...stamp('bewerkerUid') }));
  await assertSucceeds(updateDoc(doc(db, 'pins', 'p1'), { desc: 'Hoogzit noord', ...stamp('bewerkerUid') }));
  await assertFails(updateDoc(doc(db, 'pins', 'p1'), { x: 1, ...stamp('bewerkerUid') }));
  await assertFails(updateDoc(doc(db, 'pins', 'p1'), { type: 'kanon', ...stamp('bewerkerUid') }));
  await assertSucceeds(deleteDoc(ref));
});

test('PIN_01_rules_PinsMustBeValid', async () => {
  const db = as('bewerkerUid');
  await assertFails(addDoc(collection(db, 'pins'), newPin('bewerkerUid', { type: 'kanon' })));
  await assertFails(addDoc(collection(db, 'pins'), newPin('bewerkerUid', { x: 'links' })));
  await assertFails(addDoc(collection(db, 'pins'), newPin('bewerkerUid', { x: 1e9 })));
  await assertFails(addDoc(collection(db, 'pins'), newPin('bewerkerUid', { desc: 'x'.repeat(1001) })));
  await assertFails(addDoc(collection(db, 'pins'), newPin('bewerkerUid', { extra: true })));
});

test('DRW_01_rules_BewerkerDrawsValidArrowsAndDots', async () => {
  const db = as('bewerkerUid');
  await assertSucceeds(addDoc(collection(db, 'drawings'), newArrow('bewerkerUid')));
  await assertSucceeds(addDoc(collection(db, 'drawings'), newArrow('bewerkerUid', { type: 'dot', points: [{ x: 6000, y: 8600 }] })));
  await assertFails(addDoc(collection(db, 'drawings'), newArrow('bewerkerUid', { points: [{ x: 6000, y: 8600 }] })));
  await assertFails(addDoc(collection(db, 'drawings'), newArrow('bewerkerUid', { type: 'circle' })));
  await assertFails(addDoc(collection(db, 'drawings'), newArrow('bewerkerUid', { color: 'red;background:url(x)' })));
  await assertFails(addDoc(collection(db, 'drawings'), newArrow('bewerkerUid', { points: [{ x: 1, y: 2, z: 3 }, { x: 4, y: 5 }] })));
  await assertFails(updateDoc(doc(db, 'drawings', 'd1'), { color: '#dc2626' }));
  await assertSucceeds(deleteDoc(doc(db, 'drawings', 'd1')));
});

test('AUTH_05_rules_OnlyTheAdministratorManagesMembers', async () => {
  await assertFails(setDoc(doc(as('bewerkerUid'), 'members', 'bewerkerUid'), { name: 'Bewerker', role: 'beheerder' }));
  await assertFails(setDoc(doc(as('lidUid'), 'members', 'nieuwUid'), { name: 'Nieuw', role: 'lid' }));
  const db = as('beheerderUid');
  await assertSucceeds(setDoc(doc(db, 'members', 'nieuwUid'), { name: 'Nieuw', role: 'lid' }));
  await assertSucceeds(updateDoc(doc(db, 'members', 'nieuwUid'), { role: 'bewerker' }));
  await assertFails(setDoc(doc(db, 'members', 'nieuwUid'), { name: 'Nieuw', role: 'baas' }));
  await assertSucceeds(deleteDoc(doc(db, 'members', 'nieuwUid')));
});

test('AUTH_05_rules_TheAdministratorCannotLockThemselvesOut', async () => {
  const db = as('beheerderUid');
  await assertFails(updateDoc(doc(db, 'members', 'beheerderUid'), { role: 'lid' }));
  await assertFails(deleteDoc(doc(db, 'members', 'beheerderUid')));
});

test('DAT_01_rules_OnlyTheAdministratorDeletesFieldsAndPondNotes', async () => {
  await assertFails(deleteDoc(doc(as('bewerkerUid'), 'fields', 'v11')));
  await assertFails(deleteDoc(doc(as('bewerkerUid'), 'water', 'w1')));
  await assertSucceeds(deleteDoc(doc(as('beheerderUid'), 'water', 'w1')));
});

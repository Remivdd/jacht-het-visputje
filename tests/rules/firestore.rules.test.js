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
    await setDoc(doc(db, 'counts', 'c1'), { name: 'Voorjaarstelling', date: '2026-03-14', status: 'open', createdAt: NOW, createdBy: 'bewerkerUid' });
    await setDoc(doc(db, 'counts', 'c0'), { name: 'Najaar', date: '2025-10-04', status: 'closed', createdAt: NOW, createdBy: 'bewerkerUid', closedAt: NOW, closedBy: 'bewerkerUid' });
    await setDoc(doc(db, 'countEntries', 'c0_v11'), { count: 'c0', field: 'v11', hazen: 4, updatedAt: NOW, updatedBy: 'bewerkerUid' });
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
  for (const name of ['fields', 'water', 'pins', 'drawings', 'members', 'counts', 'countEntries']) {
    await assertFails(getDocs(collection(db, name)));
  }
  await assertFails(setDoc(doc(db, 'fields', 'v11'), { notes: 'x' }, { merge: true }));
  await assertFails(deleteDoc(doc(db, 'pins', 'p1')));
});

test('AUTH_01_rules_AnAccountWithoutMembershipCanReadNothing', async () => {
  const db = as('strangerUid');
  for (const name of ['fields', 'water', 'pins', 'drawings', 'counts', 'countEntries']) {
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
  for (const name of ['fields', 'water', 'pins', 'drawings', 'counts', 'countEntries']) {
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

const newCount = (uid, extra = {}) => ({ name: 'Telling 09/12/2026', date: '2026-12-09', status: 'open', createdAt: NOW, createdBy: uid, ...extra });
const entry = (uid, countId, field, counts) => setDoc(
  doc(as(uid), 'countEntries', countId + '_' + field),
  { count: countId, field, ...counts, ...stamp(uid) },
  { merge: true },
);

test('CNT_05_rules_BewerkerStartsACountWithANameAndADate', async () => {
  const db = as('bewerkerUid');
  await assertSucceeds(setDoc(doc(db, 'counts', 'nieuw1'), newCount('bewerkerUid')));
  await assertSucceeds(addDoc(collection(db, 'counts'), newCount('bewerkerUid', { name: 'Patrijs voorjaar' })));
  for (const wrong of [
    { date: '09/12/2026' }, { date: 20261209 }, { name: '' }, { name: 'x'.repeat(81) },
    { status: 'closed' }, { createdBy: 'lidUid' }, { extra: 1 },
  ]) await assertFails(setDoc(doc(db, 'counts', 'nieuw2'), newCount('bewerkerUid', wrong)));
  await assertFails(setDoc(doc(db, 'counts', 'bad_id'), newCount('bewerkerUid')));
  await assertFails(setDoc(doc(as('lidUid'), 'counts', 'nieuw3'), newCount('lidUid')));
  // A count cannot be overwritten by starting it again.
  await assertFails(setDoc(doc(db, 'counts', 'c1'), newCount('bewerkerUid')));
});

test('CNT_06_rules_CountingOnlyWhileTheCountIsOpen', async () => {
  await assertSucceeds(entry('bewerkerUid', 'c1', 'v11', { hazen: increment(1) }));
  await assertSucceeds(entry('beheerderUid', 'c1', 'v11', { hazen: increment(2), patrijzen: increment(1) }));
  await assertSucceeds(entry('bewerkerUid', 'c1', 'v11', { patrijzen: increment(-1) }));
  // Never below zero, also on a field nobody counted yet (CNT-01).
  await assertFails(entry('bewerkerUid', 'c1', 'v11', { patrijzen: increment(-1) }));
  await assertFails(entry('bewerkerUid', 'c1', 'v12', { fazanten: increment(-1) }));
  // A closed count, a count that does not exist, a wrong field, a mismatched id.
  await assertFails(entry('bewerkerUid', 'c0', 'v11', { hazen: increment(1) }));
  await assertFails(entry('bewerkerUid', 'zzz', 'v11', { hazen: increment(1) }));
  await assertFails(entry('bewerkerUid', 'c1', 'w1', { hazen: increment(1) }));
  const db = as('bewerkerUid');
  await assertFails(setDoc(doc(db, 'countEntries', 'c1_v12'), { count: 'c1', field: 'v11', hazen: 1, ...stamp('bewerkerUid') }));
  await assertFails(setDoc(doc(db, 'countEntries', 'c1_v12'), { count: 'c1', field: 'v12', hazen: 1, notes: 'x', ...stamp('bewerkerUid') }));
  await assertFails(setDoc(doc(db, 'countEntries', 'c1_v12'), { count: 'c1', field: 'v12', hazen: 1 }));
  // Only editors count.
  await assertFails(entry('lidUid', 'c1', 'v11', { hazen: increment(1) }));
  const after = (await getDoc(doc(db, 'countEntries', 'c1_v11'))).data();
  if (after.hazen !== 3 || after.patrijzen !== 0) throw new Error('unexpected entry ' + JSON.stringify(after));
});

test('CNT_08_rules_EditorsCloseACountOnlyTheAdministratorOpensItAgain', async () => {
  const close = (uid, extra = {}) => updateDoc(doc(as(uid), 'counts', 'c1'), {
    status: 'closed', closedAt: NOW, closedBy: uid, ...stamp(uid), ...extra,
  });
  await assertFails(close('lidUid'));
  await assertFails(close('bewerkerUid', { closedBy: 'lidUid' }));
  await assertFails(close('bewerkerUid', { name: 'Andere naam' }));
  await assertFails(close('bewerkerUid', { date: '2026-03-15' }));
  await assertSucceeds(close('bewerkerUid'));
  // Closed stays closed for a bewerker, also when "closing" it again.
  await assertFails(close('bewerkerUid'));
  const reopen = (uid) => updateDoc(doc(as(uid), 'counts', 'c1'), { status: 'open', ...stamp(uid) });
  await assertFails(reopen('bewerkerUid'));
  await assertSucceeds(reopen('beheerderUid'));
  await assertSucceeds(entry('bewerkerUid', 'c1', 'v11', { hazen: increment(1) }));
  // Nobody deletes counts or what was counted in them through the app.
  await assertFails(deleteDoc(doc(as('beheerderUid'), 'counts', 'c0')));
  await assertFails(deleteDoc(doc(as('beheerderUid'), 'countEntries', 'c0_v11')));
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
  // A day and a letter (TRQ-01): 1A, 12C, 99Z.
  for (const code of ['1A', '12C', '99Z']) await assertSucceeds(set(code));
  await assertSucceeds(set(null));
  await assertSucceeds(setDoc(doc(db, 'fields', 'v12'), { traque: 3, ...stamp('bewerkerUid') }, { merge: true }));
  for (const wrong of [0, 100, -1, 2.5, '3', '1a', 'A1', '0A', '1AB', '100A', ' 1A', '1-A', '', true, [1], { n: 1 }]) await assertFails(set(wrong));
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

test('TRQ_06_rules_BewerkerSplitsAFieldInTwoTraques', async () => {
  const db = as('bewerkerUid');
  const cut = [{ x: 6100, y: 8500 }, { x: 6250.5, y: 8650 }];
  const set = (data) => setDoc(doc(db, 'fields', 'v11'), { ...data, ...stamp('bewerkerUid') }, { merge: true });
  await assertSucceeds(set({ cut, traque: '1A', traque2: '1B' }));
  await assertSucceeds(set({ traque2: 2 }));
  await assertSucceeds(set({ cut: [{ x: 6000, y: 8400 }, { x: 6300, y: 8700 }] }));
  // Taking the split away again.
  await assertSucceeds(set({ cut: null, traque2: null }));
  for (const wrong of [
    [{ x: 1, y: 2 }], [{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }], [{ x: 1 }, { x: 3, y: 4 }],
    [{ x: 1, y: 2, z: 0 }, { x: 3, y: 4 }], [{ x: 'a', y: 2 }, { x: 3, y: 4 }], [{ x: 99999, y: 2 }, { x: 3, y: 4 }],
    'lijn', 5, { a: 1 },
  ]) await assertFails(set({ cut: wrong }));
  for (const wrong of ['1a', 0, 'B', '']) await assertFails(set({ traque2: wrong }));
  // A lid cannot split a field or give a part a traque.
  const lid = as('lidUid');
  await assertFails(setDoc(doc(lid, 'fields', 'v11'), { cut, ...stamp('lidUid') }, { merge: true }));
  await assertFails(setDoc(doc(lid, 'fields', 'v11'), { traque2: '1B', ...stamp('lidUid') }, { merge: true }));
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

// All Firestore access. These functions only read and write; checking edit rights
// and telling the user what happened is up to the caller.
//
// Writes resolve only once the server has confirmed them, which without a connection
// can take hours. Callers therefore never wait for a write before updating the screen:
// the change is already in the local copy and shows up in the next snapshot. They only
// handle a rejection (for example no access), see feedback.js.
import {
  db, auth, doc, setDoc, updateDoc, deleteDoc, addDoc, collection, onSnapshot, increment,
  getDocsFromServer, terminate, clearIndexedDbPersistence,
} from './firebase.js';

const COLLECTIONS = ['fields', 'pins', 'drawings', 'water'];

// Sync state per collection, plus the writes this page is still waiting for.
const listState = Object.fromEntries(COLLECTIONS.map((name) => [name, { fromCache: true, hasPendingWrites: false, error: null }]));
let waitingWrites = 0;
let statusHandler = () => {};

function emitStatus() {
  const lists = Object.values(listState);
  const failed = lists.find((l) => l.error);
  statusHandler({
    fromCache: lists.some((l) => l.fromCache),
    pendingWrites: waitingWrites > 0 || lists.some((l) => l.hasPendingWrites),
    error: failed ? failed.error : null,
  });
}

// Every write names who made it and when (DAT-04); the rules check the name.
const now = () => new Date().toISOString();
const uid = () => (auth.currentUser ? auth.currentUser.uid : null);
const stamp = () => ({ updatedAt: now(), updatedBy: uid() });

/** Counts a write as waiting until the server answered, for the connection status. */
function track(promise) {
  waitingWrites += 1;
  emitStatus();
  const done = () => { waitingWrites -= 1; emitStatus(); };
  promise.then(done, done);
  return promise;
}

function listen(name, toData, onData, onError) {
  let delivered = false;
  onSnapshot(collection(db, name), { includeMetadataChanges: true }, (snap) => {
    listState[name] = { fromCache: snap.metadata.fromCache, hasPendingWrites: snap.metadata.hasPendingWrites, error: null };
    emitStatus();
    // A snapshot that only changed its metadata (for example "now confirmed by the
    // server") has no data changes; skip it so the map is not redrawn for nothing.
    if (delivered && snap.docChanges().length === 0) return;
    delivered = true;
    onData(toData(snap));
  }, (err) => {
    listState[name] = { ...listState[name], error: err.code || 'unknown' };
    emitStatus();
    onError(name, err);
  });
}

/**
 * Starts live sync of all collections. Each handler receives plain data:
 * fields and water as { id: data }, pins and drawings as [{ id, ...data }].
 * `onStatus({ fromCache, pendingWrites, error })` follows the state of the sync (SYN-03).
 */
export function subscribe({ onFields, onPins, onDrawings, onWater, onError, onStatus }) {
  if (onStatus) statusHandler = onStatus;
  const asMap = (pick) => (snap) => {
    const map = {};
    snap.forEach((d) => { map[d.id] = pick(d.data()); });
    return map;
  };
  const asList = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  listen('fields', asMap((d) => d), onFields, onError);
  listen('pins', asList, onPins, onError);
  listen('drawings', asList, onDrawings, onError);
  listen('water', asMap((d) => d.notes || ''), onWater, onError);
  emitStatus();
}

/** Adds `delta` to a count on the server, so counts from two phones add up (CNT-04). */
export function changeFieldCount(fieldId, species, delta) {
  return track(setDoc(doc(db, 'fields', fieldId), { [species]: increment(delta), ...stamp() }, { merge: true }));
}

export function saveFieldNotes(fieldId, notes) {
  return track(setDoc(doc(db, 'fields', fieldId), { notes, ...stamp() }, { merge: true }));
}

/** Traque number 1 to 99, or null to take the field out of its traque (TRQ-01). */
export function saveFieldTraque(fieldId, traque) {
  return track(setDoc(doc(db, 'fields', fieldId), { traque, ...stamp() }, { merge: true }));
}

export function saveWaterNotes(waterId, notes) {
  return track(setDoc(doc(db, 'water', waterId), { notes, ...stamp() }, { merge: true }));
}

export function createPin(type, desc, x, y) {
  return track(addDoc(collection(db, 'pins'), { type, desc, x, y, createdAt: now(), createdBy: uid() }));
}

export function updatePin(id, type, desc) {
  return track(updateDoc(doc(db, 'pins', id), { type, desc, ...stamp() }));
}

export function removePin(id) {
  return track(deleteDoc(doc(db, 'pins', id)));
}

/** Points are a list of { x, y }: Firestore does not allow nested arrays. */
export function createDrawing(type, points, color) {
  return track(addDoc(collection(db, 'drawings'), { type, points, color, createdAt: now(), createdBy: uid() }));
}

export function removeDrawing(id) {
  return track(deleteDoc(doc(db, 'drawings', id)));
}

/**
 * Follows members/{uid} (AUTH-05). `onChange` gets the membership, or null when there
 * is none. Without a connection and without a saved copy, the answer is not known yet:
 * then nothing is reported, instead of a wrong "not a member".
 */
export function watchMember(memberUid, onChange, onError) {
  return onSnapshot(doc(db, 'members', memberUid), { includeMetadataChanges: true }, (snap) => {
    if (!snap.exists() && snap.metadata.fromCache) return;
    onChange(snap.exists() ? snap.data() : null);
  }, onError);
}

/**
 * Reads a whole collection as { id: data }, from the server and never from the copy on
 * this device: a backup must be complete (DAT-02). Fails without a connection.
 */
export async function readFromServer(name) {
  const snap = await getDocsFromServer(collection(db, name));
  return Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
}

/** Removes the copy of the data on this device, for example after signing out. */
export async function clearLocalCopy() {
  await terminate(db);
  await clearIndexedDbPersistence(db);
}

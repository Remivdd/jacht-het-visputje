// All Firestore access. These functions only read and write; checking edit rights
// and telling the user what happened is up to the caller.
import {
  db, doc, setDoc, updateDoc, deleteDoc, addDoc, collection, onSnapshot,
} from './firebase.js';

/**
 * Starts live sync of all collections. Each handler receives plain data:
 * fields and water as { id: data }, pins and drawings as [{ id, ...data }].
 */
export function subscribe({ onFields, onPins, onDrawings, onWater, onError }) {
  onSnapshot(collection(db, 'fields'), (snap) => {
    const map = {};
    snap.forEach((d) => { map[d.id] = d.data(); });
    onFields(map);
  }, (err) => onError('fields', err));

  onSnapshot(collection(db, 'pins'), (snap) => {
    onPins(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }, (err) => onError('pins', err));

  onSnapshot(collection(db, 'drawings'), (snap) => {
    onDrawings(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }, (err) => onError('drawings', err));

  onSnapshot(collection(db, 'water'), (snap) => {
    const map = {};
    snap.forEach((d) => { map[d.id] = d.data().notes || ''; });
    onWater(map);
  }, (err) => onError('water', err));
}

export function saveFieldCount(fieldId, species, value) {
  return setDoc(doc(db, 'fields', fieldId), { [species]: value, updatedAt: new Date().toISOString() }, { merge: true });
}

export function saveFieldNotes(fieldId, notes) {
  return setDoc(doc(db, 'fields', fieldId), { notes }, { merge: true });
}

export function saveWaterNotes(waterId, notes) {
  return setDoc(doc(db, 'water', waterId), { notes }, { merge: true });
}

export function createPin(type, desc, x, y) {
  return addDoc(collection(db, 'pins'), { type, desc, x, y, createdAt: new Date().toISOString() });
}

export function updatePin(id, type, desc) {
  return updateDoc(doc(db, 'pins', id), { type, desc });
}

export function removePin(id) {
  return deleteDoc(doc(db, 'pins', id));
}

/** Points are a list of { x, y }: Firestore does not allow nested arrays. */
export function createDrawing(type, points, color) {
  return addDoc(collection(db, 'drawings'), { type, points, color, createdAt: new Date().toISOString() });
}

export function removeDrawing(id) {
  return deleteDoc(doc(db, 'drawings', id));
}

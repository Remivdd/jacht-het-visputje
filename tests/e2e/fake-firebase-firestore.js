// In-memory stand-in for firebase-firestore.js during browser tests.
// It implements only the calls the app uses, and records every write in
// globalThis.__fakeDb.writes so a test can check what the app tried to save.
//
// Seed data: set globalThis.__FAKE_SEED = { fields: { id: {...} }, pins: { id: {...} }, ... }
// before the app loads. Set globalThis.__FAKE_DENIED = true to simulate rules that refuse everything.
// The "server" data is kept in sessionStorage, so it survives a reload (signing out reloads).

const STORE_KEY = '__fakeDbState';
const db = (globalThis.__fakeDb ??= createDb());

function createDb() {
  const saved = sessionStorage.getItem(STORE_KEY);
  const source = saved ? JSON.parse(saved) : (globalThis.__FAKE_SEED || {});
  const collections = {};
  for (const [name, docs] of Object.entries(source)) {
    collections[name] = new Map(Object.entries(structuredClone(docs)));
  }
  return { collections, listeners: [], writes: [], nextId: saved ? Date.now() : 1 };
}

function persist() {
  sessionStorage.setItem(STORE_KEY, JSON.stringify(db.dump()));
}

// Helpers for the test script (not part of the Firestore API).
db.dump = () => Object.fromEntries(Object.entries(db.collections).map(([n, m]) => [n, Object.fromEntries(m)]));
db.remoteSet = (name, id, data) => {
  coll(name).set(id, { ...(coll(name).get(id) || {}), ...structuredClone(data) });
  notify(name);
};

function coll(name) {
  if (!db.collections[name]) db.collections[name] = new Map();
  return db.collections[name];
}

function deniedError() {
  const err = new Error('Missing or insufficient permissions.');
  err.code = 'permission-denied';
  return err;
}

function snapshotOf(name) {
  const docs = [...coll(name).entries()].map(([id, data]) => ({ id, data: () => structuredClone(data) }));
  return {
    docs,
    forEach: (fn) => docs.forEach(fn),
    size: docs.length,
    // Every fake snapshot is a real change, confirmed by the "server".
    docChanges: () => docs.map((d) => ({ type: 'modified', doc: d })),
    metadata: { fromCache: false, hasPendingWrites: false },
  };
}

function docSnapshotOf(name, id) {
  const data = coll(name).get(id);
  return {
    id,
    exists: () => data !== undefined,
    data: () => (data === undefined ? undefined : structuredClone(data)),
    metadata: { fromCache: false, hasPendingWrites: false },
  };
}

function notify(name) {
  persist();
  for (const l of db.listeners) {
    if (l.name !== name) continue;
    queueMicrotask(() => l.next(l.id === undefined ? snapshotOf(name) : docSnapshotOf(name, l.id)));
  }
}

function applyFieldValues(target, data) {
  for (const [key, value] of Object.entries(data)) {
    if (value && typeof value === 'object' && '__increment' in value) {
      target[key] = (typeof target[key] === 'number' ? target[key] : 0) + value.__increment;
    } else {
      target[key] = value;
    }
  }
  return target;
}

async function write(op, name, id, data) {
  db.writes.push({ op, collection: name, id, data: data === undefined ? undefined : structuredClone(data) });
  if (globalThis.__FAKE_DENIED) throw deniedError();
}

export function getFirestore(app) {
  return { app };
}

export function initializeFirestore(app, settings) {
  return { app, settings };
}

export function persistentLocalCache(settings) {
  return { kind: 'persistent', ...settings };
}

export function persistentMultipleTabManager() {
  return { kind: 'multipleTabs' };
}

// Signing out removes the local copy; the fake has no copy, only the "server" data.
export async function terminate() {}
export async function clearIndexedDbPersistence() {}

export function connectFirestoreEmulator() {
  throw new Error('The fake database cannot connect to an emulator');
}

export function collection(_db, name) {
  return { kind: 'collection', name };
}

// doc(db, name, id), or doc(collection(db, name)) for a new document with a fresh id.
export function doc(first, name, id) {
  if (first && first.kind === 'collection') return { kind: 'doc', name: first.name, id: 'fake' + db.nextId++ };
  return { kind: 'doc', name, id };
}

export function increment(n) {
  return { __increment: n };
}

export function onSnapshot(ref, ...args) {
  // onSnapshot(ref, next, error) or onSnapshot(ref, options, next, error)
  if (typeof args[0] !== 'function') args.shift();
  const [next, error] = args;
  if (globalThis.__FAKE_DENIED) {
    queueMicrotask(() => error && error(deniedError()));
    return () => {};
  }
  const listener = { name: ref.name, id: ref.kind === 'doc' ? ref.id : undefined, next };
  db.listeners.push(listener);
  queueMicrotask(() => next(listener.id === undefined ? snapshotOf(ref.name) : docSnapshotOf(ref.name, ref.id)));
  return () => {
    db.listeners = db.listeners.filter((l) => l !== listener);
  };
}

// Reading from the "server" fails like the real one without a connection.
export async function getDocsFromServer(ref) {
  if (globalThis.__FAKE_DENIED) throw deniedError();
  if (!navigator.onLine) {
    const err = new Error('Failed to get documents from server.');
    err.code = 'unavailable';
    throw err;
  }
  return snapshotOf(ref.name);
}

export async function setDoc(ref, data, options) {
  await write('set', ref.name, ref.id, data);
  const current = coll(ref.name).get(ref.id);
  const base = options && options.merge && current ? current : {};
  coll(ref.name).set(ref.id, applyFieldValues({ ...base }, data));
  notify(ref.name);
}

export async function updateDoc(ref, data) {
  await write('update', ref.name, ref.id, data);
  const current = coll(ref.name).get(ref.id);
  if (!current) throw new Error('No document to update: ' + ref.name + '/' + ref.id);
  coll(ref.name).set(ref.id, applyFieldValues({ ...current }, data));
  notify(ref.name);
}

export async function deleteDoc(ref) {
  await write('delete', ref.name, ref.id);
  coll(ref.name).delete(ref.id);
  notify(ref.name);
}

// A batch applies its writes one after the other when committed; the fake has no rules
// that could refuse one halfway.
export function writeBatch() {
  const ops = [];
  return {
    set(ref, data, options) { ops.push(() => setDoc(ref, data, options)); return this; },
    update(ref, data) { ops.push(() => updateDoc(ref, data)); return this; },
    async commit() { for (const op of ops) await op(); },
  };
}

export async function addDoc(collRef, data) {
  const id = 'fake' + db.nextId++;
  await write('add', collRef.name, id, data);
  coll(collRef.name).set(id, applyFieldValues({}, data));
  notify(collRef.name);
  return { id };
}

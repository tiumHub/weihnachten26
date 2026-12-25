// Datenschicht: Firebase (Anonymous Auth + Firestore live, offline-gepuffert).
import {
  initializeApp, initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence,
  signInAnonymously, onAuthStateChanged, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, getDoc,
  deleteField, serverTimestamp, arrayUnion, arrayRemove,
} from '../lib/firebase.js';
import { firebaseConfig } from './firebase-config.js';

const app = initializeApp(firebaseConfig);
// Nicht getAuth(): das lädt auf dem Handy zuerst Googles Login-Fenster (apis.google.com, iframe), das wir nie brauchen.
// Gleiche Speicherorte in gleicher Reihenfolge wie bei getAuth, damit jedes Gerät seine bisherige Kennung (uid) behält.
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] });
let db;
try {
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
} catch {
  db = initializeFirestore(app, {});
}

export let uid = null;
let onError = e => console.error(e);
export const setOnError = f => { onError = f; };
const w = p => { p.catch(e => onError(e)); };

/** Meldet anonym an und ruft onData bei jeder Änderung mit {ideas, votes, closed, uid, pending} auf. */
export function start(onData) {
  const s = { ideas: [], votes: {}, closed: {}, polls: [], answers: [], v2: false, v3: false, uid: null, pending: false, loaded: 0 };
  const emit = () => onData({ ...s, ready: s.loaded >= 3 });
  onAuthStateChanged(auth, user => {
    if (!user) { signInAnonymously(auth).catch(e => onData({ error: e })); return; }
    if (s.uid) return;
    uid = s.uid = user.uid;
    const once = new Set();
    // Leerer Zwischenspeicher ist keine Antwort: erst der Server darf sagen, dass es nichts gibt
    const real = snap => !(snap.empty && snap.metadata.fromCache);
    const loaded = k => { if (!once.has(k)) { once.add(k); s.loaded++; } };
    onSnapshot(collection(db, 'ideas'), snap => {
      s.ideas = snap.docs.map(d => {
        const x = d.data({ serverTimestamps: 'estimate' });
        return { id: d.id, ...x, meals: x.meals ?? [], createdAt: x.createdAt?.toMillis?.() ?? Date.now() };
      });
      s.pending = snap.metadata.hasPendingWrites;
      if (real(snap)) loaded('ideas'); emit();
    }, e => onData({ error: e }));
    onSnapshot(collection(db, 'votes'), snap => {
      s.votes = Object.fromEntries(snap.docs.map(d => [d.id, d.data().values ?? {}]));
      if (real(snap)) loaded('votes'); emit();
    }, e => onData({ error: e }));
    // Spontanwahlen und Gruppen brauchen die neuen Regeln (firebase/firestore.rules). Solange die nicht veröffentlicht sind,
    // lehnt der Server diese Abfrage ab: v2 bleibt aus, die Oberfläche blendet beides aus, alles andere läuft normal.
    onSnapshot(collection(db, 'polls'), snap => {
      s.polls = snap.docs.map(d => { const x = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, ...x, options: x.options ?? [], createdAt: x.createdAt?.toMillis?.() ?? Date.now(), ...(x.final ? { finalAt: x.finalAt?.toMillis?.() ?? Date.now() } : {}) }; });
      if (!snap.empty || !snap.metadata.fromCache) s.v2 = true;
      emit();
    }, () => { s.polls = []; s.v2 = false; emit(); });
    // Ebenso die nachträglich ergänzten Optionen (v3): ohne neue Regeln fehlt nur der Knopf „Option“.
    onSnapshot(collection(db, 'answers'), snap => {
      s.answers = snap.docs.map(d => { const x = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, ...x, createdAt: x.createdAt?.toMillis?.() ?? Date.now() }; });
      if (!snap.empty || !snap.metadata.fromCache) s.v3 = true;
      emit();
    }, () => { s.answers = []; s.v3 = false; emit(); });
    onSnapshot(doc(db, 'state', 'meals'), d => {
      s.closed = d.exists() ? (d.data().closed ?? {}) : {};
      loaded('state'); emit();
    }, e => onData({ error: e }));
  });
}

// Schreiben wartet nie auf den Server (Offline-Puffer); Fehler gehen an onError.
export function addIdea({ name, type, meals = [], by, cat }) {
  const ref = doc(collection(db, 'ideas'));
  w(setDoc(ref, { name: name.trim(), type, meals, by, uid, createdAt: serverTimestamp(), ...(cat ? { cat } : {}) }));
  return ref.id;
}
export const setCat = (id, cat) => w(updateDoc(doc(db, 'ideas', id), { cat }));

export function addPoll({ q, options, by }) {
  const ref = doc(collection(db, 'polls'));
  w(setDoc(ref, { q, options, by, uid, createdAt: serverTimestamp() }));
  return ref.id;
}
/** Option zu einer laufenden Umfrage ergänzen (darf jeder). */
export function addAnswer({ poll, name, by }) {
  const ref = doc(collection(db, 'answers'));
  w(setDoc(ref, { poll, name, by, uid, createdAt: serverTimestamp() }));
  return ref.id;
}
export const deleteAnswer = id => w(deleteDoc(doc(db, 'answers', id)));
/** Stichwahl zwischen zwei Optionen (Nummer oder id); null nimmt sie zurück. */
export const setFinal = (id, pair) => w(updateDoc(doc(db, 'polls', id), { final: pair ?? deleteField(), finalAt: pair ? serverTimestamp() : deleteField() }));
export const deletePoll = id => w(deleteDoc(doc(db, 'polls', id)));
export const putOnMeal = (id, mealId) => w(updateDoc(doc(db, 'ideas', id), { meals: arrayUnion(mealId) }));
export const takeOffMeal = (id, mealId) => w(updateDoc(doc(db, 'ideas', id), { meals: arrayRemove(mealId) }));
export const deleteIdea = id => w(deleteDoc(doc(db, 'ideas', id)));

export const vote = (person, id, value) => w(setDoc(doc(db, 'votes', person), { values: { [id]: value } }, { merge: true }));
export const unvote = (person, id) => w(updateDoc(doc(db, 'votes', person), { [`values.${id}`]: deleteField() }));

export const setClosed = (mealId, closed) => w(closed
  ? setDoc(doc(db, 'state', 'meals'), { closed: { [mealId]: true } }, { merge: true })
  : updateDoc(doc(db, 'state', 'meals'), { [`closed.${mealId}`]: deleteField() }));

/** Admin: Gerät mit Code freischalten (die Regeln prüfen den Code). */
export async function claimAdmin(code) {
  await waitUid();
  const ref = doc(db, 'admins', uid);
  try { if ((await getDoc(ref)).exists()) return true; } catch {}
  try { await setDoc(ref, { code }); return true; } catch { return false; }
}
export async function checkAdmin() {
  await waitUid();
  try { return (await getDoc(doc(db, 'admins', uid))).exists(); } catch { return false; }
}
function waitUid() {
  return new Promise(r => { const t = () => uid ? r() : setTimeout(t, 50); t(); });
}

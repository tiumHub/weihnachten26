// Test-Datenbank im Speicher (nur ?mock). Gleiche Schnittstelle wie db.js.
// ?mock=empty: keine Ideen · ?mock=done: "me" hat alles bewertet
// Stresstests: ?mock=stress (200 Ideen, Extremnamen) · ?mock=veto (Kontingent-Grenzen) · ?mock=one · ?mock=closed
import { entries, keyOf } from './logic.js';
export let uid = 'mock-uid';
let onError = () => {};
export const setOnError = f => { onError = f; };

const mode = new URLSearchParams(location.search).get('mock');
const T0 = Date.now() - 86400000;
const seed = [
  ['Raclette', 'food', ['m5'], 'julien'],
  ['Fondue moitié-moitié', 'food', ['m1', 'm5'], 'yannick'],
  ['Rinderfilet mit Kartoffelgratin', 'food', ['m2'], 'maman'],
  ['Rehrücken mit Spätzle', 'food', ['m4'], 'julien'],
  ['Crêpes', 'food', ['m3'], 'helene'],
  ['Spaziergang im Schnee', 'act', [], 'papa', , 'side'],
  ['Schlittschuhlaufen', 'act', [], 'helene', , 'out'],
  ['Spieleabend', 'act', [], 'yannick', , 'home'],
  ['Lasagne', 'food', [], 'etienne', 'mock-uid'],
  ['Bûche de Noël', 'food', [], 'maman'],
];
// Stimmen gelten Wahl-Einträgen: Aktivität = id, Gericht = "id@mahlzeit"
const ents = () => entries(st.ideas);
const st = { ideas: [], votes: {}, closed: {}, polls: [], answers: [], v2: !new URLSearchParams(location.search).has('v1'), v3: !/[?&]v[12]\b/.test(location.search) };
const SCEN = ['empty', 'stress', 'veto', 'one', 'closed'];
if (!SCEN.includes(mode)) {
  seed.forEach(([name, type, meals, by, u, cat], i) => st.ideas.push({ id: 'i' + i, name, type, meals, by, uid: u || 'other', createdAt: T0 + i * 1000, ...(cat ? { cat } : {}) }));
  const vals = [2, 1, 0, -1, 1, 2, 1, 0];
  for (const p of ['maman', 'papa', 'julien', 'yannick', 'helene']) {
    st.votes[p] = {};
    ents().forEach((x, i) => { if ((i + p.length) % 4) st.votes[p][x.id] = vals[(i + p.length) % 8]; });
  }
  st.votes.julien['i0@m5'] = 'J';
  st.votes.etienne = { i5: 2 };
  if (mode === 'done') { const me = localStorage.getItem('wn.me') || 'etienne'; st.votes[me] = {}; ents().forEach((x, i) => { st.votes[me][x.id] = [2, 1, 0][i % 3]; }); }
}

// ---------- Stress-Szenarien ----------
const P5 = ['maman', 'papa', 'julien', 'yannick', 'helene'], ALL = [...P5, 'etienne'], MS = ['m1', 'm2', 'm3', 'm4', 'm5'];
let k = 0;
const add = (name, type, meals = [], by = 'maman', o = {}) => { const id = 's' + k; st.ideas.push({ id, name, type, meals, by, uid: 'other', createdAt: T0 + k++ * 1000, ...o }); return id; };
if (mode === 'stress') {
  const odd = ['Rindsrouladen mit Rotkohl und Klößen nach Omas Originalrezept', 'Donaudampfschifffahrtsgesellschaftskapitänsmütze', 'Fondue 🧀🔥', '<img src=x onerror=alert(1)>', 'Fondue moitié-moitié', 'Fondue moitié-moitié', 'Bûche de Noël aux marrons glacés', 'Ä', 'x'.repeat(60)];
  const orig = [];
  for (let i = 0; i < 60; i++) orig.push(add(odd[i] ?? `Gericht ${i + 1}`, 'food', [], P5[i % 5]));
  for (let i = 0; i < 80; i++) { const m = MS[i % 5], d = st.ideas.find(x => x.id === orig[(i * 7) % 60]); if (!d.meals.includes(m)) d.meals.push(m); }
  const actOdd = ['Schlittschuhlaufen auf dem zugefrorenen See hinter der Kirche', 'Weihnachtsmarktbesuchmitglühweinundbratwurst', '🎄🎁✨'];
  for (let i = 0; i < 60; i++) add(actOdd[i] ?? `Aktivität ${i + 1}`, 'act', [], P5[i % 5]);
  for (const p of P5) { st.votes[p] = {}; ents().forEach((x, i) => { if ((i + p.length) % 3) st.votes[p][x.id] = [2, 1, 0, -1][(i * p.length) % 4]; }); }
  st.votes.etienne = {};
}
if (mode === 'veto') {
  // 9 zur Wahl (Quote 2). Yannick hat 3 Vetos (eins auf Lasagne, die beim 24.12 Mittag von der Wahl genommen wurde,
  // eins auf einer abgeschlossenen Mahlzeit) -> Kontingent 3 für alle.
  const off = keyOf(add('Lasagne', 'food'), 'm1');
  const shut = keyOf(add('Gans', 'food', ['m2'], 'maman'), 'm2');
  const live = ['Raclette', 'Fondue', 'Crêpes'].map((n, i) => keyOf(add(n, 'food', [MS[(i + 2) % 5]], P5[i]), MS[(i + 2) % 5]));
  const acts = ['Spaziergang', 'Kino', 'Spieleabend', 'Kirche', 'Schlitten'].map((n, i) => add(n, 'act', [], P5[i]));
  st.closed.m2 = true;
  st.votes = Object.fromEntries(ALL.map(p => [p, {}]));
  st.votes.yannick = { [off]: 'J', [shut]: 'J', [live[0]]: 'J' };
  st.votes.maman = { [live[1]]: 'J', [acts[0]]: 'J' };
  st.votes.etienne = { ghost: 'J' };
}
if (mode === 'one') { add('Spaziergang', 'act'); st.votes = Object.fromEntries(ALL.map(p => [p, {}])); }
if (mode === 'closed') {
  MS.forEach((m, i) => { add(['Raclette', 'Fondue', 'Crêpes', 'Gans', 'Pasta'][i], 'food', [m], P5[i]); st.closed[m] = true; });
  add('Spaziergang', 'act'); add('Kino', 'act');
  st.votes = Object.fromEntries(ALL.map((p, j) => [p, Object.fromEntries(ents().map((x, i) => [x.id, [2, 1, 0, -1][(i + j) % 4]]))]));
}

let cb;
const emit = () => cb && cb({ ideas: structuredClone(st.ideas), votes: structuredClone(st.votes), closed: { ...st.closed }, polls: structuredClone(st.polls), answers: structuredClone(st.answers), v2: st.v2, v3: st.v3, uid, ready: true });
const later = () => queueMicrotask(emit);

// ?slow=ms: Daten kommen verspätet (langsames Netz)
export function start(f) { const ms = +new URLSearchParams(location.search).get('slow'); if (ms) setTimeout(() => { cb = f; later(); }, ms); else { cb = f; later(); } }
export function addIdea({ name, type, meals = [], by, cat }) {
  const id = 'n' + Math.random().toString(36).slice(2, 8);
  st.ideas.push({ id, name: name.trim(), type, meals, by, uid, createdAt: Date.now(), ...(cat ? { cat } : {}) });
  later();
  return id;
}
export function setCat(id, cat) { const i = idea(id); if (i) i.cat = cat; later(); }
export function addPoll({ q, options, by }) { const id = 'p' + Math.random().toString(36).slice(2, 8); st.polls.push({ id, q, options, by, uid, createdAt: Date.now() }); later(); return id; }
export function addAnswer({ poll, name, by }) { const id = 'a' + Math.random().toString(36).slice(2, 8); st.answers.push({ id, poll, name, by, uid, createdAt: Date.now() }); later(); return id; }
export function deleteAnswer(id) { st.answers = st.answers.filter(a => a.id !== id); later(); }
export function setFinal(id, pair) { const p = st.polls.find(p => p.id === id); if (p) { if (pair) { p.final = pair; p.finalAt = Date.now(); } else { delete p.final; delete p.finalAt; } } later(); }
export function deletePoll(id) { st.polls = st.polls.filter(p => p.id !== id); later(); }
const idea = id => st.ideas.find(i => i.id === id);
export function putOnMeal(id, m) { const i = idea(id); if (i && !i.meals.includes(m)) i.meals.push(m); later(); }
export function takeOffMeal(id, m) { const i = idea(id); if (i) i.meals = i.meals.filter(x => x !== m); later(); }
export function deleteIdea(id) { st.ideas = st.ideas.filter(i => i.id !== id); later(); }
export function vote(p, id, v) { (st.votes[p] ??= {})[id] = v; later(); }
export function unvote(p, id) { delete st.votes[p]?.[id]; later(); }
export function setClosed(m, c) { if (c) st.closed[m] = true; else delete st.closed[m]; later(); }
export async function claimAdmin(code) { return code === 'test'; }
// Test-Griff für automatische Tests: Änderungen „von anderen Geräten“ simulieren
if (mode !== null) window.__mock = { st, emit: later };
export async function checkAdmin() { return localStorage.getItem('wn.admin') === '1'; }

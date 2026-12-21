// Test-Datenbank im Speicher (nur ?mock). Gleiche Schnittstelle wie db.js.
// ?mock=empty: keine Ideen · ?mock=done: "me" hat alles bewertet
export let uid = 'mock-uid';
let onError = () => {};
export const setOnError = f => { onError = f; };

const mode = new URLSearchParams(location.search).get('mock');
const T0 = Date.now() - 86400000;
const seed = [
  ['Raclette', 'food', ['m5'], 'julien'],
  ['Fondue moitié-moitié', 'food', ['m1'], 'yannick', 0, 'i10', 'm1'],
  ['Rinderfilet mit Kartoffelgratin', 'food', ['m2'], 'maman'],
  ['Rehrücken mit Spätzle', 'food', ['m4'], 'julien'],
  ['Crêpes', 'food', ['m3'], 'helene'],
  ['Spaziergang im Schnee', 'act', [], 'papa'],
  ['Schlittschuhlaufen', 'act', [], 'helene'],
  ['Spieleabend', 'act', [], 'yannick'],
  ['Lasagne', 'food', [], 'etienne', 'mock-uid'],
  ['Bûche de Noël', 'food', [], 'maman'],
  ['Fondue moitié-moitié', 'food', [], 'yannick'],
  ['Fondue moitié-moitié', 'food', ['m5'], 'julien', 0, 'i10', 'm5'],
];
const st = { ideas: [], votes: {}, closed: {} };
if (mode !== 'empty') {
  seed.forEach(([name, type, meals, by, u, from, f], i) => st.ideas.push({ id: 'i' + i, name, type, meals, by, uid: u || 'other', createdAt: T0 + i * 1000, ...(from ? { from, for: f } : {}) }));
  const vals = [2, 1, 0, -1, 1, 2, 1, 0];
  for (const p of ['maman', 'papa', 'julien', 'yannick', 'helene']) {
    st.votes[p] = {};
    st.ideas.forEach((x, i) => { if (i < 8 && (i + p.length) % 4) st.votes[p][x.id] = vals[(i + p.length) % 8]; });
  }
  st.votes.julien.i0 = 'J';
  st.votes.etienne = { i5: 2 };
  if (mode === 'done') { const me = localStorage.getItem('wn.me') || 'etienne'; st.votes[me] = {}; st.ideas.forEach((x, i) => { if (x.type === 'act' || x.meals.length) st.votes[me][x.id] = [2, 1, 0][i % 3]; }); }
}

let cb;
const emit = () => cb && cb({ ideas: structuredClone(st.ideas), votes: structuredClone(st.votes), closed: { ...st.closed }, uid, ready: true });
const later = () => queueMicrotask(emit);

export function start(f) { cb = f; later(); }
export function addIdea({ name, type, meals = [], by, from, for: forMeal }) {
  const id = 'n' + Math.random().toString(36).slice(2, 8);
  st.ideas.push({ id, name: name.trim(), type, meals, by, uid, createdAt: Date.now(), ...(from ? { from, for: forMeal } : {}) });
  later();
  return id;
}
const idea = id => st.ideas.find(i => i.id === id);
export function putOnMeal(id, m) { const i = idea(id); if (i && !i.meals.includes(m)) i.meals.push(m); later(); }
export function takeOffMeal(id, m) { const i = idea(id); if (i) i.meals = i.meals.filter(x => x !== m); later(); }
export function deleteIdea(id) { st.ideas = st.ideas.filter(i => i.id !== id); later(); }
export function vote(p, id, v) { (st.votes[p] ??= {})[id] = v; later(); }
export function unvote(p, id) { delete st.votes[p]?.[id]; later(); }
export function setClosed(m, c) { if (c) st.closed[m] = true; else delete st.closed[m]; later(); }
export async function claimAdmin(code) { return code === 'test'; }
export async function checkAdmin() { return localStorage.getItem('wn.admin') === '1'; }

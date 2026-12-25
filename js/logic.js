// Reine Logik (kein DOM, kein Firebase). Regeln: 4_plan.md Abschnitt 4.

/** Wert -> Punkte. 'J' = Veto. */
export const VALUE = { 2: 2, 1: 1, 0: 0, '-1': -1, J: -6 };

const isVal = (v) => v !== undefined && v !== null && Object.hasOwn(VALUE, v);
const rating = (votes, p, id) => {
  const v = votes?.[p]?.[id];
  return isVal(v) ? v : undefined;
};
const byName = (a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' });

// ---------- Gericht und Wahl-Eintrag ----------
// Ein Gericht existiert genau einmal. meals = bei welchen Mahlzeiten es zur Wahl steht; im Wunschzettel steht es immer.
// Ein Wahl-Eintrag ist ein Paar (Gericht, Mahlzeit) mit eigenen Stimmen unter dem Schlüssel "gerichtId@mahlzeit".
// Eine Aktivität ist ein einziger Wahl-Eintrag, Schlüssel = ihre id. Ebenso jede Option einer Spontanwahl (type 'poll').
// Löschen trifft immer das Gericht (alle Einträge zugleich); "von der Wahl nehmen" nur einen Eintrag.
const SEP = '@';
export const keyOf = (id, meal) => (meal ? id + SEP + meal : id);
const split = (key) => { const k = key.lastIndexOf(SEP); return k < 0 ? [key, null] : [key.slice(0, k), key.slice(k + 1)]; };
const entry = (i, m) => (m ? { ...i, id: keyOf(i.id, m), dish: i.id, meal: m, meals: [m] } : { ...i, dish: i.id, meal: null });

/** Alle Wahl-Einträge, die gerade zur Wahl stehen. */
export const entries = (ideas) =>
  ideas.flatMap((i) => (i.type !== 'food' ? [entry(i)] : i.meals.map((m) => entry(i, m))));

/** Eintrag zu einem Stimmen-Schlüssel, auch wenn er gerade nicht zur Wahl steht; null, wenn es das Gericht nicht (mehr) gibt. */
export function entryOf(key, byId) {
  const [id, m] = split(key);
  const i = byId.get(id);
  if (!i || (i.type !== 'food') === !!m) return null;
  return entry(i, m);
}
const index = (ideas) => new Map(ideas.map((i) => [i.id, i]));

// ---------- Umfrage (spontane Wahl) ----------
// Eine Umfrage ist ein Dokument {q, options[], final?}. Ihre Optionen verhalten sich wie Aktivitäten (eigene Karte, eigene Stimmen).
// Später ergänzte Optionen sind je ein eigenes Dokument (more: [{id, name, by, uid, createdAt}]): gleichzeitiges Ergänzen
// überschreibt nichts, und die Stimmen hängen an der id, nie an einer Position, die sich verschieben könnte.
// Stichwahl: final = die zwei Besten (Nummer oder id). Sie bekommen neue Schlüssel, also neue Karten; die Stimmen
// der ersten Runde bleiben liegen und zählen wieder, wenn die Stichwahl zurückgenommen wird.
/** Optionen der laufenden Runde. since = ab wann sie fragt; added = nachträglich ergänzt. */
export function pollItems(p) {
  const all = [
    ...p.options.map((name, k) => ({ k, name, by: p.by, uid: p.uid, createdAt: p.createdAt + k, since: p.createdAt })),
    ...[...(p.more ?? [])].sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1))
      .map((o) => ({ k: o.id, name: o.name, by: o.by, uid: o.uid, createdAt: o.createdAt, since: o.createdAt, added: true })),
  ];
  return (p.final ? all.filter((o) => p.final.includes(o.k)) : all).map((o) => ({
    ...o, id: `${p.id}_${p.final ? 'f' : ''}${o.k}`, name: String(o.name), type: 'poll', poll: p.id, q: String(p.q), final: !!p.final,
    meals: [], ...(p.final ? { since: p.finalAt ?? p.createdAt } : {}),
  }));
}
/** Jede Option fragt 24 Stunden lang (ab Start, Ergänzen bzw. Stichwahl). Danach liegt sie bei niemandem mehr auf dem Stapel, das Ergebnis bleibt. */
export const pollAsks = (item, now = Date.now()) => now - item.since < 24 * 3600e3;
/** Gibt es diese Option schon? (ohne Akzente, Groß/Klein) */
export const hasOption = (p, name) => pollItems(p).some((i) => norm(i.name) === norm(name));
/** Stichwahl möglich: erste Runde mit mindestens drei Optionen, und es hat schon jemand bewertet. */
export const canFinal = (p, stats) => !p.final && stats.length > 2 && stats.some((s) => s.rated > 0);

/** Kennzahlen eines Eintrags über alle Personen. */
export function ideaStats(idea, votes, persons) {
  let sum = 0, vetos = 0, downs = 0, stars = 0, rated = 0;
  for (const p of persons) {
    const v = rating(votes, p, idea.id);
    if (v === undefined) continue;
    rated++;
    sum += VALUE[v];
    if (v === 'J') vetos++;
    else if (v === -1) downs++;
    else if (v === 2) stars++;
  }
  return { idea, score: sum / persons.length, vetos, downs, stars, rated };
}

/** Ergebnis-Stufe zum Durchschnitt (nur Anzeige, feiner als die vier Bewertungen). Summe der 6 Stimmen:
 *  star ab 9 · glow 7–8 · lit 5–6 (alle „gern“ = 6) · red 2–4 · cold 0–1 (alle „egal“ = 0) · flake unter 0 (mehr dagegen als dafür).
 *  Die Grenzen liegen zwischen zwei möglichen Durchschnitten (Sechstel), darum entscheidet nie eine Rundung. */
/** [Stufe, ab welchem Durchschnitt], beste zuerst. Auch die Übersicht im Reiter Mehr liest hieraus. */
export const LEVELS = [['star', 1.5], ['glow', 1.1], ['lit', .7], ['red', .3], ['cold', -.1], ['flake', -Infinity]];
export const level = (score) => LEVELS.find(([, from]) => score >= from)[0];

/** Sortierfunktion auf Stats-Objekten: Punktzahl, weniger Vetos, weniger 👎, mehr 🤩, Name. */
export const compareRank = (a, b) =>
  b.score - a.score || a.vetos - b.vetos || a.downs - b.downs || b.stars - a.stars ||
  byName(a.idea.name, b.idea.name);

/** Ideen mit Stats, beste zuerst. */
export const rank = (ideas, votes, persons) =>
  ideas.map((i) => ideaStats(i, votes, persons)).sort(compareRank);

/** Steht zur Wahl: Aktivität immer, Gericht nur bei mind. einer Mahlzeit. */
export const onBallot = (idea) => idea.type === 'act' || idea.meals.length > 0;

/** Eingefroren: Gericht mit Tellern, alle geschlossen. */
export const frozen = (idea, closed) =>
  idea.type === 'food' && idea.meals.length > 0 && idea.meals.every((m) => closed?.[m]);

/** Meine Karten: Wahl-Einträge, nicht abgeschlossen, von mir unbewertet; älteste zuerst. */
export const myCards = (ideas, votes, me, closed) =>
  entries(ideas)
    .filter((i) => !frozen(i, closed) && rating(votes, me, i.id) === undefined)
    .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** Anzahl meiner Vetos auf existierenden Gerichten/Aktivitäten (auch auf Einträgen, die gerade nicht zur Wahl stehen). */
export function myVetos(me, ideas, votes, byId = index(ideas)) {
  return Object.entries(votes?.[me] ?? {}).filter(([k, v]) => v === 'J' && entryOf(k, byId)).length;
}

/** Veto-Quote nach Zahl der Wahl-Einträge: 1 am Anfang, jedes weitere kostet 5 Ideen mehr als das vorige
 *  (15, dann 20, 25, 30 …): 2 ab 15 · 3 ab 35 · 4 ab 60 · 5 ab 90 · 6 ab 125. Ruhiger Anfang, später immer langsamer. */
export function vetoQuote(x) {
  let n = 1;
  for (let cost = 15; x >= cost; cost += 5) { x -= cost; n++; }
  return n;
}

/** Veto-Budget für alle: max(Quote, höchste Zahl gesetzter Vetos). */
export function budget(ideas, votes) {
  const quote = vetoQuote(entries(ideas).length);
  const byId = index(ideas);
  const most = Object.keys(votes ?? {}).reduce((m, p) => Math.max(m, myVetos(p, ideas, votes, byId)), 0);
  return Math.max(quote, most);
}

/** Freie Vetos einer Person. */
export const freeVetos = (me, ideas, votes) => budget(ideas, votes) - myVetos(me, ideas, votes);

/** Rangliste einer Mahlzeit (ihre Wahl-Einträge). */
export const mealRanking = (mealId, ideas, votes, persons) =>
  rank(entries(ideas).filter((e) => e.meal === mealId), votes, persons);

/** Rangliste der Aktivitäten, mit cat nur diese Gruppe. */
export const activityRanking = (ideas, votes, persons, cat) =>
  rank(entries(ideas).filter((e) => e.type === 'act' && (!cat || e.cat === cat)), votes, persons);

/** Wunschzettel: alle Gerichte, älteste zuerst (ob und wo sie zur Wahl stehen, ist nur eine Eigenschaft). */
export const wishlist = (ideas) =>
  ideas.filter((i) => i.type === 'food').sort((a, b) => a.createdAt - b.createdAt);

/** Wie viele der Personen haben die Idee bewertet. */
export const ratedCount = (ideaId, votes, persons) =>
  persons.filter((p) => rating(votes, p, ideaId) !== undefined).length;

/** Alle zur Wahl stehenden Ideen von allen bewertet? Falsch, wenn keine da sind. */
export function allRatedByAll(ideas, votes, persons) {
  const ballot = entries(ideas);
  return ballot.length > 0 && ballot.every((i) => ratedCount(i.id, votes, persons) === persons.length);
}

/** Gesamtzahl aller Bewertungen auf existierenden Gerichten/Aktivitäten. */
export function totalRatings(ideas, votes) {
  const byId = index(ideas);
  let n = 0;
  for (const p of Object.keys(votes ?? {}))
    for (const [k, v] of Object.entries(votes[p] ?? {})) if (isVal(v) && entryOf(k, byId)) n++;
  return n;
}

/** Löschen: Admin immer; sonst eigene Idee (uid), die niemand bewertet hat. */
// Löschen darf der Admin, sonst nur, wer die Idee eingetragen hat: gleiches Gerät UND gleiche Person
// (auf einem geteilten Handy darf Papa nicht Etiennes Ideen löschen).
// Gilt für das ganze Gericht: bewertet heißt bei irgendeiner Mahlzeit bewertet. Nimmt Gericht oder Wahl-Eintrag.
export function canDelete(idea, votes, uid, isAdmin, me) {
  if (isAdmin) return true;
  if (idea.uid !== uid || (me !== undefined && idea.by !== me)) return false;
  const id = idea.dish ?? idea.id;
  return !Object.values(votes ?? {}).some((vals) =>
    Object.entries(vals ?? {}).some(([k, v]) => isVal(v) && split(k)[0] === id));
}

const norm = (s) => s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().trim();

/** Ähnliche Ideen (Teilstring beidseitig, ohne Akzente/Groß-Klein), max. 5, exakte zuerst. */
export function similar(name, ideas) {
  const q = norm(name ?? '');
  if (q.length < 2) return [];
  const hits = ideas.filter((i) => {
    const n = norm(i.name);
    return n && (n.includes(q) || q.includes(n));
  });
  const exact = hits.filter((i) => norm(i.name) === q);
  return [...exact, ...hits.filter((i) => !exact.includes(i))].slice(0, 5);
}

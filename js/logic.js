// Reine Logik (kein DOM, kein Firebase). Regeln: 4_plan.md Abschnitt 4.

/** Wert -> Punkte. 'J' = Veto. */
export const VALUE = { 2: 2, 1: 1, 0: 0, '-1': -1, J: -6 };

const isVal = (v) => v !== undefined && v !== null && Object.hasOwn(VALUE, v);
const rating = (votes, p, id) => {
  const v = votes?.[p]?.[id];
  return isVal(v) ? v : undefined;
};
const ids = (ideas) => new Set(ideas.map((i) => i.id));
const byName = (a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' });

/** Kennzahlen einer Idee über alle Personen. */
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

/** Sortierfunktion auf Stats-Objekten: Punktzahl, weniger Vetos, weniger 👎, mehr 🤩, Name. */
export const compareRank = (a, b) =>
  b.score - a.score || a.vetos - b.vetos || a.downs - b.downs || b.stars - a.stars ||
  byName(a.idea.name, b.idea.name);

/** Ideen mit Stats, beste zuerst. */
export const rank = (ideas, votes, persons) =>
  ideas.map((i) => ideaStats(i, votes, persons)).sort(compareRank);

/** Steht zur Wahl: Aktivität immer, Gericht nur auf mind. einem Teller. */
export const onBallot = (idea) => idea.type === 'act' || idea.meals.length > 0;

/** Eingefroren: Gericht mit Tellern, alle geschlossen. */
export const frozen = (idea, closed) =>
  idea.type === 'food' && idea.meals.length > 0 && idea.meals.every((m) => closed?.[m]);

/** Meine Karten: zur Wahl, nicht eingefroren, von mir unbewertet; älteste zuerst. */
export const myCards = (ideas, votes, me, closed) =>
  ideas
    .filter((i) => onBallot(i) && !frozen(i, closed) && rating(votes, me, i.id) === undefined)
    .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** Anzahl meiner Vetos auf existierenden Ideen. */
export function myVetos(me, ideas, votes) {
  const own = votes?.[me] ?? {};
  return ideas.filter((i) => own[i.id] === 'J').length;
}

/** Veto-Budget für alle: max(Quote, höchste Zahl gesetzter Vetos). */
export function budget(ideas, votes) {
  const quote = Math.max(1, Math.ceil(ideas.filter(onBallot).length / 8));
  const most = Object.keys(votes ?? {}).reduce((m, p) => Math.max(m, myVetos(p, ideas, votes)), 0);
  return Math.max(quote, most);
}

/** Freie Vetos einer Person. */
export const freeVetos = (me, ideas, votes) => budget(ideas, votes) - myVetos(me, ideas, votes);

/** Rangliste eines Tellers (Gerichte auf diesem Teller). */
export const mealRanking = (mealId, ideas, votes, persons) =>
  rank(ideas.filter((i) => i.type === 'food' && i.meals.includes(mealId)), votes, persons);

/** Rangliste aller Aktivitäten. */
export const activityRanking = (ideas, votes, persons) =>
  rank(ideas.filter((i) => i.type === 'act'), votes, persons);

/** Wunschzettel: Gerichte ohne Teller, älteste zuerst. */
// Wunschzettel = alle Gerichte als Vorlage. Zur Wahl gestellt wird je Mahlzeit eine eigene Kopie (from = Vorlage, for = Mahlzeit),
// die eigene Stimmen hat. Die Vorlage bleibt auf dem Wunschzettel und lässt sich bei weiteren Mahlzeiten zur Wahl stellen.
export const wishlist = (ideas) =>
  ideas.filter((i) => i.type === 'food' && i.meals.length === 0 && !i.from).sort((a, b) => a.createdAt - b.createdAt);

/** Die Kopie einer Wunschzettel-Vorlage für eine Mahlzeit (auch wenn sie gerade von der Wahl genommen ist). */
export const copyFor = (ideas, wishId, mealId) => ideas.find((i) => i.from === wishId && i.for === mealId);

/** Wie viele der Personen haben die Idee bewertet. */
export const ratedCount = (ideaId, votes, persons) =>
  persons.filter((p) => rating(votes, p, ideaId) !== undefined).length;

/** Alle zur Wahl stehenden Ideen von allen bewertet? Falsch, wenn keine da sind. */
export function allRatedByAll(ideas, votes, persons) {
  const ballot = ideas.filter(onBallot);
  return ballot.length > 0 && ballot.every((i) => ratedCount(i.id, votes, persons) === persons.length);
}

/** Gesamtzahl aller Bewertungen auf existierenden Ideen (für den Baum). */
export function totalRatings(ideas, votes) {
  const known = ids(ideas);
  let n = 0;
  for (const p of Object.keys(votes ?? {}))
    for (const [id, v] of Object.entries(votes[p] ?? {})) if (known.has(id) && isVal(v)) n++;
  return n;
}

/** Löschen: Admin immer; sonst eigene Idee (uid), die niemand bewertet hat. */
// Löschen darf der Admin, sonst nur, wer die Idee eingetragen hat: gleiches Gerät UND gleiche Person
// (auf einem geteilten Handy darf Papa nicht Etiennes Ideen löschen).
export function canDelete(idea, votes, uid, isAdmin, me) {
  if (isAdmin) return true;
  if (idea.uid !== uid || (me !== undefined && idea.by !== me)) return false;
  return !Object.keys(votes ?? {}).some((p) => rating(votes, p, idea.id) !== undefined);
}

const norm = (s) => s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().trim();

/** Ähnliche Ideen (Teilstring beidseitig, ohne Akzente/Groß-Klein), max. 5, exakte zuerst. */
export function similar(name, ideas) {
  const q = norm(name ?? '');
  if (q.length < 2) return [];
  const hits = ideas.filter((i) => {
    if (i.from) return false; // Kopien je Mahlzeit nicht doppelt nennen
    const n = norm(i.name);
    return n && (n.includes(q) || q.includes(n));
  });
  const exact = hits.filter((i) => norm(i.name) === q);
  return [...exact, ...hits.filter((i) => !exact.includes(i))].slice(0, 5);
}

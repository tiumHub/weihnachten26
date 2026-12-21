import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

const P = ['mama', 'papa', 'julien', 'yannick', 'helene', 'etienne'];
let n = 0;
const food = (id, meals = ['m1'], o = {}) => ({ id, name: id, type: 'food', meals, by: 'mama', uid: 'u1', createdAt: ++n, ...o });
const act = (id, o = {}) => ({ id, name: id, type: 'act', meals: [], by: 'mama', uid: 'u1', createdAt: ++n, ...o });
const many = (k) => Array.from({ length: k }, (_, i) => act('a' + i));

test('Budget wächst mit mehr Ideen', () => {
  assert.equal(L.budget([], {}), 1);
  assert.equal(L.budget(many(8), {}), 1);
  assert.equal(L.budget(many(9), {}), 2);
  assert.equal(L.budget(many(17), {}), 3);
});

test('Wunschzettel-Gerichte zählen nicht zum Budget', () => {
  const ideas = [...many(8), food('w', [])];
  assert.equal(L.budget(ideas, {}), 1);
});

test('Budget schrumpft nicht unter gesetzte Vetos', () => {
  const ideas = many(3);
  const votes = { yannick: { a0: 'J', a1: 'J', a2: 'J' } };
  assert.equal(L.budget(ideas, votes), 3);
  assert.equal(L.freeVetos('yannick', ideas, votes), 0);
  assert.equal(L.freeVetos('mama', ideas, votes), 3);
});

test('Veto auf gelöschter Idee wird wieder frei', () => {
  const ideas = many(3);
  const votes = { yannick: { a0: 'J', a1: 'J' } };
  assert.equal(L.myVetos('yannick', ideas, votes), 2);
  const rest = ideas.filter((i) => i.id !== 'a0');
  assert.equal(L.myVetos('yannick', rest, votes), 1);
  assert.equal(L.budget(rest, votes), 1);
  assert.equal(L.freeVetos('yannick', rest, votes), 0 + 0);
  assert.equal(L.totalRatings(rest, votes), 1);
});

test('Veto auf Wunschzettel und eingefrorener Idee zählt', () => {
  const ideas = [food('w', []), food('f', ['m1'])];
  const votes = { papa: { w: 'J', f: 'J' } };
  assert.equal(L.myVetos('papa', ideas, votes), 2);
});

test('Abnahme 5: 9 Ideen, Yannick 2 Vetos, 2 andere löschen', () => {
  let ideas = many(9);
  const votes = { yannick: { a0: 'J', a1: 'J' } };
  for (const p of P) assert.equal(L.budget(ideas, votes), 2);
  ideas = ideas.filter((i) => i.id !== 'a7' && i.id !== 'a8');
  for (const p of P) assert.equal(L.budget(ideas, votes), 2);
  assert.equal(L.freeVetos('yannick', ideas, votes), 0);
  for (const p of P.filter((x) => x !== 'yannick')) assert.equal(L.freeVetos(p, ideas, votes), 2);
});

test('Unbewertet zählt 0, J = -6/6', () => {
  const i = act('x');
  assert.equal(L.ideaStats(i, {}, P).score, 0);
  assert.equal(L.ideaStats(i, {}, P).rated, 0);
  const s = L.ideaStats(i, { mama: { x: 'J' } }, P);
  assert.equal(s.score, -1);
  assert.equal(s.vetos, 1);
  const z = L.ideaStats(i, { mama: { x: 0 } }, P);
  assert.equal(z.rated, 1);
  assert.equal(z.score, 0);
});

test('Punktzahl: Summe / 6', () => {
  const i = act('x');
  const votes = { mama: { x: 2 }, papa: { x: 1 }, julien: { x: -1 } };
  const s = L.ideaStats(i, votes, P);
  assert.equal(s.score, 2 / 6);
  assert.deepEqual([s.stars, s.downs, s.vetos, s.rated], [1, 1, 0, 3]);
});

test('Stimmen auf unbekannte Ideen sind für ideaStats irrelevant, totalRatings ignoriert sie', () => {
  const ideas = [act('x')];
  const votes = { mama: { x: 1, gone: 2 }, papa: { gone: 'J' } };
  assert.equal(L.totalRatings(ideas, votes), 1);
});

test('Eingefroren verschwindet aus Karten und kommt zurück', () => {
  const f = food('f', ['m1', 'm2']);
  const ideas = [f];
  assert.equal(L.frozen(f, { m1: true }), false);
  assert.equal(L.frozen(f, { m1: true, m2: true }), true);
  assert.equal(L.myCards(ideas, {}, 'mama', { m1: true, m2: true }).length, 0);
  assert.equal(L.myCards(ideas, {}, 'mama', { m1: true }).length, 1);
  assert.equal(L.myCards(ideas, {}, 'mama', { m1: true, m2: false }).length, 1);
  assert.equal(L.myCards(ideas, {}, 'mama', {}).length, 1);
});

test('Aktivität ist nie eingefroren', () => {
  const a = act('a');
  assert.equal(L.frozen(a, { m1: true, m2: true, m3: true, m4: true, m5: true }), false);
  assert.equal(L.myCards([a], {}, 'mama', { m1: true }).length, 1);
});

test('Gericht auf dem Wunschzettel ist keine Karte', () => {
  const w = food('w', []);
  assert.equal(L.onBallot(w), false);
  assert.equal(L.frozen(w, {}), false);
  assert.equal(L.myCards([w], {}, 'mama', {}).length, 0);
  assert.deepEqual(L.wishlist([w, act('a')]).map((i) => i.id), ['w']);
});

test('Wunschzettel: älteste zuerst', () => {
  const a = food('a', [], { createdAt: 30 });
  const b = food('b', [], { createdAt: 10 });
  const c = food('c', ['m1'], { createdAt: 5 });
  assert.deepEqual(L.wishlist([a, b, c]).map((i) => i.id), ['b', 'a']);
});

test('Karten: nur unbewertete, älteste zuerst, Tie über id, gemischt', () => {
  const ideas = [
    food('f2', ['m1'], { createdAt: 20 }),
    act('a1', { createdAt: 10 }),
    act('b1', { createdAt: 20 }),
    food('f0', ['m2'], { createdAt: 5 }),
  ];
  const votes = { mama: { f0: 1 } };
  assert.deepEqual(L.myCards(ideas, votes, 'mama', {}).map((i) => i.id), ['a1', 'b1', 'f2']);
  assert.deepEqual(L.myCards(ideas, votes, 'papa', {}).map((i) => i.id), ['f0', 'a1', 'b1', 'f2']);
});

test('Karte mit Wert 0 gilt als bewertet; zurückgenommene Stimme legt Karte zurück', () => {
  const ideas = [act('a')];
  assert.equal(L.myCards(ideas, { mama: { a: 0 } }, 'mama', {}).length, 0);
  assert.equal(L.myCards(ideas, { mama: {} }, 'mama', {}).length, 1);
});

test('Gleichstand: alle Stufen', () => {
  const mk = (id, name) => act(id, { name });
  // Gleiche Punktzahl 0: A (mit Veto -6 + 3x... ) wird über Summen gebaut.
  // Stufe 1: weniger Vetos. veto(-6)+2+2+2 = 0 vs 0 ohne Veto
  const v1 = mk('v1', 'Aa'), n1 = mk('n1', 'Bb');
  let votes = { mama: { v1: 'J' }, papa: { v1: 2 }, julien: { v1: 2 }, yannick: { v1: 2 } };
  assert.equal(L.ideaStats(v1, votes, P).score, 0);
  assert.deepEqual(L.rank([v1, n1], votes, P).map((s) => s.idea.id), ['n1', 'v1']);
  // Stufe 2: weniger 👎 bei gleicher Punktzahl: (-1,+1) vs (0,0)
  const d1 = mk('d1', 'Aa'), d2 = mk('d2', 'Bb');
  votes = { mama: { d1: -1 }, papa: { d1: 1 } };
  assert.deepEqual(L.rank([d1, d2], votes, P).map((s) => s.idea.id), ['d2', 'd1']);
  // Stufe 3: mehr 🤩: (+2,-1,-1) vs (+1,-1,0) -> 0 vs -? bauen: s1: +2,-1 = 1 ; s2: +1 = 1 ... gleiche downs nötig
  const s1 = mk('s1', 'Bb'), s2 = mk('s2', 'Aa');
  votes = { mama: { s1: 2, s2: 1 }, papa: { s1: 0, s2: 1 }, julien: { s1: 0, s2: 0 } };
  assert.equal(L.ideaStats(s1, votes, P).score, L.ideaStats(s2, votes, P).score);
  assert.deepEqual(L.rank([s2, s1], votes, P).map((s) => s.idea.id), ['s1', 's2']);
  // Stufe 4: Name, akzent- und groß-/kleinunabhängig
  const e1 = mk('e1', 'Zimtstern'), e2 = mk('e2', 'ärger'), e3 = mk('e3', 'Apfel');
  assert.deepEqual(L.rank([e1, e2, e3], {}, P).map((s) => s.idea.id), ['e3', 'e2', 'e1']);
  // Höhere Punktzahl schlägt alles
  const hi = mk('hi', 'Zzz');
  votes = { mama: { hi: 1 } };
  assert.equal(L.rank([n1, hi], votes, P)[0].idea.id, 'hi');
});

test('compareRank direkt', () => {
  const a = { idea: { name: 'a' }, score: 1, vetos: 0, downs: 0, stars: 0 };
  const b = { idea: { name: 'b' }, score: 1, vetos: 0, downs: 0, stars: 0 };
  assert.ok(L.compareRank(a, b) < 0);
  assert.ok(L.compareRank({ ...b, stars: 1 }, a) < 0);
});

test('mealRanking: Gericht zählt auf jedem Teller; activityRanking nur Aktivitäten', () => {
  const f = food('f', ['m1', 'm2']);
  const g = food('g', ['m2']);
  const a = act('a');
  const votes = { mama: { f: 2, g: 1, a: 1 } };
  const ideas = [f, g, a];
  assert.deepEqual(L.mealRanking('m1', ideas, votes, P).map((s) => s.idea.id), ['f']);
  assert.deepEqual(L.mealRanking('m2', ideas, votes, P).map((s) => s.idea.id), ['f', 'g']);
  assert.equal(L.mealRanking('m1', ideas, votes, P)[0].score, 2 / 6);
  assert.deepEqual(L.activityRanking(ideas, votes, P).map((s) => s.idea.id), ['a']);
});

test('ratedCount und allRatedByAll', () => {
  const ideas = [act('a')];
  assert.equal(L.allRatedByAll([], {}, P), false);
  assert.equal(L.allRatedByAll([food('w', [])], {}, P), false);
  const votes = Object.fromEntries(P.map((p) => [p, { a: 0 }]));
  assert.equal(L.ratedCount('a', votes, P), 6);
  assert.equal(L.allRatedByAll(ideas, votes, P), true);
  delete votes.papa.a;
  assert.equal(L.ratedCount('a', votes, P), 5);
  assert.equal(L.allRatedByAll(ideas, votes, P), false);
});

test('totalRatings zählt alle Bewertungen', () => {
  const ideas = [act('a'), act('b')];
  const votes = { mama: { a: 1, b: 'J' }, papa: { a: 0 } };
  assert.equal(L.totalRatings(ideas, votes), 3);
  assert.equal(L.totalRatings(ideas, {}), 0);
});

test('canDelete', () => {
  const i = act('a', { uid: 'u1' });
  assert.equal(L.canDelete(i, {}, 'u1', false), true);
  assert.equal(L.canDelete(i, {}, 'u2', false), false);
  assert.equal(L.canDelete(i, { mama: { a: 1 } }, 'u1', false), false);
  assert.equal(L.canDelete(i, { mama: { a: 0 } }, 'u1', false), false);
  assert.equal(L.canDelete(i, { mama: { a: 1 } }, 'u2', true), true);
  assert.equal(L.canDelete(i, { mama: { x: 1 } }, 'u1', false), true);
});

test('similar: Akzente, Teilstrings, Limit, exakt zuerst', () => {
  const ideas = [food('1', [], { name: 'Crème brûlée' }), food('2', [], { name: 'Raclette' })];
  assert.deepEqual(L.similar('creme', ideas).map((i) => i.id), ['1']);
  assert.deepEqual(L.similar('BRULEE', ideas).map((i) => i.id), ['1']);
  assert.deepEqual(L.similar('Raclette mit Käse', ideas).map((i) => i.id), ['2']);
  assert.deepEqual(L.similar('c', ideas), []);
  assert.deepEqual(L.similar('  ', ideas), []);
  const lots = ['Salat', 'Salat grün', 'Kartoffelsalat', 'Salate', 'Salat mix', 'Salat bunt'].map((nm, k) => act('s' + k, { name: nm }));
  const r = L.similar('salat', lots);
  assert.equal(r.length, 5);
  assert.equal(r[0].name, 'Salat');
});

test('Wunschzettel: Vorlage bleibt, Kopien je Mahlzeit stehen getrennt zur Wahl', () => {
  const w = { id: 'w', type: 'food', meals: [], name: 'Raclette', createdAt: 1 };
  const c1 = { id: 'c1', type: 'food', meals: ['m1'], name: 'Raclette', createdAt: 2, from: 'w', for: 'm1' };
  const c5 = { id: 'c5', type: 'food', meals: [], name: 'Raclette', createdAt: 3, from: 'w', for: 'm5' };
  const ideas = [w, c1, c5];
  assert.deepEqual(L.wishlist(ideas).map((i) => i.id), ['w']);
  assert.equal(L.copyFor(ideas, 'w', 'm5').id, 'c5');
  assert.deepEqual(L.similar('Raclette', ideas).map((i) => i.id), ['w']);
  const votes = { papa: { c1: 2 } };
  assert.deepEqual(L.mealRanking('m1', ideas, votes, P).map((s) => s.idea.id), ['c1']);
  assert.deepEqual(L.mealRanking('m5', ideas, votes, P), []);
});

// ---------- Stresstest: Grenzen und Extremfälle ----------
test('Stress: Quote genau an den Grenzen 8/9/16/17/0', () => {
  for (const [k, q] of [[0, 1], [1, 1], [8, 1], [9, 2], [16, 2], [17, 3], [200, 25]]) assert.equal(L.budget(many(k), {}), q, `${k} Ideen`);
});

test('Stress: freies Kontingent wird nie negativ, auch wenn Ideen wegfallen', () => {
  const ideas = many(17), votes = { mama: { a0: 'J', a1: 'J', a2: 'J' } };
  assert.equal(L.freeVetos('mama', ideas, votes), 0);
  const fewer = ideas.slice(0, 3); // 14 Ideen gelöscht -> Quote 1, Mama hält 3
  assert.equal(L.budget(fewer, votes), 3);
  for (const p of P) assert.ok(L.freeVetos(p, fewer, votes) >= 0, p);
  assert.equal(L.freeVetos('papa', fewer, votes), 3, 'alle anderen bekommen ebenfalls 3');
});

test('Stress: Vetos auf nicht existierenden Ideen zählen nicht', () => {
  assert.equal(L.myVetos('mama', many(2), { mama: { ghost: 'J', a0: 'J' } }), 1);
});

test('Stress: 1 Veto gegen 3x unbedingt ergibt Gleichstand 0, dann entscheidet weniger Vetos', () => {
  const a = act('A'), b = act('B');
  const votes = { mama: { A: 'J', B: 0 }, papa: { A: 2 }, julien: { A: 2 }, yannick: { A: 2 } };
  const r = L.rank([a, b], votes, P);
  assert.equal(r[0].score, 0); assert.equal(r[1].score, 0);
  assert.equal(r[0].idea.id, 'B', 'ohne Veto vorne');
});

test('Stress: alle 6 legen ein Veto auf dieselbe Idee', () => {
  const a = act('A'); const votes = Object.fromEntries(P.map(p => [p, { A: 'J' }]));
  const s = L.rank([a], votes, P)[0];
  assert.equal(s.score, -6); assert.equal(s.vetos, 6);
  assert.equal(L.budget([a], votes), 1);
  for (const p of P) assert.equal(L.freeVetos(p, [a], votes), 0);
});

test('Stress: Veto auf Kopie - abgenommen, abgeschlossen, Vorlage gelöscht', () => {
  const w = food('w', []), c1 = food('c1', [], { from: 'w', for: 'm1' }), c2 = food('c2', ['m2'], { from: 'w', for: 'm2' });
  const votes = { mama: { c1: 'J', c2: 'J' } };
  assert.equal(L.myVetos('mama', [w, c1, c2], votes), 2, 'abgenommene Kopie zählt weiter');
  assert.ok(L.frozen(c2, { m2: true }), 'abgeschlossen = eingefroren');
  assert.equal(L.myVetos('mama', [c1, c2], votes), 2, 'Vorlage gelöscht: Kopien und Vetos bleiben');
  assert.equal(L.copyFor([c1, c2], 'w', 'm1')?.id, 'c1', 'Kopie wird auch ohne Vorlage gefunden');
  assert.deepEqual(L.wishlist([c1, c2]), [], 'ohne Vorlage kein Zettel mehr');
});

test('Stress: abgenommene Kopie zählt nicht zur Quote, ihr Veto aber schon', () => {
  const ideas = [...many(8), food('c', [], { from: 'w', for: 'm1' })];
  assert.equal(L.budget(ideas, {}), 1);
  assert.equal(L.freeVetos('mama', ideas, { mama: { c: 'J' } }), 0);
});

test('Stress: ungültige Werte in der Datenbank werden ignoriert', () => {
  const a = act('A');
  const s = L.rank([a], { mama: { A: 5 }, papa: { A: 'X' }, julien: { A: null }, yannick: { A: '2' } }, P)[0];
  assert.ok(Number.isFinite(s.score), 'Punktzahl bleibt Zahl');
});

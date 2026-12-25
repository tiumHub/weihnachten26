import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { catOf } from '../js/config.js';

const P = ['mama', 'papa', 'julien', 'yannick', 'helene', 'etienne'];
let n = 0;
const food = (id, meals = ['m1'], o = {}) => ({ id, name: id, type: 'food', meals, by: 'mama', uid: 'u1', createdAt: ++n, ...o });
const act = (id, o = {}) => ({ id, name: id, type: 'act', meals: [], by: 'mama', uid: 'u1', createdAt: ++n, ...o });
const many = (k) => Array.from({ length: k }, (_, i) => act('a' + i));

test('Budget wächst mit mehr Ideen', () => {
  assert.equal(L.budget([], {}), 1);
  assert.equal(L.budget(many(14), {}), 1);
  assert.equal(L.budget(many(15), {}), 2);
  assert.equal(L.budget(many(46), {}), 3);
});

test('Wunschzettel-Gerichte zählen nicht zum Budget', () => {
  const ideas = [...many(14), food('w', [])];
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

test('Veto auf von der Wahl genommenem und eingefrorenem Eintrag zählt', () => {
  const ideas = [food('w', []), food('f', ['m1'])];
  const votes = { papa: { 'w@m1': 'J', 'f@m1': 'J' } };
  assert.equal(L.myVetos('papa', ideas, votes), 2);
});

test('Stimmen-Schlüssel: Gericht nur mit Mahlzeit, Aktivität nur ohne', () => {
  const ideas = [food('f', ['m1']), act('a')];
  assert.equal(L.myVetos('papa', ideas, { papa: { f: 'J', 'a@m1': 'J', 'f@m1': 'J', a: 'J' } }), 2);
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
  assert.equal(L.myCards(ideas, {}, 'mama', {}).length, 2, 'je Mahlzeit eine Karte');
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
  assert.deepEqual(L.wishlist([a, b, c]).map((i) => i.id), ['c', 'b', 'a'], 'auch zur Wahl gestellte');
});

test('Karten: nur unbewertete, älteste zuerst, Tie über id, gemischt', () => {
  const ideas = [
    food('f2', ['m1'], { createdAt: 20 }),
    act('a1', { createdAt: 10 }),
    act('b1', { createdAt: 20 }),
    food('f0', ['m2'], { createdAt: 5 }),
  ];
  const votes = { mama: { 'f0@m2': 1 } };
  assert.deepEqual(L.myCards(ideas, votes, 'mama', {}).map((i) => i.id), ['a1', 'b1', 'f2@m1']);
  assert.deepEqual(L.myCards(ideas, votes, 'papa', {}).map((i) => i.id), ['f0@m2', 'a1', 'b1', 'f2@m1']);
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
  const votes = { mama: { 'f@m1': 2, 'f@m2': 2, 'g@m2': 1, a: 1 } };
  const ideas = [f, g, a];
  assert.deepEqual(L.mealRanking('m1', ideas, votes, P).map((s) => s.idea.id), ['f@m1']);
  assert.deepEqual(L.mealRanking('m2', ideas, votes, P).map((s) => s.idea.id), ['f@m2', 'g@m2']);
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
  const f = food('f', ['m1', 'm2'], { uid: 'u1' });
  assert.equal(L.canDelete(f, { mama: { 'f@m2': 0 } }, 'u1', false), false, 'bewertet bei irgendeiner Mahlzeit');
  assert.equal(L.canDelete(L.entries([f])[0], { mama: { 'f@m2': 0 } }, 'u1', false), false, 'auch vom Wahl-Eintrag aus');
  assert.equal(L.canDelete(f, { mama: { 'ff@m1': 0 } }, 'u1', false), true, 'ähnliche id zählt nicht');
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

test('Ein Gericht, mehrere Mahlzeiten: Wunschzettel immer, Stimmen je Mahlzeit getrennt', () => {
  const f = food('f', ['m1', 'm5'], { name: 'Raclette' }), w = food('w', [], { name: 'Lasagne' });
  const ideas = [f, w];
  assert.deepEqual(L.wishlist(ideas).map((i) => i.id), ['f', 'w'], 'zur Wahl gestellte bleiben im Wunschzettel');
  assert.deepEqual(L.entries(ideas).map((e) => e.id), ['f@m1', 'f@m5']);
  const votes = { papa: { 'f@m1': 2 } };
  assert.equal(L.mealRanking('m1', ideas, votes, P)[0].score, 2 / 6);
  assert.equal(L.mealRanking('m5', ideas, votes, P)[0].score, 0);
  assert.equal(L.ratedCount('f@m5', votes, P), 0);
  assert.equal(L.budget(ideas, {}), 1);
  // Gericht löschen = alle Einträge weg, Vetos darauf werden frei
  const v2 = { papa: { 'f@m1': 'J', 'f@m5': 'J' } };
  assert.equal(L.myVetos('papa', ideas, v2), 2);
  assert.equal(L.myVetos('papa', [w], v2), 0);
  assert.deepEqual(L.myCards([w], {}, 'papa', {}), []);
});

test('Ergebnis-Stufen: jede mögliche Punktsumme', () => {
  const at = (sum) => L.level(sum / 6);
  const want = { star: [9, 10, 11, 12], glow: [7, 8], lit: [5, 6], red: [2, 3, 4], cold: [0, 1], flake: [-1, -2, -3, -4, -5, -6, -36] };
  for (const [l, sums] of Object.entries(want)) for (const s of sums) assert.equal(at(s), l, `Summe ${s}`);
  const all = (v) => L.level(L.ideaStats(act('x'), Object.fromEntries(P.map((p) => [p, { x: v }])), P).score);
  assert.deepEqual([2, 1, 0, -1].map(all), ['star', 'lit', 'cold', 'flake'], 'alle gleich bewertet = Symbol dieser Bewertung');
});

test('Ergebnis-Stufen: Liste absteigend, jede Grenze gehört zur besseren Stufe', () => {
  L.LEVELS.forEach(([name, from], k) => {
    if (k) assert.ok(from < L.LEVELS[k - 1][1], name);
    if (from === -Infinity) return;
    assert.equal(L.level(from), name);
    assert.equal(L.level(from - .001), L.LEVELS[k + 1][0]);
  });
});

test('Aktivitäten je Gruppe: eigener Favorit, unbekannte Gruppe fehlt nirgends', () => {
  const ideas = [act('a', { cat: 'out' }), act('b', { cat: 'out' }), act('c', { cat: 'home' })];
  const votes = { papa: { b: 2, c: 1 } };
  assert.deepEqual(L.activityRanking(ideas, votes, P, 'out').map((s) => s.idea.id), ['b', 'a']);
  assert.deepEqual(L.activityRanking(ideas, votes, P, 'home').map((s) => s.idea.id), ['c']);
  assert.equal(L.activityRanking(ideas, votes, P).length, 3);
  assert.equal(catOf({ id: 'neu' }), 'side');
  assert.equal(catOf({ id: 'neu', cat: 'home' }), 'home');
  assert.equal(catOf({ id: 'bs0cWBxIwRWarj9r2YXH' }), 'out');
  assert.equal(catOf({ id: 'bs0cWBxIwRWarj9r2YXH', cat: 'side' }), 'side', 'verschoben schlägt die alte Einteilung');
});

test('Umfrage: fragt 24 Stunden, die Stichwahl beginnt neu', () => {
  const h = 3600e3, p = { id: 'x', q: '?', options: ['A', 'B'], createdAt: 0 }, asks = (q, t) => L.pollItems(q).map((i) => L.pollAsks(i, t));
  assert.deepEqual(asks(p, 23 * h), [true, true]); assert.deepEqual(asks(p, 24 * h), [false, false]);
  const f = { ...p, final: [0, 1], finalAt: 23 * h };
  assert.deepEqual(asks(f, 40 * h), [true, true]); assert.deepEqual(asks(f, 47 * h), [false, false]);
});

test('Umfrage: ergänzte Optionen haben eigene Stimmen, fragen selbst 24 Stunden und können in die Stichwahl', () => {
  const h = 3600e3, o = (id, name, at) => ({ id, name, by: 'mama', uid: 'u2', createdAt: at });
  const p = { id: 'x', q: 'Film?', options: ['A', 'B'], by: 'papa', uid: 'u1', createdAt: 0, more: [o('zz', 'D', 21 * h), o('aa', 'C', 20 * h)] };
  const items = L.pollItems(p);
  assert.deepEqual(items.map((i) => i.id), ['x_0', 'x_1', 'x_aa', 'x_zz'], 'Reihenfolge nach Zeit');
  assert.deepEqual(items.map((i) => L.pollAsks(i, 30 * h)), [false, false, true, true], 'nur die neuen fragen noch');
  assert.deepEqual(items.map((i) => !!i.added), [false, false, true, true]);
  const votes = { papa: { x_0: -1, x_1: 1, x_zz: 2 } };
  assert.deepEqual(L.pollItems({ ...p, more: p.more.slice(0, 1) }).map((i) => i.id), ['x_0', 'x_1', 'x_zz'], 'Entfernen verschiebt keine Stimmen');
  const top = L.rank(items, votes, P); assert.ok(L.canFinal(p, top));
  const f = L.pollItems({ ...p, final: top.slice(0, 2).map((s) => s.idea.k), finalAt: 40 * h });
  assert.deepEqual(f.map((i) => i.id), ['x_f1', 'x_fzz'], 'Reihenfolge wie in der ersten Runde'); assert.ok(L.pollAsks(f[0], 60 * h));
  assert.ok(L.hasOption(p, ' c ')); assert.ok(!L.hasOption(p, 'E'));
  assert.ok(L.canDelete(items[2], votes, 'u2', false, 'mama')); assert.ok(!L.canDelete(items[3], votes, 'u2', false, 'mama'), 'bewertet: bleibt');
});

test('Umfrage: Karten, Rangliste, Stichwahl mit neuen Stimmen, zurücknehmbar', () => {
  const p = { id: 'x', q: 'Film?', options: ['A', 'B', 'C'], by: 'papa', uid: 'u1', createdAt: 10 };
  const items = L.pollItems(p), votes = { papa: { x_0: -1, x_1: 2, x_2: 1 } };
  assert.deepEqual(items.map((i) => i.id), ['x_0', 'x_1', 'x_2']);
  assert.equal(L.myCards(items, votes, 'papa', {}).length, 0);
  assert.equal(L.myCards(items, votes, 'mama', {}).length, 3);
  const r = L.rank(items, votes, P);
  assert.deepEqual(r.map((s) => s.idea.name), ['B', 'C', 'A']);
  assert.ok(L.canFinal(p, r));
  assert.ok(!L.canFinal(p, L.rank(items, {}, P)), 'ohne Stimmen keine Stichwahl');
  const f = { ...p, final: [1, 2] }, fi = L.pollItems(f);
  assert.deepEqual(fi.map((i) => i.name), ['B', 'C']);
  assert.equal(L.myCards(fi, votes, 'papa', {}).length, 2, 'Stichwahl wird neu bewertet');
  assert.ok(!L.canFinal(f, L.rank(fi, votes, P)));
  assert.equal(L.entryOf('x_1', new Map(fi.map((i) => [i.id, i]))), null, 'erste Runde zählt währenddessen nicht');
  assert.equal(L.entryOf('x_f1', new Map(fi.map((i) => [i.id, i]))).name, 'B');
  assert.equal(L.canFinal({ ...p, options: ['A', 'B'] }, L.rank(items.slice(0, 2), votes, P)), false);
});

// ---------- Stresstest: Grenzen und Extremfälle ----------
test('Stress: Quote genau an den Grenzen (jedes weitere kostet 5 Ideen mehr)', () => {
  for (const [k, q] of [[0, 1], [1, 1], [14, 1], [15, 2], [34, 2], [35, 3], [59, 3], [60, 4], [89, 4], [90, 5], [124, 5], [125, 6]]) assert.equal(L.budget(many(k), {}), q, `${k} Ideen`);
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

test('Stress: Veto auf von der Wahl genommenem und abgeschlossenem Eintrag', () => {
  const f = food('f', ['m2']);
  const votes = { mama: { 'f@m1': 'J', 'f@m2': 'J' } };
  assert.equal(L.myVetos('mama', [f], votes), 2, 'abgenommener Eintrag zählt weiter');
  assert.ok(L.frozen(L.entries([f])[0], { m2: true }), 'abgeschlossen = eingefroren');
  assert.equal(L.budget([...many(14), food('w', [])], {}), 1, 'Wunschzettel zählt nicht zur Quote');
  assert.equal(L.myVetos('mama', [], votes), 0, 'Gericht gelöscht: Vetos frei');
});

test('Stress: ungültige Werte in der Datenbank werden ignoriert', () => {
  const a = act('A');
  const s = L.rank([a], { mama: { A: 5 }, papa: { A: 'X' }, julien: { A: null }, yannick: { A: '2' } }, P)[0];
  assert.ok(Number.isFinite(s.score), 'Punktzahl bleibt Zahl');
});

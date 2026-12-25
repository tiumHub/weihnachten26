// Rahmen: feste Konfiguration (4_plan.md, Abschnitt 3). Namen werden nicht übersetzt.
export const PERSONS = [
  { id: 'maman', name: 'Maman' },
  { id: 'papa', name: 'Papa' },
  { id: 'julien', name: 'Julien' },
  { id: 'yannick', name: 'Yannick' },
  { id: 'helene', name: 'Hélène' },
  { id: 'etienne', name: 'Etienne' },
];
export const PERSON_IDS = PERSONS.map(p => p.id);
export const personName = id => PERSONS.find(p => p.id === id)?.name ?? id;

// slot: 'noon' | 'eve'
export const MEALS = [
  { id: 'm1', day: 24, slot: 'noon', team: ['julien', 'yannick'] },
  // lead: steht fest vor dem, was gewählt wird (die Suppe am 24. abends)
  { id: 'm2', day: 24, slot: 'eve', team: ['maman', 'papa'], lead: { de: 'St-Jacques-Suppe mit', fr: 'Velouté St-Jacques avec' } },
  // brunch: kein Gewinner, die Rangliste zeigt nur, was mehr und was weniger gewollt ist
  { id: 'm3', day: 25, slot: 'noon', team: ['helene', 'etienne'], brunch: true },
  { id: 'm4', day: 26, slot: 'noon', team: ['julien', 'yannick'] },
  { id: 'm5', day: 26, slot: 'eve', team: ['etienne', 'helene'] },
];
export const meal = id => MEALS.find(m => m.id === id);
export const mealsOf = person => MEALS.filter(m => m.team.includes(person));

export const DAYS = [24, 25, 26];
// Aktivitäten: ein Pool für den 25. und 26., geteilt in drei Gruppen. Jede Gruppe hat ihren eigenen Favoriten.
// out = Ausflug (man fährt weg) · home = Film & Spiel (gemeinsam zuhause) · side = Nebenbei (kurz, nicht alle müssen mit)
export const CATS = ['out', 'home', 'side'];
// Einteilung der Aktivitäten, die es vor den Gruppen schon gab (Dokument-ids). Steht hier statt in der Datenbank,
// damit dafür keine Live-Daten geändert werden. Wird eine Aktivität in der App verschoben, gilt deren Feld "cat".
const OLD = {
  out: '21O9jjxn4rrOaqkqLWFk 4xD1O5Q9O1Xid8A2Ay9C BBiXZGivuYoTI4e3QjQo IYPNEaWLQdCQ4KugS5gI Q0GZRGc4Z4LUAwBwI4Vf bs0cWBxIwRWarj9r2YXH h1evptpVDAgrILlIW7wM pqeVG7wAtuZ54YK23EZz qjnTsHxCv0flgDc6faT0 uTttgOUh1MtmVBgZIAmA wd17su2ELNmLZ95PWV5A xfe5voD9xhpLDjFHacFk',
  home: '1u67TUQwi0x8GOg3Y6wS Gj6PIvVCFeHpqIAnJ2pk ME9qDht0EjNIpRx3T3bG Ou6lKb0WcObTuM13K0Ro dTC7e2PrE2ioMK5VOjpt f3hzFB5NnOqzXbjFkhSA n9Jjv7MjSzokkqlqtzNn on9azyumIuRl6XXVxXF8 wPPQajKvBQhslMhCYR7C',
};
const OLD_CAT = Object.fromEntries(Object.entries(OLD).flatMap(([c, ids]) => ids.split(' ').map(id => [id, c])));
export const catOf = i => (CATS.includes(i.cat) ? i.cat : OLD_CAT[i.id] ?? 'side');
export const ACT_DAYS = [25, 26];

// Feststehendes. slot: 'noon' | 'eve' | 'act'. by = wer es übernimmt, note = Zusatz (optional, {de, fr}).
// Lässt sich hier jederzeit ergänzen; die Übersicht zeigt es beim Öffnen des Felds.
export const FIXED = [
  { id: 'x25e', day: 25, slot: 'eve', de: 'Wildgulasch', fr: 'Civet de gibier', by: ['maman', 'papa'] },
  { id: 'x24a', day: 24, slot: 'act', de: 'Eltern-Programm', fr: 'Programme des parents', by: ['maman', 'papa'] },
];
export const fixedOf = (day, slot) => FIXED.find(x => x.day === day && x.slot === slot);
// Feste Mahlzeiten, die ein Team übernimmt (erscheinen in dessen Küche, nur zur Anzeige)
export const fixedMealsOf = person => FIXED.filter(x => x.slot !== 'act' && (person === 'admin' || x.by.includes(person)));

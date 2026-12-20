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
  { id: 'm4', day: 26, slot: 'noon', team: ['julien', 'yannick'], hint: { de: 'mit Wild', fr: 'avec du gibier' } },
  { id: 'm5', day: 26, slot: 'eve', team: ['etienne', 'helene'] },
];
export const meal = id => MEALS.find(m => m.id === id);
export const mealsOf = person => MEALS.filter(m => m.team.includes(person));

export const DAYS = [24, 25, 26];
// Aktivitäten: ein Pool für den 25. und 26.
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

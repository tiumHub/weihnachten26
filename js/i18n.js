// Alle Texte der Oberfläche, DE und FR. Ideen-Namen werden nicht übersetzt.
const D = {
  de: {
    who: 'Wer bist du?', go: 'Weiter als {n}', switch: 'Person wechseln',
    votes: 'Stimmen', kitchen: 'Küche', idea: 'Idee', add: 'Hinzufügen', namePh: 'Was schlägst du vor?', undone: 'Rückgängig gemacht',
    food: 'Gericht', act: 'Aktivität', wish: 'Wunschzettel', exists: 'Gibt es schon:',
    noon: 'Mittag', eve: 'Abend', actRange: 'Aktivität 25.–26.', out: 'Ausflug', home: 'Film & Spiel', side: 'Nebenbei', moveTo: 'Verschieben nach',
    poll: 'Umfrage', pollPh: 'Worüber stimmen wir ab?', optPh: 'Option {n}', opt: 'Option', optOf: o => `Option ${o.k} von ${o.n}`, optMine: 'Deine Option', optOn: 'Option ergänzt', optShut: 'Hier kommt nichts mehr dazu.', pollHow: 'Alle bewerten jede Option.', pollHowAdd: 'Alle bewerten jede Option und können eigene ergänzen.', pollGo: 'Umfrage starten', pollOn: 'Umfrage gestartet',
    final: 'Stichwahl', finalGo: 'Stichwahl der zwei Besten', finalOn: 'Stichwahl gestartet', pollBy: 'von {n}', pollDel: 'Umfrage löschen', isNew: 'Neu', moved: 'Verschoben: {n}',
    left: 'noch {n}',
    back: 'Zurück', undo: 'Rückgängig', deleted: 'Gelöscht', del: 'Löschen',
    acts: 'Aktivitäten', retract: 'Zurücknehmen', none: 'Noch nichts bewertet.',
    overview: 'Übersicht', more: 'Mehr', admin: 'Admin', person: 'Person', language: 'Sprache',
    rated: 'Hat bewertet', notYet: 'Noch nicht', allRated: 'Alle haben bewertet',
    toBallot: 'Zur Wahl stellen', offBallot: 'Von der Wahl nehmen', noneYet: 'Noch nichts zur Wahl',
    closeVote: 'Wahl abschließen', closedNote: 'Wahl abgeschlossen', reopen: 'Wieder öffnen',
    ideas: 'Ideen', brunchIdeas: 'Ideen für den Brunch', cook: n => `${n} kochen`, brunch: 'Brunch', brunchLead: 'Idee für den Brunch', fixedNote: 'Steht fest',
    noVeto: 'kein Veto mehr', vetoLeft: o => `noch ${o.f} von ${o.b}`,
    vetoInfo: 'Ein Veto zählt wie dreimal „unbedingt“ dagegen. Die Idee bleibt zur Wahl. Alle haben gleich viele Vetos. Zurücknehmen kannst du es jederzeit unter {s}.',
    play: 'Ausspielen', noJoker: 'Du hast kein Veto mehr frei. Unter {s} kannst du eins zurücknehmen.', noJokerHere: 'Du hast kein Veto mehr frei. Nimm zuerst ein anderes zurück.',
    v2: 'unbedingt', v1: 'gern', v0: 'egal', 'v-1': 'lieber nicht', vJ: 'Veto',
    rating: 'Bewertung', yourVote: 'Deine Stimme', result: 'Ergebnis: Schnitt der ganzen Familie',
    ruleOpen: 'Wer noch nicht bewertet hat, zählt als 0.', ruleAnon: 'Niemand sieht, was du gewählt hast.',
    ruleVeto: 'Alle haben gleich viele Vetos, zurzeit {n}. Mit mehr Ideen werden es langsam mehr.',
    error: 'Keine Verbindung. Es wird nachgeholt.',
    date: d => `${d}.12`,
  },
  fr: {
    who: 'Qui es-tu ?', go: 'Continuer : {n}', switch: 'Changer de personne',
    votes: 'Votes', kitchen: 'Cuisine', idea: 'Idée', add: 'Ajouter', namePh: 'Que proposes-tu ?', undone: 'Annulé',
    food: 'Plat', act: 'Activité', wish: 'Liste de souhaits', exists: 'Existe déjà :',
    noon: 'Midi', eve: 'Soir', actRange: 'Activité 25–26/12', out: 'Sortie', home: 'Film & jeux', side: 'En passant', moveTo: 'Déplacer vers',
    poll: 'Sondage', pollPh: 'Sur quoi vote-t-on ?', optPh: 'Option {n}', opt: 'Option', optOf: o => `Option ${o.k} sur ${o.n}`, optMine: 'Ton option', optOn: 'Option ajoutée', optShut: 'On ne peut plus rien ajouter ici.', pollHow: 'Tout le monde note chaque option.', pollHowAdd: 'Tout le monde note chaque option et peut en ajouter.', pollGo: 'Lancer le sondage', pollOn: 'Sondage lancé',
    final: 'Second tour', finalGo: 'Second tour : les deux meilleurs', finalOn: 'Second tour lancé', pollBy: 'par {n}', pollDel: 'Supprimer le sondage', isNew: 'Nouveau', moved: 'Déplacé : {n}',
    left: 'encore {n}',
    back: 'Retour', undo: 'Annuler', deleted: 'Supprimé', del: 'Supprimer',
    acts: 'Activités', retract: 'Retirer', none: 'Rien noté pour l’instant.',
    overview: 'Aperçu', more: 'Plus', admin: 'Admin', person: 'Personne', language: 'Langue',
    rated: 'A noté', notYet: 'Pas encore', allRated: 'Tout le monde a noté',
    toBallot: 'Mettre au vote', offBallot: 'Retirer du vote', noneYet: 'Rien au vote pour l’instant',
    closeVote: 'Clore le vote', closedNote: 'Vote clos', reopen: 'Rouvrir',
    ideas: 'Idées', brunchIdeas: 'Idées pour le brunch', cook: n => `${n} cuisinent`, brunch: 'Brunch', brunchLead: 'Idée pour le brunch', fixedNote: 'C’est fixé',
    noVeto: 'plus de veto', vetoLeft: o => `encore ${o.f} sur ${o.b}`,
    vetoInfo: 'Un veto compte comme trois fois « absolument » contre. L’idée reste au vote. Tout le monde a autant de vetos. Tu peux le retirer à tout moment dans {s}.',
    play: 'Jouer', noJoker: 'Tu n’as plus de veto libre. Dans {s}, tu peux en retirer un.', noJokerHere: 'Tu n’as plus de veto libre. Retire d’abord un autre.',
    v2: 'absolument', v1: 'volontiers', v0: 'égal', 'v-1': 'plutôt pas', vJ: 'Veto',
    rating: 'Notation', yourVote: 'Ton vote', result: 'Résultat : moyenne de toute la famille',
    ruleOpen: 'Qui n’a pas encore noté compte pour 0.', ruleAnon: 'Personne ne voit ce que tu as choisi.',
    ruleVeto: 'Tout le monde a autant de vetos, {n} pour l’instant. Avec plus d’idées, il y en a un peu plus.',
    error: 'Pas de connexion. Ce sera rattrapé.',
    date: d => `${d}/12`,
  },
};

export let lang = localStorage.getItem('wn.lang')
  || ((navigator.language || 'de').toLowerCase().startsWith('fr') ? 'fr' : 'de');
document.documentElement.lang = lang;

export function setLang(l) {
  lang = l;
  localStorage.setItem('wn.lang', l);
  document.documentElement.lang = l;
}

/** Text holen; {n} wird ersetzt. */
export function t(key, n) {
  const v = D[lang][key] ?? D.de[key] ?? key;
  return typeof v === 'function' ? v(n) : n == null ? v : v.replace('{n}', n);
}
/** Feststehendes / Hinweise aus der Konfiguration ({de, fr}). */
export const tx = o => (o ? o[lang] ?? o.de : '');

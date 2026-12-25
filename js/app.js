// Weihnachtstool 2026: Oberfläche.
// Struktur: 3_synthese.md · Gestaltung: design/profile.md, Referenz design/stil_runde3–6.html („Festlich klar“).
// Orte: vier Haupt-Tabs unten (Übersicht, Stimmen, Küche, Mehr). Admin ist eine eigene Rolle, keine Person.
import { PERSONS, PERSON_IDS, personName as pName, MEALS, meal, mealsOf, DAYS, fixedOf, fixedMealsOf, FIXED, CATS, catOf } from './config.js';
import * as L from './logic.js';
import { treeSVG, symbolSVG, jokerSVG, stampHTML, snowHTML, icon } from './art.js';
import { t, tx, lang, setLang } from './i18n.js';

const qs = new URLSearchParams(location.search);
const MOCK = qs.has('mock');
if (qs.get('theme')) document.documentElement.dataset.theme = qs.get('theme');
if (MOCK && qs.get('as')) localStorage.setItem('wn.me', qs.get('as'));
// Die Datenschicht (Firebase, groß) kommt nach: Die Oberfläche steht sofort, siehe „Start“ ganz unten.
let db = null;

// ---------- Zustand ----------
const S = {
  me: localStorage.getItem('wn.me'),           // Person-id oder 'admin'
  admin: localStorage.getItem('wn.admin') === '1', // dieses Gerät darf die Admin-Rolle annehmen
  data: { ideas: [], votes: {}, closed: {} },
  ready: false,        // Verbindung steht, Daten sind aktuell: ab jetzt darf geschrieben werden
  seen: false,         // es gibt etwas zu zeigen (letzter Stand von diesem Gerät oder aktuelle Daten)
  later: null,         // vor der Verbindung angetippt: wird gleich nachgeholt
  hidden: new Set(),   // gelöscht, Rückgängig läuft noch
  pick: null,          // Namenswahl
  ask: null,           // Veto-Erklärung (Eintrag-Schlüssel) oder 'none' / 'none:<schlüssel>'
  open: null,          // Stimmen: aufgeklappte Zeile
  kopen: null,         // Rangliste (Übersicht und Küche): aufgeklappte Zeile
  add: null,           // + Idee: {type, dest, name}
  busy: false,         // Karte fliegt
  pop: null,           // Kugel, die einmal pulsiert
  earned: false,       // die letzte Bewegung am Stapel war eine eigene Bewertung (nur dann gibt es die Belohnung)
  covered: null,       // war das Ergebnis zuletzt verdeckt?
  wishOpen: false,     // Küche: Wunschzettel aufgeklappt
  top: null,           // oberste Karte: bleibt oben, auch wenn eine neue Wahl dazukommt (sonst träfe ein Tipp die falsche)
  flash: null,         // gerade zur Wahl gestellt (kommt sichtbar an)
};
if (S.me === 'admin' && !S.admin) S.me = null;
const undoStack = [];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const isAdm = () => S.me === 'admin';
const personName = id => (id === 'admin' ? t('admin') : pName(id));
// Gerichte und Aktivitäten (je genau einmal). Bewertet werden Wahl-Einträge: Aktivität = id, Gericht je Mahlzeit = "id@m1".
const ideas = () => S.data.ideas.filter(i => !S.hidden.has(i.id));
// Umfragen sind keine Ideen: Baum, Stern, Wunschzettel und Veto-Kontingent zählen nur ideas().
const polls = () => (S.data.polls ?? []).filter(p => !S.hidden.has(p.id)).sort((a, b) => b.createdAt - a.createdAt)
  .map(p => ({ ...p, more: (S.data.answers ?? []).filter(a => a.poll === p.id && !S.hidden.has(a.id)) }));
const pollItems = () => polls().flatMap(L.pollItems);
const V = () => S.data.votes;
const mine = () => V()[S.me] || {};
// Stapel: Umfragen zuerst (sie eilen), dann die Ideen. Die Karte, die gerade oben liegt, bleibt oben.
function cards() {
  if (isAdm()) return [];
  const l = [...L.myCards(pollItems().filter(i => L.pollAsks(i)), V(), S.me, {}), ...L.myCards(ideas(), V(), S.me, S.data.closed)];
  const k = l.findIndex(c => c.id === S.top);
  return k > 0 ? [l[k], ...l.slice(0, k), ...l.slice(k + 1)] : l;
}
const free = () => Math.max(0, L.freeVetos(S.me, ideas(), V()));
const myMeals = () => (isAdm() ? MEALS : mealsOf(S.me));
const isClosed = m => !!S.data.closed[m];
// Eine ergänzte Option wie eine Idee; die Optionen vom Start gehören zur Umfrage.
const canDel = i => (i.type !== 'poll' || (i.added && !i.final)) && L.canDelete(i, V(), S.data.uid, isAdm(), S.me);
// Stichwahl und Löschen einer Umfrage, Verschieben einer Aktivität: nur wer sie angelegt hat, oder der Admin.
const owns = p => isAdm() || (p.uid === S.data.uid && p.by === S.me);
// Optionen ergänzen darf jeder, solange keine Stichwahl läuft.
const canAddOpt = p => !!p && S.data.v3 && !p.final && !isAdm();
const optDoor = p => (canAddOpt(p) ? `<button class="link" data-a="addOpt" data-v="${p.id}">${icon('plus', 16)}${t('opt')}</button>` : '');
// Verweis auf den Reiter Stimmen mitten im Satz (auf der Seite Stimmen selbst nur das Wort)
const votesLink = here => (here ? `<b>${t('votes')}</b>` : `<button class="link inl" data-a="tabgo" data-v="votes">${t('votes')}</button>`);
const names = ids => ids.map(p => esc(personName(p))).join(' &amp; ');

const mealLabel = m => `${t('date', m.day)} ${t(m.slot)}`;
const nameClass = n => (n.length > 30 ? ' xlong' : n.length > 14 ? ' long' : '');
const sym = (v, size) => `<span class="ic">${symbolSVG(v, size)}</span>`;

// Region nur neu schreiben, wenn sich etwas geändert hat (laufende Animationen bleiben).
const last = new WeakMap();
function put(el, html) { if (el && last.get(el) !== html) { last.set(el, html); el.innerHTML = html; } }

// ---------- Navigation ----------
// Tabs sind seitlich: ersetzen den Verlaufseintrag, die Seite steht einfach da.
// Hineinzoomen ist Tiefe: eigener Verlaufseintrag, Zurück-Taste zoomt heraus.
let depth = 0;
let prev = route();
function route() { const [v, a] = decodeURIComponent(location.hash.slice(1)).split(':'); return { v: v || 'home', a }; }
const tabOf = r => (r.v === 'f' ? 'home' : r.v);
function nav(h, replace) {
  const url = location.pathname + location.search + (h ? '#' + h : '');
  if (replace) history.replaceState({ d: depth }, '', url); else history.pushState({ d: ++depth }, '', url);
  onRoute();
}
function back() { if (depth > 0) history.back(); else nav('', true); }
addEventListener('popstate', e => {
  if (S.add) { S.add = null; renderSheet(); return; }
  depth = e.state?.d ?? 0;
  onRoute();
});
function onRoute() {
  const r = route();
  const pageMove = tabOf(prev) !== tabOf(r);
  S.open = null; S.ask = null;
  if (pageMove || (prev.v === 'f') !== (r.v === 'f') || prev.a !== r.a) S.kopen = null;
  prev = r;
  render();
  if (pageMove) { scrollTo(0, 0); $('#app').focus({ preventScroll: true }); }
}

// ---------- Baum ----------
function treeHTML(width) {
  const all = ideas();
  const list = [...L.entries(all), ...all.filter(i => i.type === 'food' && !i.meals.length)].sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
  const orn = list.map(i => {
    const n = L.ratedCount(i.id, V(), PERSON_IDS);
    return { id: i.id, kind: i.type === 'act' ? 'straw' : 'ball', state: n === 0 ? 'matt' : n < 6 ? 'shine' : 'radiant', pop: i.id === S.pop };
  });
  // treeSVG vergibt bei jedem Aufruf neue interne ids: nur neu zeichnen, wenn sich der Baum wirklich ändert,
  // sonst würde jedes Neuzeichnen laufende Animationen (Stern, Kugeln, Funkeln) neu starten
  const args = { width, ornaments: orn, starLit: L.allRatedByAll(ideas(), V(), PERSON_IDS) }, key = JSON.stringify(args);
  if (key !== treeHTML.key) { treeHTML.key = key; treeHTML.html = treeSVG(args); }
  return treeHTML.html;
}

// ---------- Seiten ----------
let current = null;
function render() {
  document.body.classList.toggle('loading', !S.seen);
  if (!S.me) { renderWho(); return renderChrome('who'); }
  const r = route();
  let page = tabOf(r);
  if (page === 'votes' && isAdm()) page = 'home';
  if (!['home', 'votes', 'kitchen', 'more'].includes(page)) page = 'home';
  if (current !== page) { current = page; last.delete($('#app')); }
  if (page === 'votes') renderVotes();
  else if (page === 'kitchen') renderKitchen(r.a);
  else if (page === 'more') renderMore();
  else renderHome(r);
  renderChrome(page);
  arrive();
}

// Neu zur Wahl gestellt: die Zeile öffnet sich in der Liste (Höhe wächst), die Zeilen darunter gleiten mit.
// Per Skript statt CSS-Klasse, damit ein erneutes Zeichnen die Animation nicht neu startet; kurz verzögert,
// bis das Formular zu ist und die Handy-Tastatur eingefahren ist.
let arrived = null;
function arrive() {
  if (!S.flash) { arrived = null; return; }
  if (arrived === S.flash) return;
  const el = document.querySelector(`.rk[data-k="${CSS.escape(S.flash)}"]`);
  if (!el) return;
  arrived = S.flash;
  if (reduced) return;
  const h = el.offsetHeight, glow = 'color-mix(in srgb, var(--glow) 35%, transparent)';
  el.style.overflow = 'hidden';
  el.animate([{ height: '0px', opacity: 0, backgroundColor: glow }, { height: h + 'px', opacity: 1, backgroundColor: glow, offset: .5 }, { height: h + 'px', opacity: 1, backgroundColor: 'transparent' }],
    { duration: 1100, delay: 240, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }).onfinish = () => { el.style.overflow = ''; };
}

// Tab-Leiste unten und „+ Idee“: liegen außerhalb der Seite und bleiben stehen.
function renderChrome(page) {
  let bar = $('#tabbar');
  if (!bar) { bar = document.createElement('nav'); bar.id = 'tabbar'; bar.className = 'tabbar'; document.body.append(bar); }
  bar.hidden = page === 'who';
  const tabs = [['home', 'board', 'overview'], ...(isAdm() ? [] : [['votes', 'votes', 'votes']]), ['kitchen', 'kitchen', 'kitchen'], ['more', 'more', 'more']];
  put(bar, `<div class="tabs-in">${tabs.map(([v, ic, l]) => `<button class="tb${v === page ? ' on' : ''}" data-a="tabgo" data-v="${v}"${v === page ? ' aria-current="page"' : ''}><span class="ind">${icon(ic, 24)}</span><span class="tl">${t(l)}</span></button>`).join('')}</div>`);
  let f = $('#fab');
  if (!f) { f = document.createElement('button'); f.id = 'fab'; f.className = 'fab'; f.dataset.a = 'add'; document.body.append(f); }
  f.dataset.where = page;
  put(f, `${icon('plus', 22)}<span>${t(page === 'kitchen' ? 'idea' : 'isNew')}</span>`); // Küche: nur Gerichte. Übersicht: auch Aktivität und Umfrage
  f.hidden = isAdm() || !(page === 'home' || page === 'kitchen') || (page === 'home' && !!S.ask); // Veto-Erklärung offen: Knopf tritt zurück
}

const langSwitch = () => `<div class="seg lang">${['de', 'fr'].map(l => `<button class="${l === lang ? 'on' : ''}" data-a="lang" data-v="${l}" aria-pressed="${l === lang}">${l === 'de' ? 'Deutsch' : 'Français'}</button>`).join('')}</div>`;

function renderWho() {
  current = 'who';
  const opt = (id, label, cls = '') => `<button class="opt big${cls}${S.pick === id ? ' on' : ''}" data-a="pick" data-v="${id}" aria-pressed="${S.pick === id}">${esc(label)}</button>`;
  put($('#app'), `<main class="who-page">
    <div class="tree-big">${treeHTML(150)}</div>
    <h1>${t('who')}</h1>
    <div class="names">${PERSONS.map(p => opt(p.id, p.name)).join('')}${S.admin ? opt('admin', t('admin'), ' adm') : ''}</div>
    <div class="confirm">${S.pick ? `<button class="pill wide" data-a="iam">${esc(t('go', personName(S.pick)))}</button>` : ''}</div>
    ${langSwitch()}
  </main>`);
}

// ---------- Übersicht ----------
function renderHome(r) {
  if (!$('#home')) {
    put($('#app'), `<div id="home"><div class="tree-wrap" id="tree" aria-hidden="true"></div>
      <section id="board" class="board"><div id="grid"></div><div id="stage" class="stage"></div></section></div>`);
  }
  put($('#tree'), treeHTML(104));
  // Stern geht gerade an (die letzte Stimme der Familie, auch von einem anderen Gerät): Moment feiern
  const lit = !!$('#tree .tree-star.on');
  if (S.ready) { if (lit && S.lit === false) starMoment(); S.lit = lit; }
  const cs = cards();
  const covered = cs.length > 0;
  if (!S.busy) renderStage(cs);
  // Belohnung nur, wenn die eigene letzte Bewertung den Stapel geleert hat – nicht beim Löschen,
  // Abschließen einer Mahlzeit oder Änderungen von anderen Geräten
  const reveal = S.covered === true && !covered && S.ready && S.earned;
  if (!S.busy || !covered) S.earned = false;
  S.covered = S.ready ? covered : null;
  renderBoard(r, covered, reveal);
}

function handHTML(id, f) {
  if (!f) return `<button class="jk ghost" data-a="nojoker" aria-label="${t('noVeto')}"><span></span></button>`;
  // Ab 6 Karten wird der Fächer flacher; die Überlappung passt CSS an die Breite an (--n)
  const fl = Math.min(1, 5 / Math.max(1, f - 1)).toFixed(3);
  return Array.from({ length: f }, (_, k) => `<button class="jk" data-a="veto" data-v="${id}" style="--k:${k - (f - 1) / 2};--f:${fl};--n:${f}" aria-label="${t('vJ')}">${jokerSVG(56)}</button>`).join('');
}

// Alle Optionen der Umfrage unter der Skala: welche gerade dran ist, was ich den anderen schon gegeben habe, und die Tür zum Ergänzen.
function optsHTML(p, id) {
  const my = mine();
  return `<div class="opts">${L.pollItems(p).map(i => `<span class="oc${i.id === id ? ' on' : ''}${S.flash === i.id ? ' fresh' : ''}">${my[i.id] === undefined ? '' : symbolSVG(Number(my[i.id]), 18)}<span>${esc(i.name)}</span></span>`).join('')}${optDoor(p)}</div>`;
}

// Der Stapel liegt auf der unscharfen Übersicht, die Joker mit Abstand darunter.
// Die Karte liest sich als Satz: (Zeit) · was feststeht · der Vorschlag.
function renderStage(cs) {
  const st = $('#stage');
  st.classList.toggle('has', cs.length > 0);
  S.top = cs[0]?.id ?? null;
  if (!cs.length) return put(st, '');
  const c = cs[0];
  const fresh = st.querySelector('.vcard')?.dataset.id !== c.id;
  const m = c.type === 'food' && c.meals.length === 1 ? meal(c.meals[0]) : null;
  const poll = c.type === 'poll' ? polls().find(p => p.id === c.poll) : null;
  const its = poll ? L.pollItems(poll) : [];
  const forText = poll ? `${t(c.final ? 'final' : 'poll')} · ${t('optOf', { k: its.findIndex(i => i.id === c.id) + 1, n: its.length })}` : c.type === 'act' ? `${t('actRange')} · ${t(c.cat)}` : c.meals.map(id => mealLabel(meal(id))).join(' / ');
  const hint = m?.hint ? `<div class="hint">${esc(tx(m.hint))}</div>` : '';
  const lead = c.type === 'poll' ? c.q : m?.lead ? tx(m.lead) : m?.brunch ? t('brunchLead') : '';
  const n = cs.length;
  const before = handSnap(st);
  const prevCount = st.querySelector('.count')?.textContent;
  const note = c.type === 'poll' ? '' : S.ask === c.id
    ? `<div class="note"><p>${t('vetoInfo').replace('{s}', votesLink())}</p><button class="pill ghost" data-a="vetoGo" data-v="${c.id}">${t('play')}</button></div>`
    : S.ask === 'none' ? `<div class="note"><p>${t('noJoker').replace('{s}', votesLink())}</p></div>` : '';
  put(st, `<div class="stack">
      ${n > 2 ? '<div class="layer l2"></div>' : ''}${n > 1 ? '<div class="layer l1"></div>' : ''}
      <article class="vcard${fresh && S.covered ? ' in' : ''}" data-id="${c.id}">
        <div class="for">${esc(forText)}</div>${hint}
        ${canDel(c) ? `<button class="x del" data-a="${poll ? 'delOpt' : 'del'}" data-v="${poll ? c.k : c.dish}" aria-label="${t('del')}">${icon('trash', 19)}</button>` : ''}
        ${lead ? `<div class="lead">${esc(lead)}</div>` : ''}
        <h2 class="name${nameClass(c.name)}${lead ? ' after' : ''}">${esc(c.name)}</h2>
        <div class="scale">${[-1, 0, 1, 2].map(v => `<button class="rb" data-a="rate" data-v="${v}" data-id="${c.id}">${sym(v, 44)}<small>${t('v' + v)}</small></button>`).join('')}</div>
        ${poll ? optsHTML(poll, c.id) : ''}
      </article>
      ${n > 1 ? `<span class="count" aria-label="${n}">${n}</span>` : ''}
    </div>
    ${c.type === 'poll' ? '' : `<div class="hand" id="hand">${handHTML(c.id, free())}</div>${note}`}`);
  handMove(st, before, 'home');
  const cnt = st.querySelector('.count');
  if (cnt && prevCount && prevCount !== cnt.textContent && !reduced) cnt.animate([{ scale: 1.35 }, { scale: 1 }], { duration: 360, easing: 'cubic-bezier(.3,1.6,.5,1)' });
}

// Joker-Hand: Positionen vorher merken, danach von dort an den neuen Platz gleiten lassen.
// Kommt ein Joker dazu (Budget wächst oder Veto zurückgenommen), steigt er von unten herein.
const lastFree = {};
function handSnap(root) {
  return [...root.querySelectorAll('.hand .jk:not(.ghost)')].filter(j => j.style.visibility !== 'hidden')
    .map(j => ({ r: j.getBoundingClientRect(), k: parseFloat(j.style.getPropertyValue('--k')) || 0 }));
}
function handMove(root, before, key) {
  const now = [...root.querySelectorAll('.hand .jk:not(.ghost)')];
  const prevN = lastFree[key];
  lastFree[key] = now.length;
  if (reduced || prevN == null) return;
  now.forEach((j, i) => {
    const o = before[i], r = j.getBoundingClientRect(), k = parseFloat(j.style.getPropertyValue('--k')) || 0;
    if (o && i < prevN) {
      const dx = o.r.left - r.left, dy = o.r.top - r.top, dk = (o.k - k) * 8;
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dk) > 1) j.animate([{ translate: `${dx}px ${dy}px`, rotate: `${dk}deg` }, { translate: '0 0', rotate: '0deg' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    } else if (i >= prevN) {
      j.animate([{ opacity: 0, translate: '0 46px', rotate: '-14deg', scale: .7 }, { opacity: 1, translate: '0 0', rotate: '0deg', scale: 1 }], { duration: 560, delay: 160 + (i - prevN) * 120, easing: 'cubic-bezier(.3,1.35,.5,1)', fill: 'backwards' });
    }
  });
}

// Stern-Moment: Klasse kurz setzen (neu starten, falls sie noch hängt)
function starMoment() {
  const tr = $('#tree'); if (!tr) return;
  tr.classList.remove('sparkle'); void tr.offsetWidth; tr.classList.add('sparkle');
  clearTimeout(starMoment.t); starMoment.t = setTimeout(() => $('#tree')?.classList.remove('sparkle'), 1400);
}
// Freigeschaufelt: ein kurzer Funkenregen vom Baum über die Übersicht.
function celebrate() {
  const tr = $('#tree')?.getBoundingClientRect();
  if (tr) sparks(tr.left + tr.width / 2, tr.top + 14, 18, 1);
}
function sparks(x, y, n, size) {
  if (reduced) return;
  for (let i = 0; i < n; i++) {
    const sp = document.createElement('span');
    sp.className = 'spark';
    Object.assign(sp.style, { left: x + 'px', top: y + 'px' });
    document.body.append(sp);
    const a = size < 1 ? (2 * Math.PI * i / n) : (Math.PI * (i / (n - 1))) + (Math.random() - .5) * .3, d = (90 + Math.random() * 130) * size;
    sp.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.4)' }, { opacity: 1, offset: .15 },
      { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d * 1.3 + 60}px)) scale(1)` }],
    { duration: (1100 + Math.random() * 500) * (size < 1 ? .6 : 1), delay: i * 25, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }).onfinish = () => sp.remove();
  }
}

// Belohnung für eine neue Idee: eine leuchtende Kugel fliegt vom Knopf in den Baum und wird dort zur Kugel.
function flyToTree(id, from) {
  const tgt = $(`#tree .it[data-id="${CSS.escape(id)}"]`);
  if (!tgt || reduced || !from) return;
  const to = tgt.getBoundingClientRect();
  const fx = from.left + from.width / 2, fy = from.top + from.height / 2;
  const tx = to.left + to.width / 2, ty = to.top + to.height / 2;
  tgt.style.opacity = '0';
  const orb = document.createElement('span');
  orb.className = 'orb';
  Object.assign(orb.style, { left: fx + 'px', top: fy + 'px' });
  document.body.append(orb);
  const dx = tx - fx, dy = ty - fy;
  orb.animate([
    { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
    { transform: 'translate(-50%,-50%) scale(1.5)', opacity: 1, offset: .15 },
    { transform: `translate(calc(-50% + ${dx * .45}px), calc(-50% + ${dy * .45 - 90}px)) scale(1.2)`, offset: .55 },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.55)` },
  ], { duration: 900, easing: 'cubic-bezier(.45,0,.3,1)' }).onfinish = () => {
    orb.remove();
    tgt.style.opacity = '';
    tgt.classList.remove('pop'); void tgt.getBoundingClientRect(); tgt.classList.add('pop');
    sparks(tx, ty, 10, .35);
  };
}

// Felder: jedes Feld öffnet sich (Zoom). Mahlzeiten sind vertiefte Flächen, Aktivitäten umrandete.
// Feststehendes sieht aus wie alles andere, nur die Nadel sagt „steht fest“.
// Alle Zeilen sind gleich hoch; nichts wird abgeschnitten, zu langer Text wird notfalls kleiner (fitCells).
const PH = '<span class="nm ph">xxxxxx xxxx</span>';
function mealCell(m, covered, i) {
  const list = L.mealRanking(m.id, ideas(), V(), PERSON_IDS);
  const lock = isClosed(m.id) ? `<span class="lock">${icon('lock', 13)}</span>` : '';
  let body;
  if (m.brunch) body = `<span class="nm">${t('brunch')}</span>`;
  else {
    const fav = !S.seen ? PH : !list.length ? '<span class="dash">–</span>' : covered ? PH : `<span class="nm">${esc(list[0].idea.name)}</span>`;
    body = (m.lead ? `<span class="lead">${esc(tx(m.lead))}</span>` : '') + fav;
  }
  return `<button class="cell meal" data-a="zoom" data-v="${m.id}"><span class="in">${body}</span>${lock}</button>`;
}
function fixedCell(f, kind) {
  return `<button class="cell ${kind} fx" data-a="zoom" data-v="${f.id}"><span class="pin">${icon('pin', 11)}</span><span class="in"><span class="nm">${esc(tx(f))}</span></span></button>`;
}
// Aktivitäten 25.–26.: von jeder Gruppe der Favorit, alle gleichberechtigt. Jede Zeile ist eine eigene Tür zu ihrer Gruppe.
function actCell(covered) {
  const line = c => { const [top] = L.activityRanking(ideas(), V(), PERSON_IDS, c); return `<button class="cat" data-a="zoom" data-v="act-${c}">${icon(c, 17)}${!S.seen || (top && covered) ? PH : top ? `<span class="nm">${esc(top.idea.name)}</span>` : '<span class="dash">–</span>'}</button>`; };
  const body = CATS.map(line).join('');
  return `<div class="cell act cats span2"><div class="in">${body}</div></div>`;
}

// Umfrage: ein Feld über die ganze Breite, liest sich wie ein Termin (Frage, darunter was vorn liegt).
function pollCell(p, covered) {
  const [top] = L.rank(L.pollItems(p), V(), PERSON_IDS);
  return `<div class="rl">${t(p.final ? 'final' : 'poll')}</div><button class="cell poll" data-a="zoom" data-v="poll-${p.id}"><span class="in"><span class="lead">${esc(p.q)}</span>${covered ? PH : top?.rated ? `<span class="nm">${esc(top.idea.name)}</span>` : '<span class="dash">–</span>'}</span></button>`;
}

function renderBoard(r, covered, reveal) {
  const b = $('#board');
  b.classList.toggle('covered', covered);
  // Zeit läuft von links nach rechts: Spalten = Tage, Zeilen = Mittag, Abend, Aktivität (abgesetzt).
  const row = slot => `<div class="rl">${t(slot)}</div>` + DAYS.map(d => {
    const m = MEALS.find(x => x.day === d && x.slot === slot);
    if (m) return mealCell(m, covered);
    const f = fixedOf(d, slot);
    return f ? fixedCell(f, 'meal') : '<div class="cell none"></div>';
  }).join('');
  const fa = fixedOf(DAYS[0], 'act');
  const rows = row('noon') + row('eve') + `<i class="sp"></i><div class="rl">${t('act')}</div>${fa ? fixedCell(fa, 'act') : '<div class="cell none"></div>'}${actCell(covered)}${polls().map(p => pollCell(p, covered)).join('')}`;
  const grid = $('#grid');
  const before = last.get(grid);
  put(grid, `<div class="grid"><div></div>${DAYS.map(d => `<div class="h">${t('date', d)}</div>`).join('')}${rows}</div>`);
  if (last.get(grid) !== before) fitCells();
  grid.inert = covered;
  grid.setAttribute('aria-hidden', covered);
  if (reveal) { starMoment(); celebrate(); }
  const z = r.v === 'f' && !covered ? r.a : null;
  if (z && zoomInfo(z)) openZoom(z); else closeZoom();
}
// Notlösung für sehr lange Namen: Schrift des Felds schrittweise kleiner, bis alles hineinpasst.
function fitCells() {
  for (const c of document.querySelectorAll('#grid .cell')) {
    const inner = c.querySelector('.in');
    if (!inner) continue;
    c.style.removeProperty('--fs');
    const cs = getComputedStyle(c);
    const room = c.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    for (let s = 1; inner.scrollHeight > room + 1 && s > .8;) { s -= .05; c.style.setProperty('--fs', s.toFixed(2)); }
  }
}
addEventListener('resize', () => { clearTimeout(fitCells.t); fitCells.t = setTimeout(fitCells, 120); });
document.fonts?.ready.then(fitCells);

// ---------- Hineinzoomen ----------
// Das Feld wächst zur ganzen Übersicht (Clip-Pfad vom Feld aus), zurück schrumpft es an seinen Platz.
function zoomInfo(key) {
  if (key.startsWith('act-')) { const cat = key.slice(4); return CATS.includes(cat) ? { cat, title: t(cat) } : null; }
  if (key.startsWith('poll-')) { const poll = polls().find(p => 'poll-' + p.id === key); return poll ? { poll, title: poll.q } : null; }
  const m = meal(key);
  if (m) return { m, title: mealLabel(m), picks: m.brunch ? 0 : 1 };
  const f = FIXED.find(x => x.id === key);
  if (f) return { f, title: `${t('date', f.day)} ${t(f.slot === 'act' ? 'act' : f.slot)}` };
  return null;
}
// Kopfzeile einer Mahlzeit: was feststeht oder was sie besonders macht, groß; sonst nichts.
const mealLead = m => (m.lead ? `${tx(m.lead)} …` : m.brunch ? t('brunch') : '');
function clipOf(key) {
  const b = $('#board'), cell = b?.querySelector(`[data-a="zoom"][data-v="${key}"]`);
  if (!cell) return null;
  const br = b.getBoundingClientRect(), cr = cell.getBoundingClientRect();
  return `inset(${cr.top - br.top}px ${br.right - cr.right}px ${br.bottom - cr.bottom}px ${cr.left - br.left}px round 12px)`;
}
function zoomBody(key, z) {
  if (z.f) {
    return `<p class="zsub">${z.f.slot === 'act' ? names(z.f.by) : t('cook', names(z.f.by))}</p>
      <div class="zfix"><span class="pin">${icon('pin', 18)}</span><div><b>${esc(tx(z.f))}</b><span>${t('fixedNote')}</span></div></div>`;
  }
  if (z.poll) {
    const p = z.poll, list = L.rank(L.pollItems(p), V(), PERSON_IDS);
    return `<p class="zsub">${t('pollBy', names([p.by]))}${p.final ? ` · ${t('final')}` : ''}</p>
      <ol class="rank">${list.map((s, k) => rankItem(s, null, false, k === 0 && s.rated > 0)).join('')}</ol>
      ${canAddOpt(p) ? `<div class="addopt">${optDoor(p)}</div>` : ''}
      ${owns(p) ? `<div class="pacts">${L.canFinal(p, list) ? `<button class="pill ghost" data-a="final" data-v="${p.id}">${t('finalGo')}</button>` : ''}
        <button class="link quiet" data-a="delPoll" data-v="${p.id}">${icon('trash', 16)}${t('pollDel')}</button></div>` : ''}`;
  }
  if (z.cat) {
    const list = L.activityRanking(ideas(), V(), PERSON_IDS, z.cat);
    return `<p class="zsub">${t('actRange')}</p>${list.length ? `<ol class="rank">${list.map((s, k) => rankItem(s, null, false, k === 0)).join('')}</ol>` : `<p class="muted zempty">${t('noneYet')}</p>`}`;
  }
  const m = z.m;
  const list = L.mealRanking(key, ideas(), V(), PERSON_IDS);
  const lead = mealLead(m);
  return `<p class="zsub">${t('cook', names(m.team))}</p>
    ${lead ? `<p class="zlead">${esc(lead)}</p>` : ''}
    ${list.length ? `<ol class="rank">${list.map((s, k) => rankItem(s, m.id, false, k < z.picks)).join('')}</ol>` : `<p class="muted zempty">${t('noneYet')}</p>`}`;
}
function openZoom(key) {
  const b = $('#board');
  const z = zoomInfo(key);
  let p = $('#zoomp');
  const fresh = !p || p.dataset.key !== key || p.classList.contains('closing');
  if (!p || p.classList.contains('closing')) { p?.remove(); p = document.createElement('div'); p.id = 'zoomp'; p.className = 'zoomp'; b.append(p); }
  p.dataset.key = key;
  p.classList.toggle('isact', !!z.cat || z.f?.slot === 'act');
  p.classList.toggle('ispoll', !!z.poll);
  put(p, `<div class="zhead"><button class="back" data-a="back" aria-label="${t('back')}">${icon('back', 22)}</button>
      <span class="zt">${z.cat ? icon(z.cat, 22) : ''}${esc(z.title)}</span>${z.m && isClosed(key) ? `<span class="lock">${icon('lock', 14)}</span>` : ''}</div>
    <div class="zbody">${zoomBody(key, z)}</div>`);
  b.classList.add('zoomed');
  if (fresh && !reduced) {
    const from = clipOf(key);
    if (from) p.animate([{ clipPath: from }, { clipPath: 'inset(0px 0px 0px 0px round 16px)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    p.querySelector('.zhead').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 90, fill: 'backwards' });
    p.querySelector('.zbody').animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 170, easing: 'ease-out', fill: 'backwards' });
  }
}
function closeZoom() {
  const p = $('#zoomp');
  if (!p || p.classList.contains('closing')) return;
  $('#board').classList.remove('zoomed');
  const to = clipOf(p.dataset.key);
  if (!to || reduced) return p.remove();
  p.classList.add('closing');
  p.querySelectorAll('.zhead, .zbody').forEach(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' }));
  p.animate([{ clipPath: 'inset(0px 0px 0px 0px round 16px)' }, { clipPath: to }], { duration: 340, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).onfinish = () => p.remove();
}

// ---------- Rangliste (Übersicht und Küche gleich) ----------
// Maß für die Stärke: sechs Stufen (L.level). Zwei davon leuchten: brennende Kerze mit Schein und Stern.
const levelSym = l => `<span class="meas${l === 'glow' || l === 'star' ? ' glow' : ''}" data-l="${l}">${symbolSVG(l === 'glow' ? 'lit' : l, 26)}</span>`;
// Wer hat schon bewertet? Nur ob, nie was.
function whoRated(id) {
  const yes = PERSONS.filter(p => V()[p.id]?.[id] !== undefined), no = PERSONS.filter(p => !yes.includes(p));
  if (!no.length) return `<p class="who all">${icon('check', 16)}<span>${t('allRated')}</span></p>`;
  const chips = l => l.map(p => `<span class="chip">${esc(p.name)}</span>`).join('');
  return `<div class="who">${yes.length ? `<div class="wg yes"><span class="lab">${icon('check', 14)}${t('rated')}</span><div class="chips">${chips(yes)}</div></div>` : ''}
    <div class="wg no"><span class="lab">${t('notYet')}</span><div class="chips">${chips(no)}</div></div></div>`;
}
function rankItem(s, mealId, inKitchen, top) {
  const id = s.idea.id, dish = s.idea.dish, open = S.kopen === id;
  const acts = [
    inKitchen && mealId && !isClosed(mealId) ? `<button class="link" data-a="unplate" data-v="${dish}" data-m="${mealId}">${icon('minus', 16)}${t('offBallot')}</button>` : '',
    isAdm() && s.idea.added && !s.idea.final ? `<button class="pill mini danger" data-a="delOpt" data-v="${s.idea.k}">${icon('trash', 15)}${t('del')}</button>` : '',
    isAdm() && s.idea.type !== 'poll' ? `<button class="pill mini danger" data-a="del" data-v="${dish}">${icon('trash', 15)}${t('del')}</button>` : '',
  ].join('');
  // Falsch einsortiert? Wer sie eingetragen hat (oder der Admin) schiebt sie in eine andere Gruppe; die Stimmen bleiben.
  const move = s.idea.type === 'act' && S.data.v2 && owns(s.idea) ? `<div class="wg"><span class="lab">${t('moveTo')}</span><div class="moves">${CATS.filter(c => c !== s.idea.cat).map(c => `<button class="link" data-a="cat" data-v="${c}" data-id="${dish}">${icon(c, 17)}${t(c)}</button>`).join('')}</div></div>` : '';
  return `<li class="rk${top ? ' top' : ''}${open ? ' open' : ''}" data-k="${esc(id)}"><button class="rk-main" data-a="krow" data-v="${id}" aria-expanded="${open}">${levelSym(L.level(s.score))}<span class="nm">${esc(s.idea.name)}</span><span class="n">${s.rated}/6</span>${icon('chevron', 12)}</button>
    ${open ? `<div class="kfold">${whoRated(id)}${move}${acts ? `<div class="kacts">${acts}</div>` : ''}</div>` : ''}</li>`;
}

// ---------- Meine Stimmen ----------
function renderVotes() {
  const my = mine();
  const byId = new Map([...ideas(), ...pollItems()].map(i => [i.id, i]));
  const rated = Object.keys(my).map(k => L.entryOf(k, byId)).filter(Boolean);
  const order = v => (v === 'J' ? 9 : -v);
  const sorted = l => l.sort((a, b) => order(my[a.id]) - order(my[b.id]) || a.name.localeCompare(b.name, 'de'));
  const f = free();
  const bud = L.budget(ideas(), V());
  const hand = `<span class="vleft">${f ? t('vetoLeft', { f, b: bud }) : t('noVeto')}</span>` + (f ? Array.from({ length: Math.min(f, 3) }, (_, k) => `<span class="jk" style="--k:${k}">${jokerSVG(30)}</span>`).join('') : '');
  const row = i => {
    const v = my[i.id];
    const mark = v === 'J' ? `<span class="mini-joker">${jokerSVG(20)}</span>` : symbolSVG(Number(v), 28);
    if (L.frozen(i, S.data.closed)) return `<li class="frozen"><div class="row-main"><span class="nm">${esc(i.name)}</span><span class="mine">${mark}</span></div></li>`;
    const open = S.open === i.id;
    return `<li${open ? ' class="open"' : ''}><button class="row-main" data-a="row" data-v="${i.id}" aria-expanded="${open}"><span class="nm">${esc(i.name)}</span><span class="mine">${mark}${icon('chevron', 12)}</span></button>
      ${open ? `<div class="row-edit">
        <div class="scale">${[-1, 0, 1, 2].map(x => `<button class="rb${v !== 'J' && Number(v) === x ? ' pick' : ''}" data-a="change" data-v="${x}" data-id="${i.id}">${sym(x, 34)}<small>${t('v' + x)}</small></button>`).join('')}
        ${i.type === 'poll' ? '' : `<button class="rb${v === 'J' ? ' pick' : ''}${v !== 'J' && !f ? ' off' : ''}" data-a="change" data-v="J" data-id="${i.id}"><span class="ic">${jokerSVG(26)}</span><small>${t('vJ')}</small></button>`}</div>
        <button class="link" data-a="retract" data-v="${i.id}">${icon('undo', 16)}${t('retract')}</button>
        ${S.ask === i.id ? `<div class="note"><p>${t('vetoInfo').replace('{s}', votesLink(true))}</p><button class="pill ghost" data-a="vetoGo" data-v="${i.id}">${t('play')}</button></div>` : ''}
        ${S.ask === 'none:' + i.id ? `<div class="note"><p>${t('noJokerHere')}</p></div>` : ''}</div>` : ''}</li>`;
  };
  // Eine Liste je Termin in Zeitfolge, danach die Aktivitäten. Auch von der Wahl Genommenes bleibt bei seinem Termin.
  const sec = (type, title, list, closed) => (list.length ? `<section><h2>${title}${closed ? icon('lock', 14) : ''}</h2><ul class="rows ${type}">${sorted(list).map(row).join('')}</ul></section>` : '');
  const before = $('.bar-top .hand') ? handSnap($('.bar-top')) : [];
  put($('#app'), `<main class="sub">
    <header class="bar-top"><h1>${t('votes')}</h1><div class="hand small">${hand}</div></header>
    ${rated.length ? MEALS.map(m => sec('food', mealLabel(m), rated.filter(i => i.meal === m.id), isClosed(m.id))).join('') + CATS.map(c => sec('act', icon(c, 17) + t(c), rated.filter(i => i.type === 'act' && i.cat === c))).join('') + polls().map(p => sec('poll', esc(p.q), rated.filter(i => i.poll === p.id))).join('') : S.seen ? `<p class="muted">${t('none')}</p>` : ''}
  </main>`);
  handMove($('#app'), before, 'votes');
}

// ---------- Küche ----------
// Reiter: die eigenen Mahlzeiten plus feste Mahlzeiten des Teams (nur Anzeige).
function kitchenItems() {
  const ms = myMeals().map(m => ({ id: m.id, day: m.day, slot: m.slot, m }));
  const fx = fixedMealsOf(S.me).map(f => ({ id: f.id, day: f.day, slot: f.slot, f }));
  return [...ms, ...fx].sort((a, b) => a.day - b.day || (a.slot === 'eve') - (b.slot === 'eve'));
}
function renderKitchen(sel) {
  const items = kitchenItems();
  const it = items.find(x => x.id === sel) || items[0];
  const top = `<header class="bar-top"><h1>${t('kitchen')}</h1></header>`;
  if (!it) return put($('#app'), `<main class="sub">${top}</main>`);
  S.kmeal = it.m ? it.id : null;
  const seg = items.length > 1 ? `<nav class="seg meals${items.length > 2 ? ' many' : ''}" role="tablist">${items.map(x => `<button role="tab" class="${x === it ? 'on' : ''}" data-a="seg" data-v="${x.id}" aria-selected="${x === it}">${x.f ? icon('pin', 12) : isClosed(x.id) ? icon('lock', 12) : ''}${t('date', x.day)} ${t(x.slot)}</button>`).join('')}</nav>` : '';
  if (it.f) {
    return put($('#app'), `<main class="sub">${top}${seg}<p class="cooks">${t('cook', names(it.f.by))}</p>
      <section class="fixedk"><span class="pin">${icon('pin', 18)}</span><div><b>${esc(tx(it.f))}</b><span>${t('fixedNote')}</span></div></section></main>`);
  }
  const m = it.m, closed = isClosed(m.id);
  const list = L.mealRanking(m.id, ideas(), V(), PERSON_IDS);
  const title = m.lead ? `${tx(m.lead)} …` : m.brunch ? t('brunchIdeas') : t('ideas');
  const wish = L.wishlist(ideas());
  const drawer = !wish.length ? '' : `<section class="drawer${S.wishOpen ? ' open' : ''}">
      <button class="drawer-h" data-a="wishk" aria-expanded="${S.wishOpen}"><span>${t('wish')}</span><span class="cnt">${wish.length}</span>${icon('chevron', 12)}</button>
      ${S.wishOpen ? `<div class="wchips">${wish.map(i => `<span class="wchip">${closed || i.meals.includes(m.id) ? `<span class="wn${closed ? '' : ' in'}">${closed ? '' : icon('check', 15)}${esc(i.name)}</span>` : `<button class="wn" data-a="plate" data-v="${i.id}" data-m="${m.id}" aria-label="${esc(i.name)}: ${t('toBallot')}">${icon('plus', 15)}${esc(i.name)}</button>`}${canDel(i) ? `<button class="wx" data-a="del" data-v="${i.id}" aria-label="${t('del')}">${icon('trash', 15)}</button>` : ''}</span>`).join('')}</div>` : ''}
    </section>`;
  put($('#app'), `<main class="sub">${top}${seg}
    <p class="cooks">${t('cook', names(m.team))}</p>
    <section class="ballot">
      <h2>${esc(title)}<span class="cnt">${list.length}</span></h2>
      <div class="plate${closed ? ' closed' : ''}">${list.length ? `<ol class="rank">${list.map((s, k) => rankItem(s, m.id, true, !m.brunch && k === 0)).join('')}</ol>` : `<p class="muted empty">${t('noneYet')}</p>`}</div>
      <div class="seal">${closed
        ? `<p class="sealed">${icon('lock', 16)}${t('closedNote')}</p><button class="link" data-a="closeMeal" data-v="${m.id}">${t('reopen')}</button>`
        : `<button class="pill ghost" data-a="closeMeal" data-v="${m.id}">${icon('lock', 15)}${t('closeVote')}</button>`}</div>
    </section>
    ${drawer}
  </main>`);
}

// ---------- Mehr ----------
function renderMore() {
  put($('#app'), `<main class="sub">
    <header class="bar-top"><h1>${t('more')}</h1></header>
    <section class="mrow"><h2>${t('person')}</h2><div class="line"><span class="big-name">${esc(personName(S.me))}</span><button class="link" data-a="switch">${t('switch')}</button></div></section>
    <section class="mrow"><h2>${t('language')}</h2>${langSwitch()}</section>
    ${ratingInfo()}
  </main>`);
}
// Bewertung auf einen Blick: zwei Skalen, beide von links (dagegen) nach rechts (dafür).
// Oben was eine Stimme zählt, unten welches Symbol der Schnitt ergibt. Die Zahlen kommen aus der Logik.
function ratingInfo() {
  const num = n => String(n).replace('-', '−').replace('.', ',');
  const votes = ['J', -1, 0, 1, 2].map(v => `<li><span class="ic">${v === 'J' ? jokerSVG(26) : symbolSVG(v, 34)}</span><b>${L.VALUE[v] > 0 ? '+' : ''}${num(L.VALUE[v])}</b><small>${t('v' + v)}</small></li>`).join('');
  const levels = [...L.LEVELS].reverse().map(([l, from]) => `<li data-l="${l}">${levelSym(l)}<i></i>${from > -Infinity ? `<b>${num(from)}</b>` : ''}</li>`).join('');
  return `<section class="mrow info"><h2>${t('rating')}</h2>
    <h3>${t('yourVote')}</h3><ul class="pts">${votes}</ul>
    <h3>${t('result')}</h3><ul class="lv">${levels}</ul>
    <div class="rules">${['ruleOpen', 'ruleAnon', 'ruleVeto'].map(k => `<p>${t(k, k === 'ruleVeto' ? L.budget(ideas(), V()) : null)}</p>`).join('')}</div></section>`;
}

// ---------- + Idee ----------
function openAdd(where) {
  const km = where === 'kitchen' && S.kmeal && !isClosed(S.kmeal) ? S.kmeal : null;
  S.add = { where, type: where === 'kitchen' ? 'food' : null, dest: km || 'wish', name: '', cat: null, opts: ['', ''] };
  history.pushState({ sheet: 1, d: depth }, '');
  renderSheet(true);
  setTimeout(() => $('#addName')?.focus(), reduced ? 0 : 150);
}
// Dasselbe Blatt, nur mit der Frage darüber und einem Feld
function openAddOpt(id) {
  if (!canAddOpt(polls().find(p => p.id === id))) return;
  S.add = { type: 'opt', poll: id, name: '' };
  history.pushState({ sheet: 1, d: depth }, '');
  renderSheet(true);
  setTimeout(() => $('#addName')?.focus(), reduced ? 0 : 150);
}
function renderOptSheet(el, first) {
  const a = S.add, p = polls().find(x => x.id === a.poll);
  if (first) el.innerHTML = `<div class="scrim" data-a="closeAdd"></div><form class="sheet" id="addForm" autocomplete="off" role="dialog" aria-modal="true" aria-label="${t('opt')}">
      <p class="sq">${esc(p?.q ?? '')}</p>
      <input class="field" id="addName" maxlength="60" placeholder="${t('optMine')}" aria-label="${t('optMine')}" enterkeyhint="done">
      <div class="similar" id="similar" aria-live="polite"></div>
      <button class="pill wide" id="addGo" type="submit">${t('add')}</button></form>`;
  const name = a.name.trim(), sim = p ? L.similar(name, L.pollItems(p)) : [];
  $('#similar').innerHTML = sim.length ? `${t('exists')} ${sim.map(i => `<b>${esc(i.name)}</b>`).join(', ')}` : '';
  $('#addGo').disabled = !name || (!!p && L.hasOption(p, name));
}
function saveOpt() {
  const name = S.add.name.trim().slice(0, 60), p = polls().find(x => x.id === S.add.poll);
  if (!name) return;
  if (canAddOpt(p) && L.hasOption(p, name)) return renderSheet(); // eben von jemand anderem ergänzt
  history.back();
  if (!canAddOpt(p)) return showToast(`<span>${t('optShut')}</span>`, 3500);
  const id = db.addAnswer({ poll: p.id, name, by: S.me }), key = `${p.id}_${id}`;
  S.flash = key; setTimeout(() => { if (S.flash === key) S.flash = null; }, 1200);
  undoStack.push(() => db.deleteAnswer(id));
  showToast(`<span>${t('optOn')}</span><button class="pill mini light" data-a="undoOpt" data-v="${id}">${t('undo')}</button>`, 5600);
}
function renderSheet(first) {
  const el = $('#sheet');
  if (!S.add) { el.innerHTML = ''; el.hidden = true; $('#fab')?.focus({ preventScroll: true }); return; }
  el.hidden = false;
  const a = S.add;
  if (a.type === 'opt') return renderOptSheet(el, first);
  const team = mealsOf(S.me).filter(m => !isClosed(m.id));
  const dests = a.type === 'food' && team.length
    ? `<div class="choice">${[['wish', t('wish'), ''], ...team.map(m => [m.id, mealLabel(m), icon('plate', 15)])].map(([v, l, ic]) => `<button type="button" class="opt${a.dest === v ? ' on' : ''}" data-a="dest" data-v="${v}" aria-pressed="${a.dest === v}">${ic}${esc(l)}</button>`).join('')}</div>` : '';
  const types = a.where === 'kitchen' ? '' : `<div class="choice">${[['food', 'plate'], ['act', 'straw'], ...(S.data.v2 ? [['poll', 'poll']] : [])].map(([v, ic]) => `<button type="button" class="opt${a.type === v ? ' on' : ''}" data-a="type" data-v="${v}" aria-pressed="${a.type === v}">${icon(ic, 16)}${t(v)}</button>`).join('')}</div>`;
  if (first) {
    el.innerHTML = `<div class="scrim" data-a="closeAdd"></div><form class="sheet" id="addForm" autocomplete="off" role="dialog" aria-modal="true">
      <input class="field" id="addName" maxlength="60" placeholder="${t('namePh')}" aria-label="${t('idea')}" enterkeyhint="done">
      <div class="similar" id="similar" aria-live="polite"></div><div id="addOpts"></div><div id="pollOpts" hidden></div><p class="how" id="how" hidden>${t(S.data.v3 ? 'pollHowAdd' : 'pollHow')}</p>
      <button class="pill wide" id="addGo" type="submit">${t('add')}</button></form>`;
  }
  const cats = a.type === 'act' && S.data.v2 ? `<div class="choice">${CATS.map(c => `<button type="button" class="opt${a.cat === c ? ' on' : ''}" data-a="acat" data-v="${c}" aria-pressed="${a.cat === c}">${icon(c, 16)}${t(c)}</button>`).join('')}</div>` : '';
  put($('#addOpts'), types + dests + cats);
  $('#addName').placeholder = t(a.type === 'poll' ? 'pollPh' : 'namePh');
  // Optionen einer Umfrage: Felder nur ergänzen, nie neu zeichnen (sonst ginge beim Tippen der Fokus verloren)
  const box = $('#pollOpts');
  box.hidden = $('#how').hidden = a.type !== 'poll';
  if (a.type === 'poll') while (box.children.length < a.opts.length) {
    const k = box.children.length;
    box.insertAdjacentHTML('beforeend', `<input class="field po" data-k="${k}" maxlength="60" placeholder="${t('optPh', k + 1)}" aria-label="${t('optPh', k + 1)}" enterkeyhint="next">`);
  }
  const sim = a.type === 'poll' ? [] : L.similar(a.name, ideas());
  $('#similar').innerHTML = sim.length ? `${t('exists')} ${sim.map(i => `<b>${esc(i.name)}</b>`).join(', ')}` : '';
  $('#addGo').textContent = t(a.type === 'poll' ? 'pollGo' : 'add');
  $('#addGo').disabled = !(a.name.trim() && a.type && (a.type !== 'act' || a.cat || !S.data.v2) && (a.type !== 'poll' || answers(a).length > 1));
}
// Optionen ohne leere und doppelte
const answers = a => a.opts.map(o => o.trim()).filter((o, i, l) => o && l.findIndex(x => x.toLowerCase() === o.toLowerCase()) === i);
function saveAdd() {
  if (S.add.type === 'opt') return saveOpt();
  const a = S.add; const name = a.name.trim().slice(0, 60);
  if (!name || !a.type) return;
  if (a.type === 'poll') {
    const id = db.addPoll({ q: name, options: answers(a), by: S.me });
    history.back();
    return showToast(`<span>${t('pollOn')}</span><button class="pill mini light" data-a="undoPoll" data-v="${id}">${t('undo')}</button>`, 5600);
  }
  const dest = a.type === 'food' && a.dest !== 'wish' ? a.dest : null;
  const from = $('#addGo')?.getBoundingClientRect();
  const id = L.keyOf(db.addIdea({ name, type: a.type, meals: dest ? [dest] : [], by: S.me, ...(a.type === 'act' && S.data.v2 ? { cat: a.cat } : {}) }), dest);
  S.flash = id; setTimeout(() => { if (S.flash === id) S.flash = null; }, 1200);
  history.back();
  setTimeout(() => flyToTree(id, from), 60);
}

// ---------- Handlungen ----------
function setVote(id, v) {
  const before = mine()[id], me = S.me;
  if (v == null) db.unvote(me, id); else db.vote(me, id, v);
  undoStack.push(() => { S.top = id; before === undefined ? db.unvote(me, id) : db.vote(me, id, before); }); // zurückgeholte Karte liegt wieder oben
}
function rate(id, v, btn) {
  if (S.busy) return;
  S.busy = true; S.ask = null; S.earned = true;
  btn?.classList.add('pick');
  const card = $('#stage .vcard');
  setTimeout(() => card?.classList.add('out'), reduced ? 0 : 170);
  setVote(id, v);
  S.pop = id;
  setTimeout(() => { S.busy = false; render(); setTimeout(() => { if (S.pop === id) S.pop = null; }, 900); }, reduced ? 220 : 540);
}
function playVeto(id, fromEl) {
  if (S.busy) return;
  S.ask = null;
  const card = $('#stage .vcard');
  if (route().v !== 'home' || !card || !fromEl) { setVote(id, 'J'); render(); return; }
  S.busy = true;
  const a = fromEl.getBoundingClientRect(), c = card.getBoundingClientRect();
  const fly = fromEl.cloneNode(true); fly.className = 'jk flying'; fly.removeAttribute('style');
  Object.assign(fly.style, { left: a.left + 'px', top: a.top + 'px' });
  document.body.append(fly); fromEl.style.visibility = 'hidden';
  const dx = c.right - 46 - a.left, dy = c.top + 4 - a.top;
  const anim = reduced ? fly.animate([{ opacity: 1 }, { opacity: 0 }], 150)
    : fly.animate([{ transform: 'none' }, { transform: `translate(${dx * .5}px, ${dy * .5 - 50}px) rotate(-14deg) scale(1.08)`, offset: .55 }, { transform: `translate(${dx}px, ${dy}px) rotate(10deg) scale(.8)` }], { duration: 480, easing: 'cubic-bezier(.3,.7,.4,1)' });
  anim.onfinish = () => {
    fly.remove();
    card.insertAdjacentHTML('beforeend', stampHTML());
    setTimeout(() => card.classList.add('out'), 280);
    S.earned = true; setVote(id, 'J'); S.pop = id;
    setTimeout(() => { S.busy = false; render(); }, 640);
  };
}
// Hinweis samt Knopf ins Bild holen, falls er unter der Leiste landet
const showNote = () => requestAnimationFrame(() => $('.note')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
function wantVeto(id, el) {
  if (S.busy) return;
  if (!free()) { S.ask = route().v === 'votes' ? 'none:' + id : (S.ask === 'none' ? null : 'none'); render(); return showNote(); }
  // Erklärung, solange die Person noch kein Veto gesetzt hat (steht in der Datenbank: gilt auf jedem Gerät und nach einem Reset wieder)
  if (!L.myVetos(S.me, ideas(), V())) { S.ask = id; render(); return showNote(); }
  playVeto(id, el);
}

// Hinweis unten: wartet, solange der Finger/Fokus darauf ist oder der Tab verborgen ist.
let toastTimer, toastEnd = null;
function showToast(html, ms, onEnd) {
  const el = $('#toast');
  clearTimeout(toastTimer);
  if (toastEnd) { const f = toastEnd; toastEnd = null; f(); }
  toastEnd = onEnd || null;
  el.innerHTML = html; el.hidden = false;
  const arm = () => { toastTimer = setTimeout(() => { if (document.hidden || el.matches(':hover, :focus-within')) return arm(); el.hidden = true; const f = toastEnd; toastEnd = null; f?.(); }, ms); };
  arm();
}
function hideToast() { clearTimeout(toastTimer); toastEnd = null; $('#toast').hidden = true; }
function del(id, remove = db.deleteIdea) {
  S.hidden.add(id);
  render();
  undoStack.push(() => restore(id));
  showToast(`<span>${t('deleted')}</span><button class="pill mini light" data-a="undoDel" data-v="${id}">${t('undo')}</button>`, 5600,
    () => { if (S.hidden.has(id)) { remove(id); setTimeout(() => S.hidden.delete(id), 3000); } });
}
function restore(id) { if (S.hidden.has(id)) { S.hidden.delete(id); hideToast(); render(); } }
addEventListener('pagehide', () => { if (toastEnd) { const f = toastEnd; toastEnd = null; f(); } });

addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (S.add) return history.back();
    if (S.open || S.ask || S.kopen) { S.open = null; S.ask = null; S.kopen = null; return render(); }
    if (route().v === 'f') return back();
  }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest('input, textarea')) {
    const u = undoStack.pop(); if (u) { e.preventDefault(); u(); showToast(`<span>${t('undone')}</span>`, 1800); }
  }
});
document.addEventListener('input', e => {
  if (!S.add) return;
  if (e.target.id === 'addName') S.add.name = e.target.value;
  else if (e.target.matches('.po')) {
    const o = S.add.opts; o[+e.target.dataset.k] = e.target.value;
    if (o.length < 6 && o.every(x => x.trim())) o.push(''); // das nächste Feld kommt, sobald alle gefüllt sind
  } else return;
  renderSheet();
});
// Enter in einer Option springt ins nächste leere Feld; gibt es keins, startet die Wahl
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches?.('.po, #addName') || S.add?.type !== 'poll') return;
  const next = [...document.querySelectorAll('.po')].find(x => !x.value.trim() && x !== e.target);
  if (next && !(answers(S.add).length > 1 && !e.target.value.trim())) { e.preventDefault(); next.focus(); }
});
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'addForm') whenLive(() => S.add && saveAdd(), $('#addGo')); });

// Schreiben geht erst, wenn die Verbindung steht (sonst träfe es veraltete Daten). Bis dahin merkt sich die App
// den letzten Tipp und holt ihn nach; gibt es den Knopf dann nicht mehr (z. B. Idee gelöscht), verfällt er.
const WRITES = new Set(['rate', 'veto', 'vetoGo', 'change', 'retract', 'plate', 'unplate', 'closeMeal', 'del', 'cat', 'final', 'delPoll', 'delOpt']);
function whenLive(fn, el) {
  if (S.ready) return fn();
  document.querySelector('.wait')?.classList.remove('wait');
  el?.classList.add('wait');
  S.later = fn;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (route().v === 'f' && $('#zoomp') && !e.target.closest('#zoomp, #tabbar, #fab, #sheet, #toast')) { e.preventDefault(); return back(); }
  if (!b) return;
  const v = b.dataset.v, a = b.dataset.a;
  if (!S.ready && WRITES.has(a)) {
    const sel = '[data-a]' + ['a', 'v', 'id', 'm'].filter(k => k in b.dataset).map(k => `[data-${k}="${CSS.escape(b.dataset[k])}"]`).join('');
    return whenLive(() => document.querySelector(sel)?.click(), b);
  }
  switch (a) {
    case 'pick': S.pick = v; return renderWho();
    case 'iam': S.later = null; S.me = S.pick; localStorage.setItem('wn.me', S.me); S.pick = null; S.covered = null; current = null; return render();
    case 'lang': setLang(v); current = null; last.delete($('#app')); return render();
    case 'switch': S.later = null; undoStack.length = 0; S.me = null; localStorage.removeItem('wn.me'); depth = 0; history.replaceState(null, '', location.pathname + location.search); prev = route(); return render();
    case 'go': return nav(v);
    case 'tabgo': S.ask = null; return nav(v === 'home' ? '' : v, true);
    case 'back': return back();
    case 'zoom': return nav('f:' + v);
    case 'rate': return rate(b.dataset.id, Number(v), b);
    case 'veto': return wantVeto(v, b);
    case 'nojoker': S.ask = S.ask === 'none' ? null : 'none'; return render();
    case 'vetoGo': return playVeto(v, $('#stage .jk[data-a="veto"]'));
    case 'del': return del(v);
    case 'undoDel': return restore(v);
    case 'delPoll': back(); return del(v, db.deletePoll);
    case 'addOpt': return openAddOpt(v);
    case 'delOpt': return del(v, db.deleteAnswer);
    case 'undoOpt': hideToast(); return db.deleteAnswer(v);
    case 'undoPoll': hideToast(); return db.deletePoll(v);
    case 'final': {
      const p = polls().find(x => x.id === v); if (!p || p.final || !owns(p)) return;
      db.setFinal(v, L.rank(L.pollItems(p), V(), PERSON_IDS).slice(0, 2).map(s => s.idea.k));
      undoStack.push(() => db.setFinal(v, null));
      return showToast(`<span>${t('finalOn')}</span><button class="pill mini light" data-a="undoFinal" data-v="${v}">${t('undo')}</button>`, 5600);
    }
    case 'undoFinal': hideToast(); return db.setFinal(v, null);
    case 'cat': { const id = b.dataset.id, was = ideas().find(i => i.id === id)?.cat; if (!was) return;
      db.setCat(id, v); undoStack.push(() => db.setCat(id, was));
      return showToast(`<span>${t('moved', t(v))}</span><button class="pill mini light" data-a="undoCat" data-v="${was}" data-id="${id}">${t('undo')}</button>`, 5600); }
    case 'undoCat': hideToast(); return db.setCat(b.dataset.id, v);
    case 'krow': S.kopen = S.kopen === v ? null : v; return render();
    case 'row': S.open = S.open === v ? null : v; S.ask = null; return render();
    case 'change': {
      const id = b.dataset.id; const cur = mine()[id];
      if (v === 'J') return cur === 'J' ? undefined : wantVeto(id, null);
      S.ask = null; return setVote(id, Number(v));
    }
    case 'retract': S.open = null; S.ask = null; return setVote(v, null);
    case 'seg': return nav('kitchen:' + v, true);
    case 'wishk': S.wishOpen = !S.wishOpen; return render();
    case 'plate': { const m = b.dataset.m, key = L.keyOf(v, m);
      db.putOnMeal(v, m);
      S.flash = key; setTimeout(() => { if (S.flash === key) S.flash = null; }, 1200);
      undoStack.push(() => db.takeOffMeal(v, m)); return; }
    case 'unplate': db.takeOffMeal(v, b.dataset.m); undoStack.push(() => db.putOnMeal(v, b.dataset.m)); return;
    case 'closeMeal': { const c = isClosed(v); db.setClosed(v, !c); undoStack.push(() => db.setClosed(v, c)); return; }
    case 'add': return openAdd(b.dataset.where);
    case 'closeAdd': return history.back();
    case 'type': S.add.type = v; if (v !== 'food') S.add.dest = 'wish'; renderSheet(); if (v === 'poll') $('#addName').focus(); return;
    case 'acat': S.add.cat = v; return renderSheet();
    case 'dest': S.add.dest = v; return renderSheet();
  }
});

// ---------- Start ----------
document.body.insertAdjacentHTML('afterbegin', snowHTML(15));

// 1. Sofort den letzten Stand dieses Geräts zeigen. 2. Verbindung im Hintergrund aufbauen. 3. Aktuelle Daten übernehmen.
// Jede Aktivität hat ab hier ihre Gruppe
function sorted(d) { return { ...d, ideas: d.ideas.map(i => (i.type === 'act' ? { ...i, cat: catOf(i) } : i)) }; }
const SNAP = MOCK ? (qs.has('snap') ? 'wn.data.mock' : null) : 'wn.data';
try {
  const d = SNAP && JSON.parse(localStorage.getItem(SNAP));
  if (d?.ideas && d.votes && d.closed) { S.data = sorted(d); S.seen = true; }
} catch {}
function onData(d) {
  if (d.error) { console.error(d.error); showToast(`<span>${t('error')}</span>`, 3500); return; }
  const live = d.ready !== false;
  if (!live && !S.ready) return; // noch unvollständig: der letzte Stand bleibt stehen
  const first = !S.ready;
  S.data = sorted(d); S.ready = S.seen = true;
  if (first) S.covered = null;
  if (SNAP) try { localStorage.setItem(SNAP, JSON.stringify({ ideas: d.ideas, votes: d.votes, closed: d.closed, polls: d.polls, answers: d.answers, v2: d.v2, v3: d.v3, uid: d.uid })); } catch {}
  render();
  if (first) { document.querySelector('.wait')?.classList.remove('wait'); const f = S.later; S.later = null; f?.(); }
}

const adminCode = location.hash.match(/admin=([a-z0-9]+)/i)?.[1];
if (adminCode) {
  history.replaceState(null, '', location.pathname + location.search);
  prev = route();
}
render();
import(MOCK ? './mock-db.js' : './db.js').then(m => {
  db = m;
  db.setOnError?.(() => showToast(`<span>${t('error')}</span>`, 3500));
  if (adminCode) {
    db.claimAdmin(adminCode).then(ok => {
      S.admin = ok; localStorage.setItem('wn.admin', ok ? '1' : '0');
      if (ok) { S.me = 'admin'; localStorage.setItem('wn.me', 'admin'); current = null; }
      render();
    });
  } else if (S.admin) {
    db.checkAdmin().then(ok => { if (!ok) { S.admin = false; localStorage.setItem('wn.admin', '0'); if (S.me === 'admin') { S.me = null; localStorage.removeItem('wn.me'); } render(); } });
  }
  db.start(onData);
}, e => { // Datenschicht nicht ladbar (kein Netz): Hinweis, und von vorn, sobald es wieder eins gibt
  console.error(e); showToast(`<span>${t('error')}</span>`, 3500);
  addEventListener('online', () => location.reload(), { once: true });
});
if (MOCK && qs.has('add')) setTimeout(() => openAdd(qs.get('add')), 300);

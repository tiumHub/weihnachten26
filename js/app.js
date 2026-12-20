// Weihnachtstool 2026: Oberfläche.
// Struktur: 3_synthese.md · Gestaltung: design/profile.md, Referenz design/stil_runde3–6.html („Festlich klar“).
import { PERSONS, PERSON_IDS, personName, MEALS, meal, mealsOf, DAYS, FIXED } from './config.js';
import * as L from './logic.js';
import { treeSVG, symbolSVG, jokerSVG, stampHTML, snowHTML, icon } from './art.js';
import { t, tx, lang, setLang } from './i18n.js';

const qs = new URLSearchParams(location.search);
const MOCK = qs.has('mock');
if (qs.get('theme')) document.documentElement.dataset.theme = qs.get('theme');
if (MOCK && qs.get('as')) localStorage.setItem('wn.me', qs.get('as'));
const db = await import(MOCK ? './mock-db.js' : './db.js');

// ---------- Zustand ----------
const S = {
  me: localStorage.getItem('wn.me'),
  admin: localStorage.getItem('wn.admin') === '1',
  data: { ideas: [], votes: {}, closed: {} }, ready: false,
  hidden: new Set(),   // gelöscht, Rückgängig läuft noch
  pick: null,          // Namenswahl
  menu: false,         // Personen-Menü
  ask: null,           // Veto-Erklärung (idea-id) oder 'none' / 'none:<id>'
  open: null,          // Stimmen: aufgeklappte Zeile
  add: null,           // + Idee: {type, dest, name}
  busy: false,         // Karte fliegt
  pop: null,           // Kugel, die einmal pulsiert
  covered: null,       // war das Ergebnis zuletzt verdeckt?
  wishOpen: false,     // Wunschzettel aufgeklappt
  kopen: null,         // Küche: aufgeklappte Zeile (wer hat bewertet)
};
const undoStack = [];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ideas = () => S.data.ideas.filter(i => !S.hidden.has(i.id));
const V = () => S.data.votes;
const mine = () => V()[S.me] || {};
const cards = () => L.myCards(ideas(), V(), S.me, S.data.closed);
const free = () => Math.max(0, L.freeVetos(S.me, ideas(), V()));
const myMeals = () => (S.admin ? MEALS : mealsOf(S.me));
const isClosed = m => !!S.data.closed[m];
const canDel = i => L.canDelete(i, V(), db.uid, S.admin);

const mealLabel = m => `${t('date', m.day)} ${t(m.slot)}`;
const nameClass = n => (n.length > 30 ? ' xlong' : n.length > 14 ? ' long' : '');
const sym = (v, size) => `<span class="ic">${symbolSVG(v, size)}</span>`;

// Region nur neu schreiben, wenn sich etwas geändert hat (laufende Animationen bleiben).
const last = new WeakMap();
function put(el, html) { if (el && last.get(el) !== html) { last.set(el, html); el.innerHTML = html; } }

// ---------- Navigation: Zoom-Ebenen, Zurück-Taste des Handys ----------
let depth = 0;
let prev = route();
function route() { const [v, a] = decodeURIComponent(location.hash.slice(1)).split(':'); return { v: v || 'home', a }; }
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
  const zoomMove = (prev.v === 'f') !== (r.v === 'f') && [prev.v, r.v].every(v => v === 'f' || v === 'home');
  const pageMove = prev.v !== r.v && !zoomMove;
  S.open = null; S.ask = null; S.menu = false;
  prev = r;
  render();
  if (pageMove) { scrollTo(0, 0); $('#app').focus({ preventScroll: true }); }
}

// ---------- Baum ----------
function treeHTML(width) {
  const list = [...ideas()].sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
  const orn = list.map(i => {
    const n = L.ratedCount(i.id, V(), PERSON_IDS);
    return { id: i.id, kind: i.type === 'act' ? 'straw' : 'ball', state: n === 0 ? 'matt' : n < 6 ? 'shine' : 'radiant', pop: i.id === S.pop };
  });
  return treeSVG({ width, ornaments: orn, starLit: L.allRatedByAll(ideas(), V(), PERSON_IDS) });
}

// ---------- Seiten ----------
let current = null;
function render() {
  document.body.classList.toggle('loading', !S.ready);
  if (!S.me) return renderWho();
  const r = route();
  let page = 'home';
  if (r.v === 'votes') page = 'votes';
  else if (r.v === 'kitchen' && myMeals().length) page = 'kitchen';
  if (current !== page) { current = page; last.delete($('#app')); }
  if (page === 'votes') renderVotes();
  else if (page === 'kitchen') renderKitchen(r.a);
  else renderHome(r);
  renderFab(page);
}

const langSwitch = () => `<div class="lang">${['de', 'fr'].map(l => `<button class="${l === lang ? 'on' : ''}" data-a="lang" data-v="${l}" aria-pressed="${l === lang}">${l.toUpperCase()}</button>`).join('')}</div>`;

function renderWho() {
  current = 'who';
  put($('#app'), `<main class="who-page">
    <div class="tree-big">${treeHTML(150)}</div>
    <h1>${t('who')}</h1>
    <div class="names">${PERSONS.map(p => `<button class="opt big${S.pick === p.id ? ' on' : ''}" data-a="pick" data-v="${p.id}" aria-pressed="${S.pick === p.id}">${esc(p.name)}</button>`).join('')}</div>
    <div class="confirm">${S.pick ? `<button class="pill wide" data-a="iam">${esc(t('go', personName(S.pick)))}</button>` : ''}</div>
    ${langSwitch()}
  </main>`);
  renderFab('who');
}

function whoHTML() {
  const doors = [['votes', 'votes'], ...(myMeals().length ? [['kitchen', 'kitchen']] : [])]
    .map(([v, ic]) => `<button class="door" data-a="go" data-v="${v}">${icon(ic, 22)}<span>${t(v)}</span></button>`).join('');
  return `<button class="me" data-a="menu" aria-expanded="${S.menu}">${esc(personName(S.me))}${icon('chevron', 12)}</button>
    ${S.menu ? `<div class="menu"><button class="link" data-a="switch">${t('switch')}</button>${langSwitch()}</div>` : ''}
    <nav class="doors">${doors}</nav>`;
}

function renderHome(r) {
  if (!$('#home')) {
    put($('#app'), `<div id="home"><header class="top"><div class="tree-wrap" id="tree" aria-hidden="true"></div><div class="side" id="who"></div></header>
      <section id="board" class="board"><div id="grid"></div><div id="stage" class="stage"></div></section>
      <div id="hand" class="hand"></div><div id="note"></div><section id="wish" class="wish"></section></div>`);
  }
  put($('#who'), whoHTML());
  put($('#tree'), treeHTML(96));
  const cs = cards();
  const covered = cs.length > 0;
  if (!S.busy) renderStage(cs);
  const reveal = S.covered === true && !covered && S.ready;
  S.covered = S.ready ? covered : null;
  renderBoard(r, covered, reveal);
  renderWish($('#wish'), null);
}

function handHTML(id, f) {
  if (!f) return `<button class="jk ghost" data-a="nojoker" aria-label="${t('vJ')}"><span></span></button>`;
  return Array.from({ length: f }, (_, k) => `<button class="jk" data-a="veto" data-v="${id}" style="--k:${k - (f - 1) / 2}" aria-label="${t('vJ')}">${jokerSVG(44)}</button>`).join('');
}

function renderStage(cs) {
  const st = $('#stage');
  st.classList.toggle('has', cs.length > 0);
  if (!cs.length) { put(st, ''); put($('#hand'), ''); put($('#note'), ''); return; }
  const c = cs[0];
  const fresh = st.querySelector('.vcard')?.dataset.id !== c.id;
  const m = c.type === 'food' ? meal(c.meals[0]) : null;
  const forText = c.type === 'act' ? t('actRange') : c.meals.map(id => mealLabel(meal(id))).join(' / ');
  const hint = c.type === 'food' && c.meals.length === 1 && m.hint ? `<div class="hint">${esc(tx(m.hint))}</div>` : '';
  const n = cs.length;
  put(st, `<div class="stack">
      ${n > 2 ? '<div class="layer l2"></div>' : ''}${n > 1 ? '<div class="layer l1"></div>' : ''}
      <article class="vcard${fresh && S.covered ? ' in' : ''}" data-id="${c.id}">
        <div class="for">${icon(c.type === 'act' ? 'straw' : 'plate', 14)}<span>${esc(forText)}</span></div>${hint}
        ${canDel(c) ? `<button class="x" data-a="del" data-v="${c.id}" aria-label="${t('del')}">${icon('close', 16)}</button>` : ''}
        <h2 class="name${nameClass(c.name)}">${esc(c.name)}</h2>
        <div class="scale">${[-1, 0, 1, 2].map(v => `<button class="rb" data-a="rate" data-v="${v}" data-id="${c.id}">${sym(v, 44)}<small>${t('v' + v)}</small></button>`).join('')}</div>
      </article>
      ${n > 1 ? `<span class="count">${n}</span>` : ''}
    </div>`);
  put($('#hand'), handHTML(c.id, free()));
  put($('#note'), S.ask === c.id
    ? `<div class="note">${t('vetoInfo')}<button class="pill" data-a="vetoGo" data-v="${c.id}">${t('play')}</button></div>`
    : S.ask === 'none' ? `<div class="note">${t('noJoker')}<button class="door inline" data-a="go" data-v="votes">${icon('votes', 18)}<span>${t('votes')}</span></button></div>` : '');
}

function cellFor(kind, id, covered, i) {
  const list = kind === 'act' ? L.activityRanking(ideas(), V(), PERSON_IDS) : L.mealRanking(id, ideas(), V(), PERSON_IDS);
  const lock = kind === 'meal' && isClosed(id) ? `<span class="lock">${icon('lock', 13)}</span>` : '';
  const m = kind === 'meal' && meal(id);
  const f = m && FIXED.find(x => x.day === m.day && x.slot === m.slot);
  const pre = f ? `<span class="pre">${icon('pin', 11)}<span>${esc(tx(f))}</span></span>` : '';
  const key = kind === 'act' ? 'act' : id;
  const span = kind === 'act' ? ' span2' : '';
  if (!list.length) return `<div class="cell open${span}" data-v="${key}">${pre}<span class="dash">–</span>${lock}</div>`;
  if (covered) return `<div class="cell open veil${span}" data-v="${key}">${pre}<span class="nm" aria-hidden="true">xxxxx xxxxxx</span>${lock}</div>`;
  return `<button class="cell open fav${span}" style="--i:${i}" data-a="zoom" data-v="${key}">${f ? `<span class="pin">${icon('pin', 11)}</span>` : ''}<span class="nm">${esc(list[0].idea.name)}</span>${lock}</button>`;
}
function fixedCell(day, slot) {
  const f = FIXED.find(x => x.day === day && x.slot === slot);
  return f ? `<div class="cell fixed">${icon('pin', 11)}<span>${esc(tx(f))}</span></div>` : '<div class="cell none"></div>';
}

function renderBoard(r, covered, reveal) {
  const b = $('#board');
  b.classList.toggle('covered', covered);
  let i = 0;
  const rows = DAYS.map(d => {
    const noon = MEALS.find(m => m.day === d && m.slot === 'noon');
    const eve = MEALS.find(m => m.day === d && m.slot === 'eve');
    const act = d === 25 ? cellFor('act', null, covered, i++) : d === 26 ? '' : fixedCell(d, 'act');
    return `<div class="day">${t('date', d)}</div>
      ${noon ? cellFor('meal', noon.id, covered, i++) : fixedCell(d, 'noon')}
      ${eve ? cellFor('meal', eve.id, covered, i++) : fixedCell(d, 'eve')}${act}`;
  }).join('');
  put($('#grid'), `<div class="grid${reveal ? ' reveal' : ''}"><div></div><div class="h">${t('noon')}</div><div class="h">${t('eve')}</div><div class="h">${t('act')}</div>${rows}</div>`);
  if (reveal) {
    $('#tree')?.classList.add('sparkle');
    setTimeout(() => { $('#tree')?.classList.remove('sparkle'); $('#grid .grid')?.classList.remove('reveal'); }, 1400);
  }
  const z = r.v === 'f' && !covered ? r.a : null;
  if (z && (z === 'act' || meal(z))) openZoom(z); else closeZoom();
}

// Hineinzoomen: das Feld wächst zur Rangliste (Clip-Pfad vom Feld auf die ganze Übersicht), zurück schrumpft es an seinen Platz.
function clipOf(key) {
  const b = $('#board'), cell = b?.querySelector(`.cell[data-v="${key}"]`);
  if (!cell) return null;
  const br = b.getBoundingClientRect(), cr = cell.getBoundingClientRect();
  return `inset(${cr.top - br.top}px ${br.right - cr.right}px ${br.bottom - cr.bottom}px ${cr.left - br.left}px round 12px)`;
}
function openZoom(key) {
  const b = $('#board');
  const m = key === 'act' ? null : meal(key);
  const list = m ? L.mealRanking(key, ideas(), V(), PERSON_IDS) : L.activityRanking(ideas(), V(), PERSON_IDS);
  const zfix = m && FIXED.find(x => x.day === m.day && x.slot === m.slot);
  let p = $('#zoomp');
  const fresh = !p || p.dataset.key !== key || p.classList.contains('closing');
  if (!p || p.classList.contains('closing')) { p?.remove(); p = document.createElement('div'); p.id = 'zoomp'; p.className = 'zoomp'; b.append(p); }
  p.dataset.key = key;
  put(p, `<div class="zhead"><button class="back" data-a="back" aria-label="${t('back')}">${icon('back', 22)}</button>
      <span class="zt">${m ? esc(mealLabel(m)) : t('actRange')}</span>${m && isClosed(key) ? `<span class="lock">${icon('lock', 14)}</span>` : ''}</div>
    ${m ? `<p class="zsub">${m.team.map(p => esc(personName(p))).join(' &amp; ')}${m.hint ? `<span>${esc(tx(m.hint))}</span>` : ''}</p>` : ''}
    ${zfix ? `<p class="pre zpre">${icon('pin', 12)}<span>${esc(tx(zfix))}</span></p>` : ''}
    <ol class="rank zbody">${list.map(s => rankRow(s)).join('')}</ol>`);
  b.classList.add('zoomed');
  if (fresh && !reduced) {
    const from = clipOf(key);
    if (from) p.animate([{ clipPath: from }, { clipPath: 'inset(0px 0px 0px 0px round 16px)' }], { duration: 400, easing: 'cubic-bezier(.2,.8,.2,1)' });
    p.querySelector('.zbody').animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 0, offset: .35 }, { opacity: 1, transform: 'none' }], { duration: 460, easing: 'ease-out' });
    p.querySelectorAll('.zhead, .zsub, .zpre').forEach(e => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 80, fill: 'backwards' }));
  }
}
function closeZoom() {
  const p = $('#zoomp');
  if (!p || p.classList.contains('closing')) return;
  $('#board').classList.remove('zoomed');
  const to = clipOf(p.dataset.key);
  if (!to || reduced) return p.remove();
  p.classList.add('closing');
  p.querySelector('.zbody')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' });
  p.querySelectorAll('.zhead, .zsub, .zpre').forEach(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' }));
  p.animate([{ clipPath: 'inset(0px 0px 0px 0px round 16px)' }, { clipPath: to }], { duration: 320, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).onfinish = () => p.remove();
}

// Maß für die Stärke: das Symbol, das dem Familien-Durchschnitt entspricht.
const measure = s => (s.score >= 1.25 ? 2 : s.score >= .5 ? 1 : s.score >= -.25 ? 0 : -1);
function rankRow(s, extra = '') {
  return `<li class="rk"><span class="meas">${symbolSVG(measure(s), 26)}</span><span class="nm">${esc(s.idea.name)}</span><span class="n">${s.rated < 6 ? s.rated + '/6' : ''}</span>${extra}${S.admin ? delBtn(s.idea) : ''}</li>`;
}
const delBtn = i => `<button class="x" data-a="del" data-v="${i.id}" aria-label="${t('del')}">${icon('close', 14)}</button>`;

function renderWish(el, mealId) {
  const list = L.wishlist(ideas());
  if (!list.length) return put(el, '');
  if (mealId) {
    const plate = !isClosed(mealId);
    return put(el, `<h2>${t('wish')}</h2><ul class="wl">${list.map(i => `<li><span class="nm">${esc(i.name)}</span>
      ${plate ? `<button class="pill mini" data-a="plate" data-v="${i.id}" data-m="${mealId}">${icon('plus', 14)}<span>${t('plate')}</span></button>` : ''}
      ${canDel(i) ? delBtn(i) : ''}</li>`).join('')}</ul>`);
  }
  put(el, `<button class="wish-toggle" data-a="wish" aria-expanded="${!!S.wishOpen}"><span>${t('wish')}</span><span class="n">${list.length}</span>${icon('chevron', 12)}</button>
    ${S.wishOpen ? `<ul class="wl">${list.map(i => `<li><span class="nm">${esc(i.name)}</span>${canDel(i) ? delBtn(i) : ''}</li>`).join('')}</ul>` : ''}`);
}

function renderFab(page) {
  let f = $('#fab');
  if (!f) { f = document.createElement('button'); f.id = 'fab'; f.className = 'pill fab'; f.dataset.a = 'add'; document.body.append(f); }
  f.dataset.where = page;
  put(f, `${icon('plus', 16)}<span>${t('idea')}</span>`);
  f.hidden = page === 'who' || page === 'votes';
}

// ---------- Meine Stimmen ----------
function renderVotes() {
  const my = mine();
  const rated = ideas().filter(i => my[i.id] !== undefined);
  const order = v => (v === 'J' ? 9 : -v);
  const rows = type => rated.filter(i => i.type === type).sort((a, b) => order(my[a.id]) - order(my[b.id]) || a.name.localeCompare(b.name, 'de'));
  const f = free();
  const hand = f ? Array.from({ length: f }, (_, k) => `<span class="jk" style="--k:${k}">${jokerSVG(30)}</span>`).join('') : '<span class="jk ghost"><span></span></span>';
  const row = i => {
    const v = my[i.id];
    const mark = v === 'J' ? `<span class="mini-joker">${jokerSVG(20)}</span>` : symbolSVG(Number(v), 28);
    if (L.frozen(i, S.data.closed)) return `<li class="frozen"><div class="row-main"><span class="nm">${esc(i.name)}</span><span class="mine">${icon('lock', 13)}${mark}</span></div></li>`;
    const open = S.open === i.id;
    return `<li${open ? ' class="open"' : ''}><button class="row-main" data-a="row" data-v="${i.id}" aria-expanded="${open}"><span class="nm">${esc(i.name)}</span><span class="mine">${mark}${icon('chevron', 12)}</span></button>
      <div class="fold"><div>${open ? `<div class="row-edit">
        <div class="scale">${[-1, 0, 1, 2].map(x => `<button class="rb${v !== 'J' && Number(v) === x ? ' pick' : ''}" data-a="change" data-v="${x}" data-id="${i.id}">${sym(x, 34)}<small>${t('v' + x)}</small></button>`).join('')}
        <button class="rb${v === 'J' ? ' pick' : ''}${v !== 'J' && !f ? ' off' : ''}" data-a="change" data-v="J" data-id="${i.id}"><span class="ic">${jokerSVG(26)}</span><small>${t('vJ')}</small></button></div>
        <button class="link" data-a="retract" data-v="${i.id}">${icon('undo', 16)}${t('retract')}</button>
        ${S.ask === i.id ? `<div class="note">${t('vetoInfo')}<button class="pill" data-a="vetoGo" data-v="${i.id}">${t('play')}</button></div>` : ''}
        ${S.ask === 'none:' + i.id ? `<div class="note">${t('noJoker')}</div>` : ''}</div>` : ''}</div></div></li>`;
  };
  const sec = (type, title) => { const l = rows(type); return l.length ? `<section><h2>${title}</h2><ul class="rows">${l.map(row).join('')}</ul></section>` : ''; };
  put($('#app'), `<main class="sub">
    <header class="bar-top"><button class="back" data-a="back" aria-label="${t('back')}">${icon('back', 22)}</button><h1>${t('votes')}</h1><div class="hand small" aria-label="${f}">${hand}</div></header>
    ${rated.length ? sec('food', t('dishes')) + sec('act', t('acts')) : `<p class="muted">${t('none')}</p>`}
  </main>`);
}

// ---------- Küche ----------
function renderKitchen(sel) {
  const ms = myMeals();
  const m = ms.find(x => x.id === sel) || ms[0];
  S.kmeal = m.id;
  const closed = isClosed(m.id);
  const list = L.mealRanking(m.id, ideas(), V(), PERSON_IDS);
  const my = V();
  const tabs = ms.length > 1 ? `<nav class="tabs" role="tablist">${ms.map(x => `<button role="tab" class="tab${x === m ? ' on' : ''}" data-a="tab" data-v="${x.id}" aria-selected="${x === m}">${isClosed(x.id) ? icon('lock', 12) : ''}${esc(mealLabel(x))}</button>`).join('')}</nav>` : '';
  const row = s => {
    const id = s.idea.id, open = S.kopen === id;
    const who = open ? `<div class="who-rated">${PERSONS.map(p => `<span class="chip${my[p.id]?.[id] !== undefined ? '' : ' todo'}">${esc(p.name)}</span>`).join('')}</div>` : '';
    return `<li class="rk kr${open ? ' open' : ''}"><button class="rk-main" data-a="krow" data-v="${id}" aria-expanded="${open}"><span class="meas">${symbolSVG(measure(s), 26)}</span><span class="nm">${esc(s.idea.name)}</span><span class="n">${s.rated < 6 ? s.rated + '/6' : ''}</span>${icon('chevron', 12)}</button>
      ${closed ? '' : `<button class="round" data-a="unplate" data-v="${id}" data-m="${m.id}" aria-label="${t('offPlate')}">−</button>`}${S.admin ? delBtn(s.idea) : ''}${who}</li>`;
  };
  put($('#app'), `<main class="sub">
    <header class="bar-top"><button class="back" data-a="back" aria-label="${t('back')}">${icon('back', 22)}</button><h1>${t('kitchen')}</h1></header>
    ${tabs}
    <section class="plate${closed ? ' closed' : ''}">
      ${ms.length > 1 ? '' : `<div class="plate-head">${icon(closed ? 'lock' : 'plate', 18)}<span>${esc(mealLabel(m))}</span></div>`}
      ${m.hint ? `<div class="plate-hint">${esc(tx(m.hint))}</div>` : ''}
      ${list.length ? `<ol class="rank">${list.map(row).join('')}</ol>` : `<p class="muted empty">${t('empty')}</p>`}
      <button class="pill ${closed ? '' : 'ghost'}" data-a="closeMeal" data-v="${m.id}">${icon('lock', 15)}${closed ? t('open') : t('close')}</button>
    </section>
    <section id="kwish" class="wish k"></section>
  </main>`);
  renderWish($('#kwish'), m.id);
}

// ---------- + Idee ----------
function openAdd(where) {
  const km = where === 'kitchen' && S.kmeal && !isClosed(S.kmeal) ? S.kmeal : null;
  S.add = { type: where === 'kitchen' ? 'food' : null, dest: km || 'wish', name: '' };
  history.pushState({ sheet: 1, d: depth }, '');
  renderSheet(true);
  setTimeout(() => $('#addName')?.focus(), reduced ? 0 : 150);
}
function renderSheet(first) {
  const el = $('#sheet');
  if (!S.add) { el.innerHTML = ''; el.hidden = true; $('#fab')?.focus({ preventScroll: true }); return; }
  el.hidden = false;
  const a = S.add;
  const team = mealsOf(S.me).filter(m => !isClosed(m.id));
  const dests = a.type === 'food' && team.length
    ? `<div class="choice">${[['wish', t('wish'), ''], ...team.map(m => [m.id, mealLabel(m), icon('plate', 15)])].map(([v, l, ic]) => `<button type="button" class="opt${a.dest === v ? ' on' : ''}" data-a="dest" data-v="${v}" aria-pressed="${a.dest === v}">${ic}${esc(l)}</button>`).join('')}</div>` : '';
  const types = `<div class="choice">${[['food', 'plate'], ['act', 'straw']].map(([v, ic]) => `<button type="button" class="opt${a.type === v ? ' on' : ''}" data-a="type" data-v="${v}" aria-pressed="${a.type === v}">${icon(ic, 16)}${t(v)}</button>`).join('')}</div>`;
  if (first) {
    el.innerHTML = `<div class="scrim" data-a="closeAdd"></div><form class="sheet" id="addForm" autocomplete="off" role="dialog" aria-modal="true">
      <input class="field" id="addName" maxlength="60" placeholder="${t('namePh')}" aria-label="${t('idea')}" enterkeyhint="done">
      <div class="similar" id="similar" aria-live="polite"></div><div id="addOpts"></div>
      <button class="pill wide" id="addGo" type="submit">${t('add')}</button></form>`;
  }
  $('#addOpts').innerHTML = types + dests;
  const sim = L.similar(a.name, ideas());
  $('#similar').innerHTML = sim.length ? `${t('exists')} ${sim.map(i => `<b>${esc(i.name)}</b>`).join(', ')}` : '';
  $('#addGo').disabled = !(a.name.trim() && a.type);
}
function saveAdd() {
  const a = S.add; const name = a.name.trim().slice(0, 60);
  if (!name || !a.type) return;
  const meals = a.type === 'food' && a.dest !== 'wish' ? [a.dest] : [];
  const id = db.addIdea({ name, type: a.type, meals, by: S.me });
  S.pop = id;
  history.back();
  setTimeout(() => { if (S.pop === id) { S.pop = null; last.delete($('#tree')); render(); } }, 1200);
}

// ---------- Handlungen ----------
function setVote(id, v) {
  const before = mine()[id];
  if (v == null) db.unvote(S.me, id); else db.vote(S.me, id, v);
  undoStack.push(() => (before === undefined ? db.unvote(S.me, id) : db.vote(S.me, id, before)));
}
function rate(id, v, btn) {
  if (S.busy) return;
  S.busy = true; S.ask = null;
  btn?.classList.add('pick');
  const card = $('#stage .vcard');
  setTimeout(() => card?.classList.add('out'), reduced ? 0 : 170);
  setVote(id, v);
  S.pop = id;
  setTimeout(() => { S.busy = false; render(); setTimeout(() => { if (S.pop === id) S.pop = null; }, 900); }, reduced ? 220 : 540);
}
function playVeto(id, fromEl) {
  localStorage.setItem('wn.vetoSeen', '1');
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
    setVote(id, 'J'); S.pop = id;
    setTimeout(() => { S.busy = false; render(); }, 640);
  };
}
function wantVeto(id, el) {
  if (!free()) { S.ask = route().v === 'votes' ? 'none:' + id : (S.ask === 'none' ? null : 'none'); return render(); }
  if (!localStorage.getItem('wn.vetoSeen')) { S.ask = id; return render(); }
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
function del(id) {
  S.hidden.add(id);
  render();
  undoStack.push(() => restore(id));
  showToast(`<span>${t('deleted')}</span><button class="pill mini light" data-a="undoDel" data-v="${id}">${t('undo')}</button>`, 5600,
    () => { if (S.hidden.has(id)) { db.deleteIdea(id); setTimeout(() => S.hidden.delete(id), 3000); } });
}
function restore(id) { if (S.hidden.has(id)) { S.hidden.delete(id); hideToast(); render(); } }
addEventListener('pagehide', () => { if (toastEnd) { const f = toastEnd; toastEnd = null; f(); } });

addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (S.add) return history.back();
    if (S.menu || S.open || S.ask) { S.menu = false; S.open = null; S.ask = null; return render(); }
    if (route().v !== 'home') return back();
  }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest('input, textarea')) {
    const u = undoStack.pop(); if (u) { e.preventDefault(); u(); showToast(`<span>${t('undone')}</span>`, 1800); }
  }
});
document.addEventListener('input', e => { if (e.target.id === 'addName' && S.add) { S.add.name = e.target.value; renderSheet(); } });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'addForm') saveAdd(); });

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b) { if (S.menu && !e.target.closest('.side')) { S.menu = false; render(); } return; }
  const v = b.dataset.v, a = b.dataset.a;
  switch (a) {
    case 'pick': S.pick = v; return renderWho();
    case 'iam': S.me = S.pick; localStorage.setItem('wn.me', S.me); S.pick = null; S.covered = null; current = null; return render();
    case 'lang': setLang(v); current = null; last.delete($('#app')); return render();
    case 'menu': S.menu = !S.menu; return render();
    case 'switch': S.menu = false; S.me = null; localStorage.removeItem('wn.me'); depth = 0; history.replaceState(null, '', location.pathname + location.search); prev = route(); return render();
    case 'go': return nav(v);
    case 'back': return back();
    case 'zoom': return nav('f:' + v);
    case 'rate': return rate(b.dataset.id, Number(v), b);
    case 'veto': return wantVeto(v, b);
    case 'nojoker': S.ask = S.ask === 'none' ? null : 'none'; return render();
    case 'vetoGo': return playVeto(v, $('#stage .jk[data-a="veto"]'));
    case 'del': return del(v);
    case 'undoDel': return restore(v);
    case 'wish': S.wishOpen = !S.wishOpen; return render();
    case 'krow': S.kopen = S.kopen === v ? null : v; return render();
    case 'row': S.open = S.open === v ? null : v; S.ask = null; return render();
    case 'change': {
      const id = b.dataset.id; const cur = mine()[id];
      if (v === 'J') return cur === 'J' ? undefined : wantVeto(id, null);
      S.ask = null; return setVote(id, Number(v));
    }
    case 'retract': S.open = null; S.ask = null; return setVote(v, null);
    case 'tab': return nav('kitchen:' + v, true);
    case 'plate': db.putOnMeal(v, b.dataset.m); undoStack.push(() => db.takeOffMeal(v, b.dataset.m)); return;
    case 'unplate': db.takeOffMeal(v, b.dataset.m); undoStack.push(() => db.putOnMeal(v, b.dataset.m)); return;
    case 'closeMeal': { const c = isClosed(v); db.setClosed(v, !c); undoStack.push(() => db.setClosed(v, c)); return; }
    case 'add': return openAdd(b.dataset.where);
    case 'closeAdd': return history.back();
    case 'type': S.add.type = v; if (v === 'act') S.add.dest = 'wish'; return renderSheet();
    case 'dest': S.add.dest = v; return renderSheet();
  }
});

// ---------- Start ----------
document.body.insertAdjacentHTML('afterbegin', snowHTML(15));
db.setOnError?.(() => showToast(`<span>${t('error')}</span>`, 3500));

const adminCode = location.hash.match(/admin=([a-z0-9]+)/i)?.[1];
if (adminCode) {
  history.replaceState(null, '', location.pathname + location.search);
  prev = route();
  db.claimAdmin(adminCode).then(ok => { S.admin = ok; localStorage.setItem('wn.admin', ok ? '1' : '0'); render(); });
} else if (S.admin) {
  db.checkAdmin().then(ok => { if (!ok) { S.admin = false; localStorage.setItem('wn.admin', '0'); render(); } });
}

let firstData = true;
db.start(d => {
  if (d.error) { console.error(d.error); showToast(`<span>${t('error')}</span>`, 3500); return; }
  S.data = d;
  S.ready = d.ready !== false;
  if (firstData && S.ready) { firstData = false; S.covered = null; }
  render();
});
render();
if (MOCK && qs.has('add')) setTimeout(() => openAdd(qs.get('add')), 300);

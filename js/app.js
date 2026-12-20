// Weihnachtstool 2026: Oberfläche. Struktur: 3_synthese.md, Gestaltung: design/profile.md.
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
  hidden: new Set(),          // gelöscht, Rückgängig läuft noch
  pick: null,                 // Namenswahl: angetippter Name
  menu: false,                // Personen-Menü offen
  ask: null,                  // Veto-Erklärung offen für idea-id
  open: null,                 // Stimmen: aufgeklappte Zeile
  add: null,                  // + Idee: {type, dest}
  busy: false,                // Karte fliegt gerade
  pop: null,                  // Kugel, die einmal pulsiert
  covered: null,              // war das Ergebnis zuletzt verdeckt?
  toast: null,
};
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
const byId = id => S.data.ideas.find(i => i.id === id);

const slotName = s => t(s);
const mealLabel = (m, hint = true) => `${t('date', m.day)} ${slotName(m.slot)}${hint && m.hint ? ' · ' + tx(m.hint) : ''}`;
const forLabel = i => i.type === 'act'
  ? `${icon('straw', 14)}${t('actRange')}`
  : `${icon('plate', 14)}${esc(i.meals.map(id => mealLabel(meal(id))).join(' / '))}`;
const nameSize = n => (n.length <= 22 ? 30 : n.length <= 40 ? 24 : 20);
const bar = s => `<span class="bar"><i style="width:${Math.round(Math.max(0, s.score) / 2 * 100)}%"></i></span>`;
const strength = s => (s.rated < 6 ? 'matt' : 'lit');

// Region nur neu schreiben, wenn sich etwas geändert hat (Animationen laufen weiter).
const last = new WeakMap();
function put(el, html) { if (el && last.get(el) !== html) { last.set(el, html); el.innerHTML = html; } }

// ---------- Navigation (Zoom-Ebenen mit Zurück-Taste des Handys) ----------
let depth = 0;
const route = () => { const [v, a] = decodeURIComponent(location.hash.slice(1)).split(':'); return { v: v || 'home', a }; };
function go(h) { depth++; location.hash = h; }
function back() { if (depth > 0) { depth--; history.back(); } else { history.replaceState(null, '', location.pathname + location.search); render(); } }
let lastV = route().v;
addEventListener('hashchange', () => {
  S.open = null; S.ask = null; S.menu = false; render();
  const v = route().v; if ((v === 'f') !== (lastV === 'f') && (v === 'home' || lastV === 'home')) {} else scrollTo(0, 0);
  lastV = v;
});
addEventListener('popstate', () => { if (S.add && !history.state?.sheet) { S.add = null; renderSheet(); } });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (S.add) history.back(); else if (route().v !== 'home') back(); }
});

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
function render() {
  document.body.classList.toggle('loading', !S.ready);
  if (!S.me) return renderWho();
  const r = route();
  if (r.v === 'votes') return page('votes', renderVotes);
  if (r.v === 'kitchen' && myMeals().length) return page('kitchen', () => renderKitchen(r.a));
  page('home', () => renderHome(r));
}
let current = null;
function page(name, fn) {
  if (current !== name) { current = name; last.delete($('#app')); }
  fn();
}

function renderWho() {
  current = 'who';
  put($('#app'), `<main class="who-page">
    <div class="tree-big">${treeHTML(150)}</div>
    <h1>${t('who')}</h1>
    <div class="names">${PERSONS.map(p => `<button class="opt big${S.pick === p.id ? ' on' : ''}" data-a="pick" data-v="${p.id}">${esc(p.name)}</button>`).join('')}</div>
    ${S.pick ? `<button class="pill primary" data-a="iam">${esc(t('go', personName(S.pick)))}</button>` : '<div class="primary-space"></div>'}
    ${langSwitch()}
  </main>`);
}
const langSwitch = () => `<div class="lang">${['de', 'fr'].map(l => `<button class="${l === lang ? 'on' : ''}" data-a="lang" data-v="${l}">${l.toUpperCase()}</button>`).join('')}</div>`;

function header() {
  const doors = `<button class="pill door" data-a="go" data-v="votes">${icon('votes', 18)}${t('votes')}</button>`
    + (myMeals().length ? `<button class="pill door" data-a="go" data-v="kitchen">${icon('kitchen', 18)}${t('kitchen')}</button>` : '');
  return `<button class="me" data-a="menu" aria-expanded="${S.menu}">${esc(personName(S.me))}${icon('chevron', 14)}</button>
      ${S.menu ? `<div class="menu"><button class="link" data-a="switch">${t('switch')}</button>${langSwitch()}</div>` : ''}
      <nav class="doors">${doors}</nav>`;
}

function renderHome(r) {
  if (!$('#home')) {
    put($('#app'), `<div id="home"><header class="top"><div class="tree-wrap" id="tree"></div><div class="who" id="who"></div></header><section id="stage" class="stage"></section><section id="board" class="board"></section><section id="wish" class="wish"></section></div>`);
  }
  put($('#who'), header());
  put($('#tree'), treeHTML(96));
  const cs = cards();
  const covered = cs.length > 0;
  if (!S.busy) renderStage(cs);
  const reveal = S.covered === true && !covered && S.ready;
  S.covered = S.ready ? covered : null;
  renderBoard(r, covered, reveal);
  renderWish($('#wish'), 'home');
  renderFab('home');
}

function renderStage(cs) {
  const st = $('#stage');
  if (!cs.length) { st.classList.remove('has'); put(st, ''); return; }
  st.classList.add('has');
  const c = cs[0];
  const n = cs.length;
  const fresh = st.querySelector('.vcard')?.dataset.id !== c.id;
  const f = free();
  const hand = f
    ? Array.from({ length: f }, (_, k) => `<button class="jk" data-a="veto" data-v="${c.id}" aria-label="${t('vJ')}" style="--k:${k - (f - 1) / 2}">${jokerSVG(40)}</button>`).join('')
    : `<button class="jk ghost" data-a="nojoker" aria-label="${t('vJ')}"><span></span></button>`;
  const note = S.ask === c.id
    ? `<div class="note">${t('vetoInfo')}<button class="pill" data-a="vetoGo" data-v="${c.id}">${t('play')}</button></div>`
    : S.ask === 'none' ? `<div class="note">${t('noJoker')}<button class="pill door" data-a="go" data-v="votes">${icon('votes', 18)}${t('votes')}</button></div>` : '';
  put(st, `<div class="stack${n > 1 ? ' many' : ''}">
      ${n > 2 ? '<div class="back b2"></div>' : ''}${n > 1 ? '<div class="back b1"></div>' : ''}
      ${n > 1 ? `<span class="count">${t('left', n)}</span>` : ''}
      <article class="vcard${fresh && S.covered ? ' in' : ''}" data-id="${c.id}">
        <div class="for">${forLabel(c)}</div>
        ${canDel(c) ? `<button class="x" data-a="del" data-v="${c.id}" aria-label="${t('del')}">${icon('close', 18)}</button>` : ''}
        <h2 class="name" style="font-size:${nameSize(c.name)}px">${esc(c.name)}</h2>
        <div class="syms">${[-1, 0, 1, 2].map(v => `<button class="sym" data-a="rate" data-v="${v}" data-id="${c.id}" aria-label="${t('v' + v)}" title="${t('v' + v)}">${symbolSVG(v, 40)}</button>`).join('')}</div>
      </article>
    </div>
    <div class="hand">${hand}</div>${note}`);
}

function cellFor(kind, id, covered, i) {
  // kind: 'meal' | 'act'
  const list = kind === 'act' ? L.activityRanking(ideas(), V(), PERSON_IDS) : L.mealRanking(id, ideas(), V(), PERSON_IDS);
  const lock = kind === 'meal' && isClosed(id) ? `<span class="lock">${icon('lock', 13)}</span>` : '';
  const m = kind === 'meal' && meal(id);
  const f = m && FIXED.find(x => x.day === m.day && x.slot === m.slot);
  const pre = f ? `<span class="pre">${icon('pin', 11)}${esc(tx(f))}</span>` : '';
  if (!list.length) return `<div class="cell empty${pre ? ' with-pre' : ''}">${pre}<span>–</span>${lock}</div>`;
  if (covered) return `<div class="cell veil">${pre}<i aria-hidden="true"></i><i aria-hidden="true"></i>${lock}</div>`;
  const s = list[0];
  return `<button class="cell fav ${strength(s)}" style="--i:${i}" data-a="zoom" data-v="${kind === 'act' ? 'act' : id}">
    ${pre}<span class="nm">${esc(s.idea.name)}</span>${bar(s)}${lock}</button>`;
}
function fixedCell(day, slot) {
  const f = FIXED.find(x => x.day === day && x.slot === slot);
  return f ? `<div class="cell fixed">${icon('pin', 12)}<span>${esc(tx(f))}</span></div>` : '<div class="cell empty">–</div>';
}

function renderBoard(r, covered, reveal) {
  const b = $('#board');
  b.classList.toggle('covered', covered);
  const z = r.v === 'f' && !covered ? r.a : null;
  if (z) {
    const m = z === 'act' ? null : meal(z);
    if (z !== 'act' && !m) return back();
    const list = m ? L.mealRanking(z, ideas(), V(), PERSON_IDS) : L.activityRanking(ideas(), V(), PERSON_IDS);
    put(b, `<div class="zoom">
      <button class="zoom-head" data-a="back">${icon('back', 20)}<span>${m ? esc(mealLabel(m)) : t('actRange')}</span>${m && isClosed(z) ? `<span class="lock">${icon('lock', 14)}</span>` : ''}</button>
      <ol class="rank">${list.map(s => rankRow(s)).join('')}</ol></div>`);
    return;
  }
  let i = 0;
  const rows = DAYS.map(d => {
    const noon = MEALS.find(m => m.day === d && m.slot === 'noon');
    const eve = MEALS.find(m => m.day === d && m.slot === 'eve');
    let act = '';
    if (d === 25) act = `<div class="span2">${cellFor('act', null, covered, i++)}</div>`;
    else if (d !== 26) act = fixedCell(d, 'act');
    return `<div class="day">${t('date', d)}</div>
      ${noon ? cellFor('meal', noon.id, covered, i++) : fixedCell(d, 'noon')}
      ${eve ? cellFor('meal', eve.id, covered, i++) : fixedCell(d, 'eve')}
      ${act}`;
  }).join('');
  put(b, `<div class="grid${reveal ? ' reveal' : ''}"><div></div><div class="h">${t('noon')}</div><div class="h">${t('eve')}</div><div class="h">${t('act')}</div>${rows}</div>`);
  if (reveal) {
    $('#tree')?.classList.add('sparkle');
    setTimeout(() => { $('#tree')?.classList.remove('sparkle'); $('#board .grid')?.classList.remove('reveal'); last.delete(b); }, 1300);
  }
}
function rankRow(s, extra = '') {
  return `<li><span class="nm">${esc(s.idea.name)}</span><span class="n">${s.rated < 6 ? s.rated + '/6' : ''}</span>${extra}${S.admin ? delBtn(s.idea) : ''}${bar(s)}</li>`;
}
const delBtn = i => `<button class="x" data-a="del" data-v="${i.id}" aria-label="${t('del')}">${icon('close', 16)}</button>`;

function renderWish(el, where, mealId) {
  const list = L.wishlist(ideas());
  if (!list.length) return put(el, '');
  const open = where === 'kitchen' && mealId && !isClosed(mealId);
  put(el, `<h3>${t('wish')}</h3><ul class="paper">${list.map(i => `<li><span class="nm">${esc(i.name)}</span>
    ${open ? `<button class="pill mini" data-a="plate" data-v="${i.id}" data-m="${mealId}" aria-label="${t('onPlate')}">${icon('plus', 14)}${icon('plate', 16)}</button>` : ''}
    ${canDel(i) ? delBtn(i) : ''}</li>`).join('')}</ul>`);
}

function renderFab(where) {
  let f = $('#fab');
  if (!f) { f = document.createElement('button'); f.id = 'fab'; f.className = 'pill fab'; f.dataset.a = 'add'; document.body.append(f); }
  f.dataset.where = where;
  put(f, `${icon('plus', 18)}${t('idea')}`);
  f.hidden = !S.me || route().v === 'votes';
}

// ---------- Meine Stimmen ----------
function renderVotes() {
  const my = mine();
  const rated = ideas().filter(i => my[i.id] !== undefined);
  const order = v => (v === 'J' ? -9 : -v);
  const rows = type => rated.filter(i => i.type === type).sort((a, b) => order(my[a.id]) - order(my[b.id]) || a.name.localeCompare(b.name, 'de'));
  const f = free();
  const hand = f ? Array.from({ length: f }, (_, k) => `<span class="jk" style="--k:${k - (f - 1) / 2}">${jokerSVG(34)}</span>`).join('') : '<span class="jk ghost"><span></span></span>';
  const row = i => {
    const v = my[i.id];
    const fz = L.frozen(i, S.data.closed);
    const sym = v === 'J' ? `<span class="mini-joker">${jokerSVG(22)}</span>` : symbolSVG(Number(v), 28);
    if (fz) return `<li class="frozen"><div class="row-main"><span class="nm">${esc(i.name)}</span><span class="mine">${icon('lock', 14)}${sym}</span></div></li>`;
    const open = S.open === i.id;
    return `<li${open ? ' class="open"' : ''}><button class="row-main" data-a="row" data-v="${i.id}" aria-expanded="${open}"><span class="nm">${esc(i.name)}</span><span class="mine">${sym}</span></button>
      ${open ? `<div class="row-edit">
        ${[-1, 0, 1, 2].map(x => `<button class="sym${Number(v) === x && v !== 'J' ? ' pick' : ''}" data-a="change" data-v="${x}" data-id="${i.id}" aria-label="${t('v' + x)}">${symbolSVG(x, 32)}</button>`).join('')}
        <button class="jk${v === 'J' ? ' pick' : ''}${v !== 'J' && !f ? ' off' : ''}" data-a="change" data-v="J" data-id="${i.id}" aria-label="${t('vJ')}">${jokerSVG(30)}</button>
        <button class="link" data-a="retract" data-v="${i.id}">${icon('undo', 16)}${t('retract')}</button>
      </div>${S.ask === i.id ? `<div class="note">${t('vetoInfo')}<button class="pill" data-a="vetoGo" data-v="${i.id}">${t('play')}</button></div>` : ''}
      ${S.ask === 'none:' + i.id ? `<div class="note">${t('noJoker')}</div>` : ''}` : ''}</li>`;
  };
  const sec = (type, title) => { const l = rows(type); return l.length ? `<section><h3>${title}</h3><ul class="rows">${l.map(row).join('')}</ul></section>` : ''; };
  put($('#app'), `<main class="sub">
    <header class="bar-top"><button class="iconbtn" data-a="back" aria-label="${t('back')}">${icon('back', 22)}</button><h1>${t('votes')}</h1></header>
    <div class="hand small">${hand}</div>
    ${rated.length ? sec('food', t('dishes')) + sec('act', t('acts')) : `<p class="muted">${t('none')}</p>`}
  </main>`);
  renderFab('votes');
}

// ---------- Küche ----------
function renderKitchen(sel) {
  const ms = myMeals();
  const m = meal(sel) && ms.includes(meal(sel)) ? meal(sel) : ms[0];
  const closed = isClosed(m.id);
  const list = L.mealRanking(m.id, ideas(), V(), PERSON_IDS);
  const tabs = ms.length > 1 ? `<nav class="tabs" role="tablist">${ms.map(x => `<button role="tab" class="tab${x === m ? ' on' : ''}" data-a="tab" data-v="${x.id}" aria-selected="${x === m}">${isClosed(x.id) ? icon('lock', 12) : ''}${esc(t('date', x.day))} ${slotName(x.slot)}</button>`).join('')}</nav>` : '';
  put($('#app'), `<main class="sub">
    <header class="bar-top"><button class="iconbtn" data-a="back" aria-label="${t('back')}">${icon('back', 22)}</button><h1>${t('kitchen')}</h1></header>
    ${tabs}
    <section class="plate${closed ? ' closed' : ''}">
      <div class="plate-head">${icon(closed ? 'lock' : 'plate', 18)}<span>${esc(mealLabel(m))}</span></div>
      ${list.length ? `<ol class="rank">${list.map(s => rankRow(s, closed ? '' : `<button class="pill mini quiet" data-a="unplate" data-v="${s.idea.id}" data-m="${m.id}" aria-label="${t('offPlate')}">−</button>`)).join('')}</ol>` : `<p class="muted">${t('empty')}</p>`}
      <button class="pill ${closed ? '' : 'quiet'} close-btn" data-a="closeMeal" data-v="${m.id}">${icon('lock', 16)}${closed ? t('open') : t('close')}</button>
    </section>
    <section id="kwish" class="wish"></section>
  </main>`);
  renderWish($('#kwish'), 'kitchen', m.id);
  S.kmeal = m.id;
  renderFab('kitchen');
}

// ---------- + Idee ----------
function openAdd(where) {
  const kitchenMeal = where === 'kitchen' && S.kmeal && !isClosed(S.kmeal) ? S.kmeal : null;
  S.add = { type: where === 'kitchen' ? 'food' : null, dest: kitchenMeal || 'wish', name: '' };
  history.pushState({ sheet: 1 }, '');
  renderSheet(true);
  setTimeout(() => $('#addName')?.focus(), reduced ? 0 : 120);
}
function renderSheet(first) {
  const el = $('#sheet');
  if (!S.add) { el.innerHTML = ''; el.hidden = true; return; }
  el.hidden = false;
  const a = S.add;
  const teamMeals = mealsOf(S.me).filter(m => !isClosed(m.id));
  const dests = a.type === 'food' && teamMeals.length
    ? `<div class="choice">${[['wish', t('wish')], ...teamMeals.map(m => [m.id, mealLabel(m, false)])].map(([v, l]) => `<button type="button" class="opt${a.dest === v ? ' on' : ''}" data-a="dest" data-v="${v}">${v === 'wish' ? '' : icon('plate', 16)}${esc(l)}</button>`).join('')}</div>` : '';
  const types = `<div class="choice">${[['food', 'plate'], ['act', 'straw']].map(([v, ic]) => `<button type="button" class="opt${a.type === v ? ' on' : ''}" data-a="type" data-v="${v}">${icon(ic, 16)}${t(v)}</button>`).join('')}</div>`;
  if (first) {
    el.innerHTML = `<div class="scrim" data-a="closeAdd"></div><form class="sheet" id="addForm" autocomplete="off">
      <input class="field" id="addName" maxlength="60" placeholder="${t('namePh')}" enterkeyhint="done">
      <div class="similar" id="similar"></div><div id="addOpts"></div>
      <button class="pill primary" id="addGo" type="submit">${t('add')}</button></form>`;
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
function rate(id, v, btn) {
  if (S.busy) return;
  S.busy = true; S.ask = null;
  btn?.classList.add('pick');
  const card = $('#stage .vcard');
  setTimeout(() => card?.classList.add('out'), reduced ? 0 : 160);
  db.vote(S.me, id, v);
  S.pop = id;
  setTimeout(() => { S.busy = false; render(); setTimeout(() => { if (S.pop === id) S.pop = null; }, 900); }, reduced ? 220 : 520);
}
function playVeto(id, fromEl) {
  localStorage.setItem('wn.vetoSeen', '1');
  S.ask = null;
  const card = $('#stage .vcard');
  if (route().v !== 'home' || !card || !fromEl) { db.vote(S.me, id, 'J'); render(); return; }
  S.busy = true;
  const a = fromEl.getBoundingClientRect(), c = card.getBoundingClientRect();
  const fly = fromEl.cloneNode(true); fly.className = 'jk flying';
  Object.assign(fly.style, { left: a.left + 'px', top: a.top + 'px' });
  document.body.append(fly); fromEl.style.visibility = 'hidden';
  const dx = c.right - 40 - a.left, dy = c.top - 6 - a.top;
  const anim = reduced ? fly.animate([{ opacity: 1 }, { opacity: 0 }], 150)
    : fly.animate([{ transform: 'none' }, { transform: `translate(${dx * .5}px, ${dy - 60}px) rotate(-12deg) scale(1.1)`, offset: .55 }, { transform: `translate(${dx}px, ${dy}px) rotate(10deg) scale(.8)` }], { duration: 480, easing: 'cubic-bezier(.3,.7,.4,1)' });
  anim.onfinish = () => {
    fly.remove();
    card.insertAdjacentHTML('beforeend', stampHTML());
    setTimeout(() => card.classList.add('out'), 260);
    db.vote(S.me, id, 'J'); S.pop = id;
    setTimeout(() => { S.busy = false; render(); }, 620);
  };
}
function wantVeto(id, el) {
  if (!free()) { S.ask = route().v === 'votes' ? 'none:' + id : 'none'; return render(); }
  if (!localStorage.getItem('wn.vetoSeen')) { S.ask = id; return render(); }
  playVeto(id, el);
}

let toastTimer;
function showToast(html, ms = 5000, onEnd) {
  const el = $('#toast');
  clearTimeout(toastTimer);
  if (S.toast?.onEnd) S.toast.onEnd();
  S.toast = { onEnd };
  el.innerHTML = html; el.hidden = false;
  toastTimer = setTimeout(() => { el.hidden = true; const f = S.toast?.onEnd; S.toast = null; f?.(); }, ms);
}
function del(id) {
  S.hidden.add(id);
  render();
  showToast(`${t('deleted')}<button class="pill mini" data-a="undoDel" data-v="${id}">${icon('undo', 14)}${t('undo')}</button>`, 5000,
    () => { if (S.hidden.has(id)) { db.deleteIdea(id); setTimeout(() => S.hidden.delete(id), 3000); } });
}
addEventListener('pagehide', () => { if (S.toast?.onEnd) { S.toast.onEnd(); S.toast = null; } });

document.addEventListener('input', e => {
  if (e.target.id === 'addName' && S.add) { S.add.name = e.target.value; renderSheet(); }
});
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'addForm') saveAdd(); });

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b) { if (S.menu && !e.target.closest('.who')) { S.menu = false; render(); } return; }
  const v = b.dataset.v, a = b.dataset.a;
  switch (a) {
    case 'pick': S.pick = v; return renderWho();
    case 'iam': S.me = S.pick; localStorage.setItem('wn.me', S.me); S.pick = null; S.covered = null; return render();
    case 'lang': setLang(v); last.delete($('#app')); current = null; return render();
    case 'menu': S.menu = !S.menu; return render();
    case 'switch': S.menu = false; S.me = null; S.pick = null; localStorage.removeItem('wn.me'); history.replaceState(null, '', location.pathname + location.search); depth = 0; current = null; return render();
    case 'go': return go(v);
    case 'back': return back();
    case 'zoom': {
      const r = b.getBoundingClientRect(), p = $('#board').getBoundingClientRect();
      $('#board').style.setProperty('--ox', `${r.left - p.left + r.width / 2}px`);
      $('#board').style.setProperty('--oy', `${r.top - p.top + r.height / 2}px`);
      return go('f:' + v);
    }
    case 'rate': return rate(b.dataset.id, Number(v), b);
    case 'veto': return wantVeto(v, b);
    case 'nojoker': S.ask = S.ask === 'none' ? null : 'none'; return render();
    case 'vetoGo': return playVeto(v, $(`#stage .jk[data-a="veto"]`));
    case 'del': return del(v);
    case 'undoDel': S.hidden.delete(v); S.toast = null; clearTimeout(toastTimer); $('#toast').hidden = true; return render();
    case 'row': S.open = S.open === v ? null : v; S.ask = null; return render();
    case 'change': {
      const id = b.dataset.id; const cur = mine()[id];
      if (v === 'J') { if (cur !== 'J') return wantVeto(id, null); return; }
      S.ask = null; db.vote(S.me, id, Number(v)); return;
    }
    case 'retract': S.open = null; S.ask = null; db.unvote(S.me, v); return;
    case 'tab': history.replaceState(null, '', '#kitchen:' + v); return render();
    case 'plate': return db.putOnMeal(v, b.dataset.m);
    case 'unplate': return db.takeOffMeal(v, b.dataset.m);
    case 'closeMeal': {
      const plate = b.closest('.plate'); plate?.classList.add('band');
      return db.setClosed(v, !isClosed(v));
    }
    case 'add': return openAdd(b.dataset.where);
    case 'closeAdd': return history.back();
    case 'type': S.add.type = v; if (v === 'act') S.add.dest = 'wish'; return renderSheet();
    case 'dest': S.add.dest = v; return renderSheet();
  }
});

// ---------- Start ----------
document.body.insertAdjacentHTML('afterbegin', snowHTML(15));
db.setOnError?.(() => showToast(t('error'), 4000));

const adminCode = location.hash.match(/admin=([a-z0-9]+)/i)?.[1];
if (adminCode) {
  history.replaceState(null, '', location.pathname + location.search);
  db.claimAdmin(adminCode).then(ok => { S.admin = ok; localStorage.setItem('wn.admin', ok ? '1' : '0'); render(); });
} else if (S.admin) {
  db.checkAdmin().then(ok => { if (!ok) { S.admin = false; localStorage.setItem('wn.admin', '0'); render(); } });
}

let firstData = true;
db.start(d => {
  if (d.error) { console.error(d.error); showToast(t('error'), 6000); return; }
  S.data = d;
  S.ready = d.ready !== false;
  if (firstData && S.ready) { firstData = false; S.covered = null; }
  render();
});
render();
if (MOCK && qs.has('add')) setTimeout(() => openAdd(qs.get('add')), 300);

// Puts the island, its names and its past on one sheet.

import { raise, ROCKS } from './terrain.js';
import { survey } from './features.js';
import { live } from './history.js';
import { IslandMap } from './map.js';
import { Timeline, chip } from './timeline.js';
import { Core, speaker } from './core.js';
import { h } from './dom.js';
import { INK, SERIF, css, washOf } from './ink.js';
import { CONCEPTS, gloss } from './language.js';
import { ipa, plain } from './phon.js';
import { say } from './voice.js';
import { ago, facts, finds, meaning, nameAt, tell, KIND } from './story.js';

const $ = id => document.getElementById(id);
const FIRST = '82';
const MODES = [['names', 'Names'], ['meanings', 'Meanings'], ['rocks', 'Rocks'], ['words', 'Words']];
const WORDS = ['hill', 'river', 'water', 'lake', 'island', 'head', 'stone', 'wolf', 'horse', 'raven', 'salmon', 'oak', 'black', 'white', 'red', 'old', 'big', 'king', 'fire', 'moon', 'snow', 'three'];
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const app = { seed: null, world: null, picked: null, mode: 'names', word: 'water', run: 0, core: null };
let map, time;
/** Says a stage of a name, lighting its button while it speaks. */
const speak = window.AudioContext || window.webkitAudioContext ? (form, button) => { button.classList.add('on'); try { say(form, () => button.classList.remove('on')); } catch { button.classList.remove('on'); } } : null;

// ---- colour ---------------------------------------------------------------------------------
const theme = () => { const t = document.documentElement.dataset.theme; return t === 'dark' || t === 'light' ? t : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; };
function paintTheme() {
  const t = theme(), pal = INK[t], st = document.documentElement.style;
  pal.peoples.forEach((c, i) => { st.setProperty('--c' + i, c); st.setProperty('--w' + i, css(washOf(pal, i))); st.setProperty('--i' + i, pal.names[i]); });
  if (map && map.theme !== t) { map.theme = t; if (app.world) { map.draw(); if (app.mode === 'rocks' && app.picked === null) panel(); } }
}

// ---- making an island ----------------------------------------------------------------------------
const clean = x => String(x ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
const wait = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 60); });

async function open(seed, then = {}) {
  const run = ++app.run; seed = clean(seed) || FIRST; app.seed = seed;
  if (then.push) try { history.pushState(null, '', '#' + seed); } catch { /* not everywhere */ }
  app.picked = null; app.world = null;
  time.stop(); $('app').classList.add('rising'); $('app').classList.remove('reading'); $('island').textContent = ''; $('panel').replaceChildren(); $('status').textContent = 'The ground is rising';
  map.picked = []; map.hover = null; map.world = null;
  const it = raise(seed); let step = it.next(), n = 0;
  for (; !step.done; step = it.next()) {
    if (step.value.label === 'wearing') $('status').textContent = 'Rain is cutting the valleys';
    if (n++ === 0) { map.resize(); map.view = { x: 160, y: 117, k: Math.min(map.w / 320, map.h / 234) }; }
    map.sketch(step.value, 320, 234); await wait(); if (run !== app.run) return;
  }
  $('status').textContent = 'People are landing'; await wait(); if (run !== app.run) return;
  const world = live(survey(step.value));
  app.world = world; app.land = world.features.find(f => f.kind === 'land'); app.finds = finds(world);
  $('island').textContent = title(app.land); $('island').dataset.p = String(world.current(app.land).lang.index); document.title = `${title(app.land)}, sheet ${seed}`;
  $('map').setAttribute('aria-label', `Map of ${title(app.land)}. Every name on it is also listed under “Every name”.`);
  $('status').textContent = ''; $('app').classList.remove('rising');
  await fonts; if (run !== app.run) return;
  frame(); map.year = then.year || 0; map.setWorld(world); time.setWorld(world); setMode(then.mode || app.mode, true);
  if (then.pick !== undefined && world.features[then.pick] && world.current(world.features[then.pick])) pick(then.pick, { move: true }); else { panel(); address(); }
  if (then.year) { time.set(then.year, true); } else if (then.play && !still() && app.picked === null) time.start(9000);
}
const title = f => app.world.current(f)?.official?.text || '';
const fonts = Promise.race([Promise.all(['400 16px "Gentium Plus"', 'italic 400 16px "Gentium Plus"', '700 16px "Gentium Plus"', '400 16px "Alegreya Sans"', '500 16px "Alegreya Sans"'].map(f => document.fonts.load(f, 'aʃēθŋˈ'))).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);

// The title and buttons sit on the sea where they can; lettering keeps out from under them.
function frame() {
  const box = $('sheet').getBoundingClientRect(), small = innerWidth <= 860, reading = $('app').classList.contains('reading');
  map.pad = small ? { l: 0, r: 0, t: reading ? 26 : innerWidth <= 600 ? 84 : 52, b: 26 } : { l: 0, r: 24, t: 50, b: 26 };
  map.mask = ['island', 'modes', 'zoom', 'wordpick'].map(i => $(i)).filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [r.left - box.left - 6, r.top - box.top - 4, r.right - box.left + 6, r.bottom - box.top + 4]; });
}

// ---- choosing ----------------------------------------------------------------------------------------
function pick(id, { move = false, focus = false } = {}) {
  if (!app.world) return; const w = app.world;
  if (id !== null && !w.current(w.features[id])) return;
  app.picked = id; map.picked = id === null ? [] : [id];
  if (id !== null) { time.stop(); if (move && !nameAt(w.features[id], map.year)) time.set(0, true); if (app.mode === 'words' || app.mode === 'rocks') setMode('names', true); }
  const was = $('app').classList.contains('reading'); $('app').classList.toggle('reading', id !== null);
  time.mark(id === null ? [] : w.current(w.features[id]).events);
  panel(); address(); if (was !== (id !== null) && innerWidth <= 860) { frame(); map.resize(); }
  if (id !== null && (move || innerWidth <= 860)) map.show([id]); else map.draw();
  $('panel').scrollTop = 0; if (focus) $('panel').querySelector('h2')?.focus({ preventScroll: true });
}
function setMode(m, quiet) {
  app.mode = m; for (const b of $('modes').children) { const on = b.dataset.mode === m; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }
  $('wordpick').hidden = m !== 'words'; map.mode = m; map.word = app.word;
  if (!quiet) { if (app.picked !== null && (m === 'words' || m === 'rocks')) { pick(null); } else if (app.picked === null) panel(); }
  frame(); map.draw();
}
const address = () => { const a = `#${app.seed}${app.picked === null ? '' : '-' + app.picked}`; if (location.hash !== a) { try { history.replaceState(null, '', a); } catch { /* not everywhere */ } } };
const read = () => { const m = /^#([a-z0-9]+)(?:-(\d+))?$/i.exec(location.hash); return m ? { seed: clean(m[1]), pick: m[2] === undefined ? undefined : +m[2] } : null; };

// ---- the panel -----------------------------------------------------------------------------------------------
const link = f => h('button.go', { type: 'button', 'data-p': String(app.world.current(f).lang.index), onclick: () => pick(f.id, { move: true, focus: true }), onmouseenter: () => hover(f.id), onmouseleave: () => hover(null) }, title(f));
const hover = id => { if (map.hover !== id) { map.hover = id; map.draw(); } };
const parts = ps => ps.map(p => typeof p === 'string' ? p : p.f ? link(p.f) : p.ipa ? h('span.ipa', `/${p.ipa}/`) : h('span.w', { 'data-p': String(p.lang.index) }, p.word));

function panel() {
  const w = app.world, el = $('panel'); app.core?.drop(); app.core = null; if (!w) return;
  if (app.picked !== null) el.replaceChildren(...card(w.features[app.picked]));
  else if (app.mode === 'words') el.replaceChildren(...words());
  else if (app.mode === 'rocks') el.replaceChildren(...rocks());
  else el.replaceChildren(...overview());
}

function overview() {
  const w = app.world, T = title(app.land), n = w.parishes.length;
  const seed = h('input', { type: 'text', id: 'seed', value: app.seed, maxlength: '20', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', inputmode: 'text' });
  return [
    h('p.lede', `Nobody drew ${T}. Uplift and rain shaped the ground, then ${['no', 'one', 'two', 'three', 'four'][w.langs.length]} peoples landed, named what they saw, and went on talking for three thousand years while the names wore down.`),
    h('p.quiet', 'Pick a name to drill through it. The island is invented; the ways its words change are not.'),
    h('form.another', { onsubmit: e => { e.preventDefault(); const v = clean(seed.value); if (v && v !== app.seed) open(v, { play: true, push: true }); } },
      h('button.solid', { type: 'button', id: 'another', onclick: () => open(String(1 + Math.floor(Math.random() * 9999)), { play: true, push: true }) }, 'Make another island'), h('label', { for: 'seed' }, 'or sheet', seed)),
    h('h3', 'Worth a look'),
    h('ul.finds', app.finds.map(f => h('li', h('b', f.title), h('span', parts(f.text))))),
    h('h3', 'Who spoke here'),
    h('ul.peoples', w.langs.map(L => {
      const now = w.state.filter(x => x?.lang === L).length;
      return h('li', chip(L.index), h('div', h('b', L.name), ` landed ${ago(L.arrives, 50)}${L.cousinOf ? `, and were cousins of the ${L.cousinOf.name}` : ''}. `, h('span.quiet', now ? `Spoken in ${now} of ${n} districts today.` : 'Nobody speaks it now, but the names do.')));
    })),
    ...index(),
  ];
}

function index() {
  const w = app.world, all = w.features.filter(f => w.current(f)?.official).map(f => ({ f, t: title(f), m: meaning(w.current(f), w) })).sort((a, b) => a.t.localeCompare(b.t, 'en'));
  const strip = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), list = h('ul'), none = h('p.quiet', { hidden: true }, 'No name or meaning matches.');
  const rows = all.map(x => ({ key: strip(`${x.t} ${x.m} ${KIND[x.f.kind]}`), el: h('li', h('button', { type: 'button', onclick: () => pick(x.f.id, { move: true, focus: true }), onmouseenter: () => hover(x.f.id), onmouseleave: () => hover(null) }, h('b', x.t), h('span.quiet', x.m))) }));
  list.append(...rows.map(r => r.el));
  const box = h('input', { type: 'search', id: 'find', 'aria-label': 'Find a name or a meaning', placeholder: 'Find a name or a meaning', autocomplete: 'off', oninput: () => { const q = strip(box.value.trim()); let k = 0; for (const r of rows) { r.el.hidden = !r.key.includes(q); k += !r.el.hidden; } none.hidden = k > 0; } });
  return [h('h3', 'Every name'), h('div.index', box, list, none)];
}

function card(f) {
  const w = app.world, name = w.current(f);
  app.core = new Core(f, w, { onSay: speak, year: map.year, onYear: y => { time.stop(); time.set(y, true); } });
  const b = speak ? h('button.say', { type: 'button', 'aria-label': 'Hear it as said today', onclick: () => speak(name.form, b) }, speaker()) : null;
  return [
    h('button.back', { type: 'button', onclick: () => pick(null) }, `All of ${title(app.land)}`),
    h('div.head', h('h2', { tabindex: '-1' }, title(f)), b),
    h('p.means', `“${meaning(name, w)}”`),
    h('p.under', h('span.ipa', `/${ipa(name.form)}/`), ` ${facts(f, w)}.`),
    h('p.story', tell(f, w).flatMap(s => [...parts(s), ' '])),
    h('h3', 'The core'), h('p.quiet', { style: 'font-size:16px' }, 'Newest at the top. Follow a thread down to see what a letter used to be; a capped thread is a sound that was lost.'),
    app.core.el,
  ];
}

function words() {
  const w = app.world, by = new Map();
  for (const p of w.parishes) { const e = map.dialectAt(p.id, map.year); if (!e) continue; const form = e.dialect.say(app.word), k = e.lang.index + plain(form), g = by.get(k) || by.set(k, { lang: e.lang, ipa: ipa(form), n: 0 }).get(k); g.n++; }
  const kin = w.langs.flatMap(B => B.cousinOf && B.ancestral[app.word] === B.cousinOf.ancestral[app.word] ? [[B.cousinOf, B]] : []);
  const langs = w.langs.map(L => [L, [...by.values()].filter(g => g.lang === L).sort((a, b) => b.n - a.n)]).filter(x => x[1].length);
  return [
    h('h2', { tabindex: '-1' }, `“${gloss(app.word)}”, ${by.size === 1 ? 'one way' : `${by.size} ways`}`),
    h('p.lede', { style: 'margin-top:10px' }, 'Each district’s own word, in phonetic spelling. A line on the map parts neighbours who speak one language but say it differently. The heavier the line, the further apart they are.'),
    h('p.quiet', 'New ways of speaking start in one town and travel along the easy roads, so the lines tend to settle on hills and water. Drag through time to watch them move.'),
    ...kin.map(([A, B]) => h('p', `The ${A.name} and the ${B.name} started from one word, `, h('span.ipa', `*${ipa(A.ancestral[app.word], false)}`), `. They had parted long before either landed.`)),
    ...langs.flatMap(([L, g]) => [h('h3', chip(L.index), ' ', L.name), h('ul.ways', g.map(x => h('li', h('span.ipa', `/${x.ipa}/`), h('span', x.n === 1 ? '1 district' : `${x.n} districts`))))]),
  ];
}

function rocks() {
  const w = app.world, pal = INK[theme()], { rock, rockIds, sea } = w.land, count = new Map(); let all = 0;
  for (let k = 0; k < rock.length; k++) if (!sea[k]) { count.set(rockIds[rock[k]], (count.get(rockIds[rock[k]]) || 0) + 1); all++; }
  const list = [...count].sort((a, b) => b[1] - a[1]);
  return [
    h('h2', { tabindex: '-1' }, 'Under the names'),
    h('p.lede', { style: 'margin-top:10px' }, 'Hard rock stands up as hills; soft rock washes out into valleys and bays. The beds were tilted and folded before the rain began.'),
    h('p.quiet', 'It matters to the names. Colours in them come from the ground, so a “red” hill is on red stone and a “white” one is on chalk.'),
    h('ul.rocks', { style: 'margin-top:14px' }, list.map(([r, n]) => h('li', h('i.sw', { style: { background: css(wash(pal, r)) } }), h('span', ROCKS[r].name[0].toUpperCase() + ROCKS[r].name.slice(1), h('span.quiet', `, ${Math.max(1, Math.round(n / all * 100))}% of the land, ${hard(ROCKS[r].k)}`))))),
  ];
}
const wash = (pal, r) => [1, 3, 5].map(i => parseInt(pal.rocks[r].slice(i, i + 2), 16)).map((v, i) => v + (pal.washTo[i] - v) * pal.wash * 0.5);
const hard = k => k < 0.7 ? 'hard' : k < 1.2 ? 'middling' : 'soft';

// ---- start ----------------------------------------------------------------------------------------------------------
function start(kept) {
  map = new IslandMap($('map'), { onPick: id => { hold(); if (app.mode === 'words') return; if (id !== null || app.picked !== null) pick(id); } });
  time = new Timeline($('time'), { onHold: hold, onYear: y => { map.year = y; app.core?.mark(y); if (app.mode === 'words' && app.picked === null) later(); map.draw(); } });
  map.theme = theme(); paintTheme(); map.resize();
  $('modes').append(...MODES.map(([id, t]) => h('button', { type: 'button', role: 'radio', 'data-mode': id, 'aria-checked': String(id === app.mode), tabindex: id === app.mode ? '0' : '-1', onclick: () => setMode(id) }, t)));
  $('modes').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (MODES.findIndex(m => m[0] === app.mode) + d + MODES.length) % MODES.length; setMode(MODES[i][0]); $('modes').children[i].focus(); });
  $('word').append(...WORDS.filter(w => CONCEPTS[w]).sort((a, b) => gloss(a).localeCompare(gloss(b))).map(w => h('option', { value: w, selected: w === app.word }, gloss(w))));
  $('word').addEventListener('change', () => { app.word = $('word').value; setMode('words'); });
  $('zin').onclick = () => map.zoomBy(1.5); $('zout').onclick = () => map.zoomBy(1 / 1.5); $('zfit').onclick = () => map.fit();
  $('island').onclick = () => app.world && pick(app.land.id, { move: true, focus: true });
  addEventListener('keydown', e => { if (e.key === 'Escape' && app.picked !== null) pick(null); });
  addEventListener('hashchange', () => { const r = read(); if (!r) return; if (r.seed !== app.seed) open(r.seed, { pick: r.pick, play: true }); else if (app.world && (r.pick ?? null) !== app.picked) pick(r.pick ?? null, { move: true }); });
  new ResizeObserver(() => { frame(); map.resize(); if (app.world) { if (app.picked !== null && !map.touched) map.show([app.picked]); map.draw(); } }).observe($('sheet'));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintTheme);
  new MutationObserver(paintTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const at = read() || {}; if (kept.mode) app.mode = kept.mode; if (kept.word) app.word = $('word').value = kept.word;
  open(kept.seed || at.seed || FIRST, { pick: kept.picked ?? at.pick, year: kept.year, mode: app.mode, play: !kept.seed });
}
let queued = 0; const later = () => { if (!queued) queued = setTimeout(() => { queued = 0; if (app.mode === 'words' && app.picked === null) panel(); }, 120); };
/** Touching anything stops the opening run through history. */
function hold() { if (time.playing) { time.stop(); } }

window.claude?.hot?.snapshot?.(() => ({ seed: app.seed, picked: app.picked ?? undefined, mode: app.mode, word: app.word, year: map?.year || 0 }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
window.pendle = { app, get map() { return map; }, get time() { return time; }, pick, open, setMode };
export { SERIF };

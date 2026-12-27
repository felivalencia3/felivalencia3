// A core drilled through one name. Today's form is at the top; every row down is older.
// Each sound is a thread, and where a thread stops, that sound was lost.

import { h, s, hatches } from './dom.js';
import { SERIF } from './ink.js';
import { letters, spell } from './spell.js';
import { ipa } from './phon.js';
import { gloss } from './language.js';
import { ago, headline, meaning, base } from './story.js';

const ctx = document.createElement('canvas').getContext('2d');
const LIFT = 31, WIDTH = 236;
let uid = 0;

/** Letter positions for one state of the name. */
function layout(ls) {
  let size = 23;
  const measure = () => { ctx.font = `400 ${size}px ${SERIF}`; const w = ls.map(l => l.text ? ctx.measureText(l.text).width + (l.text === ' ' ? 5 : 3.2) : 0); return [w, w.reduce((a, b) => a + b, 0)]; };
  let [w, total] = measure(); while (total > WIDTH - 22 && size > 12) { size -= 1; [w, total] = measure(); }
  let x = (WIDTH - total) / 2; const out = [];
  ls.forEach((l, i) => { if (l.text) out.push({ ...l, x: x + w[i] / 2, w: w[i] }); x += w[i]; });
  return { size, glyphs: out, at: new Map(out.map(g => [g.id, g])) };
}

export function core(f, world, { onSay, year = 0 } = {}) {
  const name = f.names[f.names.length - 1], rows = [];
  // Keep every event that changed how the name looked or was said.
  const events = name.events.filter((e, i) => i === 0 || e.type !== 'survey' || true);
  events.forEach((e, i) => {
    const ls = e.type === 'survey' ? name.official.letters : letters(e.form, e.lang.spelling);
    rows.push({ e, i, ls, lay: layout(ls), text: ls.map(l => l.text).join('') });
  });
  const el = h('ol.core', { 'aria-label': 'The history of this name, newest first' });
  for (let i = rows.length - 1; i >= 0; i--) el.append(row(rows[i], rows[i - 1], rows[i + 1], name, f, world, onSay));
  mark(el, rows, year);
  const lost = f.names.slice(0, -1).reverse();
  const wrap = h('div.corewrap', el);
  for (const n of lost) {
    const e = n.events[n.events.length - 1];
    wrap.append(gap(), h('div.lost', h('div.cyl', { 'data-p': n.lang.index, style: { width: WIDTH + 'px' } }, h('span', { lang: 'x' }, n.official?.text || spell(e.form, e.lang.spelling))),
      h('p', `“${meaning(n, world)}”. ${n.lang.name}, lost ${ago(n.ended.year)}.`)));
  }
  wrap.rows = rows; wrap.mark = y => mark(el, rows, y);
  return wrap;
}
function mark(el, rows, year) {
  let on = -1; rows.forEach((r, i) => { if (r.e.year <= year) on = i; });
  [...el.children].forEach((li, k) => { const i = rows.length - 1 - k; li.classList.toggle('now', i === on && year < 0); li.classList.toggle('ahead', i > on); });
}
/** An unconformity: where one layer was scraped away before the next was laid. */
const gap = () => s('svg', { class: 'gap', width: WIDTH, height: 14, viewBox: `0 0 ${WIDTH} 14`, 'aria-hidden': 'true' }, s('path', { d: 'M0 7' + Array.from({ length: 12 }, (_, i) => `q${WIDTH / 48} ${i % 2 ? 9 : -9} ${WIDTH / 12} 0`).join('') }));

function row(r, older, newer, name, f, world, onSay) {
  const { e, lay } = r, id = 'h' + (++uid), first = !older, p = e.lang.index;
  const parts = first ? name.morphs.filter(m => !m.label) : name.morphs.filter(m => m.label && m.year === e.year && ['label', 'surveylabel', 'twin'].includes(e.type));
  const H = parts.length ? 74 : 56;
  const changed = g => older && (() => { const o = older.lay.at.get(g.id); return !o || o.text.toLowerCase() !== g.text.toLowerCase(); })();
  const svg = s('svg', { viewBox: `0 0 ${WIDTH} ${H}`, preserveAspectRatio: 'none', width: WIDTH, height: H, class: 'seam', 'aria-hidden': 'true' },
    hatches(id), s('rect', { width: WIDTH, height: H, class: 'fill' }), s('rect', { width: WIDTH, height: H, fill: `url(#${id}${p % 4})` }));
  // Threads: down to the older row, and up from it.
  for (const g of lay.glyphs) {
    const c = name.morphs[g.m]?.lang.index ?? p; if (g.text === ' ') continue;
    if (older) {
      const o = older.lay.at.get(g.id);
      if (o) svg.append(s('path', { d: `M${g.x} ${LIFT + 6}C${g.x} ${H - 6} ${o.x} ${LIFT + 14} ${o.x} ${H}`, class: 'thread', 'data-p': c }));
      else svg.append(s('circle', { cx: g.x, cy: LIFT + 9, r: 2.2, class: 'born', 'data-p': c }));
    }
    if (newer) {
      const n = newer.lay.at.get(g.id);
      if (n) svg.append(s('path', { d: `M${g.x} 0V${LIFT - lay.size * 0.78}`, class: 'thread', 'data-p': c }));
      else svg.append(s('path', { d: `M${g.x} ${LIFT - lay.size * 0.78}V5M${g.x - 4} 5h8`, class: 'thread end', 'data-p': c }));
    }
  }
  for (const g of lay.glyphs) if (g.text !== ' ') svg.append(s('text', { x: g.x, y: LIFT, 'font-size': lay.size, 'text-anchor': 'middle', class: changed(g) ? 'letter new' : 'letter', 'data-p': name.morphs[g.m]?.lang.index ?? p }, g.text));
  // What the pieces meant when they were laid down.
  for (const m of parts) {
    const g = lay.glyphs.filter(g => g.m === m.m && g.text !== ' '); if (!g.length) continue;
    const a = g[0].x - g[0].w / 2 + 1, b = g[g.length - 1].x + g[g.length - 1].w / 2 - 1;
    svg.append(s('path', { d: `M${a} ${LIFT + 9}v4H${b}v-4`, class: 'brace' }), s('text', { x: Math.min(WIDTH - 26, Math.max(26, (a + b) / 2)), y: LIFT + 27, 'text-anchor': 'middle', class: 'gloss' }, m.concept ? gloss(m.concept) : m.said || ''));
  }
  const said = ipa(e.form), law = e.type === 'law' ? e.law : null, showSaid = !older || said !== ipa(older.e.form);
  const note = h('div.note', h('time', e.year > -30 ? 'lately' : ago(e.year)), h('b', headline(e, name, f)), showSaid ? h('span.ipa', `/${said}/`) : null,
    law ? h('div.law', { hidden: true }, h('p', { class: 'eg' }, ...stars(`${law.like[0].toUpperCase()}${law.like.slice(1)}.`)), h('code', law.show)) : null);
  const li = h('li', { 'data-p': p, class: e.type }, h('div.cyl', { 'data-p': p }, svg), note);
  if (onSay) note.append(h('button.say', { type: 'button', 'aria-label': `Hear it as said ${ago(e.year)}`, onclick: ev => { ev.stopPropagation(); onSay(e.form, li); } }, speaker()));
  if (law) {
    const b = note.querySelector('b'), box = note.querySelector('.law'), btn = h('button.why', { type: 'button', 'aria-expanded': 'false', onclick: () => { box.hidden = !box.hidden; btn.setAttribute('aria-expanded', String(!box.hidden)); } }, b.textContent);
    b.replaceWith(btn);
  }
  return li;
}
export const speaker = () => s('svg', { viewBox: '0 0 20 20', width: 18, height: 18, 'aria-hidden': 'true' }, s('path', { d: 'M3 7.5h3.2L10.5 4v12l-4.3-3.5H3z', fill: 'currentColor' }), s('path', { d: 'M13 7.2c1.5 1.5 1.5 4.1 0 5.6M15.3 5c2.8 2.8 2.8 7.2 0 10', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' }));
/** *word* becomes italic. */
export const stars = t => t.split('*').map((x, i) => i % 2 ? h('i', x) : x);
export { base };

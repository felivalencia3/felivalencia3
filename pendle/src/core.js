// A core drilled through one name. Today's form is at the top; every row down is older.
// Each sound is a thread, and where a thread stops, that sound was lost.

import { h, s, hatches } from './dom.js';
import { SERIF } from './ink.js';
import { letters, spell } from './spell.js';
import { ipa } from './phon.js';
import { gloss } from './language.js';
import { ago, headline, meaning } from './story.js';

const ctx = document.createElement('canvas').getContext('2d');
const LIFT = 32;
let uid = 0;

/** Where each letter of one state of the name goes. */
function layout(ls, W) {
  let size = W > 200 ? 24 : 21;
  const measure = () => { ctx.font = `400 ${size}px ${SERIF}`; const w = ls.map(l => l.text ? ctx.measureText(l.text).width + (l.text === ' ' ? 5 : 3.2) : 0); return [w, w.reduce((a, b) => a + b, 0)]; };
  let [w, total] = measure(); while (total > W - 22 && size > 11) { size -= 0.5; [w, total] = measure(); }
  let x = (W - total) / 2; const out = [];
  ls.forEach((l, i) => { if (l.text) out.push({ ...l, x: x + w[i] / 2, w: w[i] }); x += w[i]; });
  return { size, glyphs: out, at: new Map(out.map(g => [g.id, g])) };
}

export class Core {
  constructor(f, world, { onSay, onYear, year = 0 } = {}) {
    this.f = f; this.world = world; this.year = year;
    const name = this.name = f.names[f.names.length - 1];
    this.rows = name.events.map((e, i) => ({ e, i, id: 'h' + (++uid), ls: e.type === 'survey' ? name.official.letters : letters(e.form, e.lang.spelling), said: ipa(e.form) }));
    this.list = h('ol.core', { 'aria-label': 'The history of this name, newest first' });
    for (const r of [...this.rows].reverse()) this.list.append(this.row(r, onSay, onYear));
    this.el = h('div.corewrap', this.list);
    for (const n of f.names.slice(0, -1).reverse()) {
      const e = n.events[n.events.length - 1];
      this.el.append(s('svg', { class: 'gap', 'aria-hidden': 'true' }, s('path')), h('div.lost', h('div.cyl', { 'data-p': String(n.lang.index) }, n.official?.text || spell(e.form, e.lang.spelling)),
        h('p', `“${meaning(n, world)}” in ${n.lang.name}. Lost ${ago(n.ended.year)}.`)));
    }
    this.mark(year);
    this.ro = new ResizeObserver(() => { const w = this.el.clientWidth; if (w && w !== this.w) { this.w = w; this.draw(); } }); this.ro.observe(this.el);
  }

  row(r, onSay, onYear) {
    const { e } = r, { name, f } = this, older = this.rows[r.i - 1], p = String(e.lang.index), when = e.year > -30 ? 'Lately' : ago(e.year), head = headline(e, name, f);
    const note = h('div.note', h('button.when', { type: 'button', onclick: () => onYear?.(e.year) }, when));
    if (e.type === 'law') {
      const like = e.law.like, box = h('div.law', { hidden: true }, h('p', stars(like[0].toUpperCase() + like.slice(1) + '.')), h('code', e.law.show));
      const btn = h('button.why', { type: 'button', 'aria-expanded': 'false', onclick: () => { box.hidden = !box.hidden; btn.setAttribute('aria-expanded', String(!box.hidden)); this.draw(); } }, head);
      note.append(btn); if (!older || older.said !== r.said) note.append(h('span.ipa', `/${r.said}/`)); note.append(box);
    } else { note.append(h('b', head)); if (!older || older.said !== r.said) note.append(h('span.ipa', `/${r.said}/`)); }
    if (onSay) { note.classList.add('voiced'); const b = h('button.say', { type: 'button', 'aria-label': `Hear it, ${when.toLowerCase()}`, onclick: () => onSay(e.form, b) }, speaker()); note.append(b); }
    r.cyl = h('div.cyl', { 'data-p': p }); r.note = note;
    r.li = h('li', h('span.vh', r.ls.map(l => l.text).join('') + ': '), r.cyl, note);
    return r.li;
  }

  draw() {
    if (!this.w) return;
    const W = this.W = Math.round(Math.max(150, Math.min(250, this.w * 0.53))); this.el.style.setProperty('--cw', W + 'px');
    for (const r of this.rows) r.lay = layout(r.ls, W);
    const H = this.rows.map(r => Math.max(this.parts(r).length ? 76 : 56, Math.ceil(r.note.getBoundingClientRect().height)));
    this.rows.forEach((r, i) => r.cyl.replaceChildren(this.seam(r, H[i], W)));
    for (const g of this.el.querySelectorAll('.gap')) { g.setAttribute('viewBox', `0 0 ${W} 14`); g.setAttribute('width', W); g.firstChild.setAttribute('d', `M0 7` + Array.from({ length: 10 }, (_, i) => `q${W / 20} ${i % 2 ? 11 : -11} ${W / 10} 0`).join('')); }
  }

  /** The pieces of the name that were laid down in this row, with their meanings. */
  parts(r) {
    const { morphs } = this.name;
    return r.i === 0 ? morphs.filter(m => !m.label) : morphs.filter(m => m.label && m.year === r.e.year && ['label', 'surveylabel', 'twin'].includes(r.e.type));
  }

  seam(r, H, W) {
    const { lay, e, id } = r, older = this.rows[r.i - 1]?.lay, newer = this.rows[r.i + 1]?.lay, { morphs } = this.name, p = e.lang.index, owner = g => String(morphs[g.m]?.lang.index ?? p);
    const top = LIFT - lay.size * 0.8;
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'seam', 'aria-hidden': 'true' }, hatches(id), s('rect', { width: W, height: H, fill: `url(#${id}${p % 4})` }));
    for (const g of lay.glyphs) {
      if (g.text === ' ') continue; const c = owner(g);
      if (older) {
        const o = older.at.get(g.id);
        if (o) svg.append(s('path', { d: `M${g.x} ${LIFT + 7}C${g.x} ${(LIFT + H) / 2 + 4} ${o.x} ${(LIFT + H) / 2} ${o.x} ${H}`, class: 'thread', 'data-p': c }));
        else svg.append(s('circle', { cx: g.x, cy: LIFT + 9, r: 2.3, class: 'born', 'data-p': c }));
      }
      if (newer) svg.append(newer.at.has(g.id) ? s('path', { d: `M${g.x} 0V${top}`, class: 'thread', 'data-p': c }) : s('path', { d: `M${g.x} ${top}V4M${g.x - 4} 4h8`, class: 'thread end', 'data-p': c }));
    }
    for (const g of lay.glyphs) if (g.text !== ' ') {
      const o = older?.at.get(g.id), fresh = older && (!o || o.text.toLowerCase() !== g.text.toLowerCase());
      svg.append(s('text', { x: g.x, y: LIFT, 'font-size': lay.size, 'text-anchor': 'middle', class: fresh ? 'letter new' : 'letter', 'data-p': owner(g) }, g.text));
    }
    let edge = 0;
    for (const m of this.parts(r)) {
      const g = lay.glyphs.filter(g => g.m === m.m && g.text !== ' '); if (!g.length) continue;
      const a = g[0].x - g[0].w / 2 + 1, b = g[g.length - 1].x + g[g.length - 1].w / 2 - 1, text = m.concept ? gloss(m.concept) : m.said || ''; ctx.font = `italic 400 14px ${SERIF}`; const w = ctx.measureText(text).width / 2 + 3;
      const x = Math.max(edge + w, Math.min(W - 4 - w, Math.max(4 + w, (a + b) / 2))); edge = x + w;
      svg.append(s('path', { d: `M${a} ${LIFT + 8}v4H${b}v-4`, class: 'brace', 'data-p': owner(g[0]) }), s('text', { x, y: LIFT + 27, 'text-anchor': 'middle', class: 'gloss', 'data-p': owner(g[0]) }, text));
    }
    return svg;
  }

  /** Greys out what has not happened yet in the year the map is showing. */
  mark(year) {
    this.year = year; let on = -1; this.rows.forEach((r, i) => { if (r.e.year <= year) on = i; });
    this.rows.forEach((r, i) => { r.li.classList.toggle('now', i === on && year < -4); r.li.classList.toggle('ahead', i > on); });
  }
  drop() { this.ro.disconnect(); }
}

export const speaker = () => s('svg', { viewBox: '0 0 20 20', width: 20, height: 20, 'aria-hidden': 'true' }, s('path', { d: 'M3 7.5h3.2L10.5 4v12l-4.3-3.5H3z', fill: 'currentColor' }), s('path', { d: 'M13 7.2c1.5 1.5 1.5 4.1 0 5.6M15.3 5c2.8 2.8 2.8 7.2 0 10', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' }));
/** *word* becomes italic. */
export const stars = t => t.split('*').map((x, i) => i % 2 ? h('i', x) : x);

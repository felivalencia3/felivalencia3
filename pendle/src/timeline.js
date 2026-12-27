// Who spoke what, from the first landing until now: a section through the island's speech.

import { h, s, hatches } from './dom.js';
import { ago } from './story.js';

const N = 200;

export class Timeline {
  constructor(el, { onYear, onHold }) {
    this.onYear = onYear; this.onHold = onHold; this.year = 0; this.marks = [];
    this.svg = s('svg', { class: 'section', 'aria-hidden': 'true' });
    this.range = h('input', { type: 'range', id: 'year', step: '10', 'aria-label': 'Year shown on the map' });
    this.play = h('button.play', { type: 'button', 'aria-label': 'Play the island’s history', onclick: () => { this.onHold?.(); this.playing ? this.stop() : this.start(); } }, icon(false));
    this.now = h('div.flag', { 'aria-hidden': 'true' }); this.tip = h('div.tip', { hidden: true });
    this.track = h('div.track', this.svg, this.range, this.now, this.tip);
    el.replaceChildren(this.play, this.track);
    this.range.addEventListener('input', () => { this.stop(); this.set(+this.range.value, true); });
    const at = e => { const r = this.track.getBoundingClientRect(); return this.t0 * (1 - Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); };
    this.track.addEventListener('pointerdown', e => { if (!this.world) return; e.preventDefault(); this.onHold?.(); this.stop(); this.track.setPointerCapture(e.pointerId); this.held = true; this.range.focus({ focusVisible: false }); this.hint(null); this.set(at(e), true); });
    this.track.addEventListener('pointermove', e => { if (!this.world) return; if (this.held) this.set(at(e), true); else if (e.pointerType === 'mouse') this.hint(at(e)); });
    const up = () => { this.held = false; }; this.track.addEventListener('pointerup', up); this.track.addEventListener('pointercancel', up);
    this.track.addEventListener('pointerleave', () => this.hint(null));
    new ResizeObserver(() => this.draw()).observe(this.track);
  }
  setWorld(world) {
    this.world = world; this.stop(); this.marks = [];
    const t0 = this.t0 = Math.floor((world.start - 60) / 10) * 10; this.range.min = t0; this.range.max = 0; this.shares = [];
    for (let i = 0; i <= N; i++) this.shares.push(this.share(t0 * (1 - i / N)));
    this.draw(); this.set(0);
  }
  share(y) {
    const c = this.world.langs.map(() => 0);
    for (const p of this.world.parishes) { let l = null; for (const e of p.log) if (e.year <= y) l = e.lang; else break; if (l) c[l.index]++; }
    return c.map(v => v / this.world.parishes.length);
  }
  set(year, tell) {
    this.year = Math.max(this.t0, Math.min(0, year)); this.range.value = this.year;
    const t = this.year > -5 ? 'Today' : ago(this.year); this.now.textContent = t; this.range.setAttribute('aria-valuetext', t);
    this.cursor(); if (tell) this.onYear(this.year);
  }
  x(y) { return (1 - y / this.t0) * this.w; }
  mark(events) { this.marks = events || []; this.draw(); }
  draw() {
    if (!this.world) return;
    const w = this.w = this.track.clientWidth, H = this.h = this.track.clientHeight - 21; if (!w || H < 10) return;
    const { svg, shares } = this, X = i => i / N * w, acc = shares.map(() => 0), names = [];
    svg.replaceChildren(hatches('tl')); svg.setAttribute('viewBox', `0 0 ${w} ${H + 21}`);
    this.world.langs.forEach((lang, l) => {
      const lo = acc.slice(); shares.forEach((c, i) => { acc[i] += c[l]; });
      const line = a => a.map((v, i) => `${X(i).toFixed(1)} ${(H - v * H).toFixed(1)}`), d = 'M' + line(acc).join('L') + 'L' + line(lo).reverse().join('L') + 'Z';
      svg.append(s('path', { d, class: 'band', 'data-p': String(l) }), s('path', { d, fill: `url(#tl${l % 4})` }));
      // the name goes where its band is thickest over the width of the word
      const half = Math.ceil(lang.name.length * 4.4 / w * N); let best = { v: 0 };
      for (let i = half + 1; i < N - half; i++) {
        let top = 1, bottom = 0; for (let j = i - half; j <= i + half; j++) { top = Math.min(top, lo[j] + shares[j][l]); bottom = Math.max(bottom, lo[j]); }
        if (top - bottom > best.v) best = { v: top - bottom, i, y: H - (top + bottom) / 2 * H };
      }
      if (best.v * H > 14) names.push(s('text', { x: X(best.i), y: best.y + 5, 'text-anchor': 'middle', class: 'who', 'data-p': String(l) }, lang.name));
    });
    svg.append(...names, s('path', { d: `M0 ${H}H${w}`, class: 'tick' }));
    const step = w > 420 ? 500 : 1000;
    for (let y = -step; this.x(y) > (w > 420 ? 84 : 20); y -= step) svg.append(s('path', { d: `M${this.x(y)} ${H}v4`, class: 'tick' }), s('text', { x: this.x(y), y: H + 18, 'text-anchor': 'middle' }, (-y).toLocaleString('en-GB')));
    svg.append(s('text', { x: w, y: H + 18, 'text-anchor': 'end' }, 'today')); if (w > 420) svg.append(s('text', { x: 0, y: H + 18 }, 'Years ago'));
    for (const e of this.marks) svg.append(s('circle', { cx: this.x(e.year), cy: H, r: 3.6, class: 'pip' }));
    this.cross = s('path', { class: 'cross' }); this.line = s('path', { class: 'cursor' }); svg.append(this.cross, this.line); this.cursor();
  }
  cursor() {
    if (!this.line) return; const x = this.x(this.year); this.line.setAttribute('d', `M${x} -5V${this.h}`);
    const half = this.now.offsetWidth / 2; this.now.style.left = Math.max(half - 40, Math.min(this.w - half + 8, x)) + 'px';
  }
  hint(year) {
    const tip = this.tip; if (year === null || this.playing) { tip.hidden = true; this.cross?.setAttribute('d', ''); return; }
    const x = this.x(year), sh = this.share(year); this.cross.setAttribute('d', `M${x} 0V${this.h}`);
    const rows = this.world.langs.map((L, i) => [L, sh[i]]).filter(r => r[1] > 0).reverse();
    tip.replaceChildren(h('b', year > -5 ? 'Today' : ago(year)), rows.length ? h('ul', rows.map(([L, v]) => h('li', chip(L.index), h('span', L.name), h('span', `${Math.max(1, Math.round(v * 100))}%`)))) : h('div', 'Nobody yet'));
    tip.hidden = false; const half = tip.offsetWidth / 2; tip.style.left = Math.max(-10, Math.min(this.w - 2 * half + 10, x - half)) + 'px';
  }
  start(ms = 24000) {
    if (!this.world) return; this.playing = true; this.hint(null); this.play.replaceChildren(icon(true)); this.play.setAttribute('aria-label', 'Pause');
    let y = this.year > -30 ? this.t0 : this.year, last = performance.now(); const rate = -this.t0 / ms;
    const go = t => {
      if (!this.playing) return; y += Math.max(0, Math.min(80, t - last)) * rate; last = t;
      if (y >= 0) { this.stop(); this.set(0, true); return; }
      this.set(y, true); this.raf = requestAnimationFrame(go);
    };
    this.set(y, true); this.raf = requestAnimationFrame(go);
  }
  stop() { if (!this.playing) return; this.playing = false; cancelAnimationFrame(this.raf); this.play.replaceChildren(icon(false)); this.play.setAttribute('aria-label', 'Play the island’s history'); }
}
const icon = on => s('svg', { viewBox: '0 0 20 20', width: 22, height: 22, 'aria-hidden': 'true' }, s('path', { d: on ? 'M5 4h3.6v12H5zM11.4 4H15v12h-3.6z' : 'M6.4 3.6v12.8L16.8 10z', fill: 'currentColor' }));

let chips = 0;
/** A small sample of a people's colour and hatching. */
export function chip(i) { const id = 'c' + (++chips); return h('span.chip', { 'data-p': String(i) }, s('svg', { width: 24, height: 17, 'aria-hidden': 'true' }, hatches(id), s('rect', { width: 24, height: 17, fill: `url(#${id}${i % 4})` }))); }

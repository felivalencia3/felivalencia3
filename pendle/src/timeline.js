// Who spoke what, from the first landing until now: a section through the island's speech.

import { h, s, hatches } from './dom.js';
import { ago } from './story.js';

export class Timeline {
  constructor(el, { onYear }) {
    this.el = el; this.onYear = onYear; this.year = 0;
    this.svg = s('svg', { class: 'section', 'aria-hidden': 'true' });
    this.range = h('input', { type: 'range', id: 'year', step: '5', 'aria-label': 'Year' });
    this.play = h('button.play', { type: 'button', 'aria-label': 'Play the island’s history', onclick: () => this.toggle() }, icon(false));
    this.out = h('output', { for: 'year' });
    this.track = h('div.track', this.svg, this.range);
    el.replaceChildren(this.play, this.out, this.track);
    this.range.addEventListener('input', () => { this.stop(); this.set(+this.range.value, true); });
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(this.track);
  }
  setWorld(world) {
    this.world = world; this.stop(); this.marks = [];
    this.range.min = world.start - 60; this.range.max = 0; this.range.value = 0;
    const N = 160, t0 = world.start - 60; this.t0 = t0; this.shares = [];
    for (let i = 0; i <= N; i++) {
      const y = t0 * (1 - i / N), c = world.langs.map(() => 0);
      for (const p of world.parishes) { let l = null; for (const e of p.log) if (e.year <= y) l = e.lang; else break; if (l) c[l.index]++; }
      this.shares.push(c.map(v => v / world.parishes.length));
    }
    this.draw(); this.set(0);
  }
  set(year, tell) {
    this.year = Math.max(this.t0, Math.min(0, year)); this.range.value = this.year;
    const t = this.year >= -4 ? 'Today' : ago(this.year); this.out.textContent = t; this.range.setAttribute('aria-valuetext', t);
    this.cursor(); if (tell) this.onYear(this.year);
  }
  x(y) { return (1 - y / this.t0) * this.w; }
  mark(events) { this.marks = events || []; this.draw(); }
  draw() {
    if (!this.world) return;
    const w = this.w = this.track.clientWidth, H = this.h = this.track.clientHeight - 20; if (!w || H < 10) return;
    const svg = this.svg, n = this.shares.length - 1, L = this.world.langs, X = i => i / n * w; svg.replaceChildren(hatches('tl')); svg.setAttribute('viewBox', `0 0 ${w} ${H + 20}`);
    const acc = this.shares.map(() => 0);
    L.forEach((lang, li) => {
      const lo = acc.slice(); this.shares.forEach((c, i) => { acc[i] += c[li]; });
      const up = acc.map((v, i) => `${X(i).toFixed(1)} ${(H - v * H).toFixed(1)}`), dn = lo.map((v, i) => `${X(i).toFixed(1)} ${(H - v * H).toFixed(1)}`).reverse(), d = 'M' + up.join('L') + 'L' + dn.join('L') + 'Z';
      svg.append(s('path', { d, class: 'band', 'data-p': li }), s('path', { d, class: 'tex', fill: `url(#tl${li})` }));
      // name each band where it is thickest
      let best = { v: 0 }; for (let i = 6; i < n - 6; i++) { const v = Math.min(this.shares[i - 6][li], this.shares[i][li], this.shares[i + 6][li]) - (Math.abs(i / n - 0.5) > 0.42 ? 0.2 : 0); if (v > best.v) best = { v, i, y: H - (lo[i] + this.shares[i][li] / 2) * H }; }
      if (best.v * H > 13) this.names = [...(this.names || []), 0] && svg.append(s('text', { x: X(best.i), y: best.y + 5, 'text-anchor': 'middle', class: 'who', 'data-p': li }, lang.name));
    });
    for (let y = -500; y > this.t0 + 120; y -= 500) if (w > 560 || y % 1000 === 0) svg.append(s('path', { d: `M${this.x(y)} ${H}v4`, class: 'tick' }), s('text', { x: this.x(y), y: H + 17, 'text-anchor': 'middle', class: 'when' }, (-y).toLocaleString('en-GB')));
    svg.append(s('text', { x: w, y: H + 17, 'text-anchor': 'end', class: 'when' }, 'today'));
    if (w > 560) svg.append(s('text', { x: 0, y: H + 17, class: 'when' }, 'years ago'));
    for (const e of this.marks) svg.append(s('circle', { cx: this.x(e.year), cy: H - 1, r: 3.4, class: 'pip' }));
    this.line = s('path', { class: 'cursor' }); svg.append(this.line); this.cursor();
  }
  cursor() { if (this.line) this.line.setAttribute('d', `M${this.x(this.year)} 0V${this.h}`); }
  toggle() { this.playing ? this.stop() : this.start(); }
  start() {
    if (!this.world) return; this.playing = true; this.play.replaceChildren(icon(true)); this.play.setAttribute('aria-label', 'Pause');
    let y = this.year > -30 ? this.t0 : this.year, last = performance.now(); const rate = -this.t0 / 26000;
    const go = t => { if (!this.playing) return; y += Math.min(90, t - last) * rate; last = t; if (y >= 0) { this.set(0, true); this.stop(); return; } this.set(y, true); this.raf = requestAnimationFrame(go); };
    this.raf = requestAnimationFrame(go);
  }
  stop() { if (!this.playing) return; this.playing = false; cancelAnimationFrame(this.raf); this.play.replaceChildren(icon(false)); this.play.setAttribute('aria-label', 'Play the island’s history'); }
}
const icon = on => s('svg', { viewBox: '0 0 20 20', width: 20, height: 20, 'aria-hidden': 'true' }, s('path', { d: on ? 'M5 4h3.6v12H5zM11.4 4H15v12h-3.6z' : 'M6 3.6v12.8L16.4 10z', fill: 'currentColor' }));

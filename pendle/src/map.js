// The map itself: relief, language washes, lettering that finds its own room.

import { INK, SERIF, SANS, rgb, mix, css, washOf } from './ink.js';
import { triangles, contour, soften, relax, pathOf, rasterise, blur, shade } from './shapes.js';
import { nameAt, eventAt, writtenAt, meaning, titled } from './story.js';
import { spell } from './spell.js';
import { ipa, plain, formDist } from './phon.js';
import { gloss } from './language.js';

const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const RS = 4;                         // relief pixels per map unit
const TS = 3;                         // wash pixels per map unit
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export class IslandMap {
  constructor(el, { onPick, onHover } = {}) {
    this.el = el; this.ctx = el.getContext('2d'); this.onPick = onPick; this.onHover = onHover;
    this.view = { x: 160, y: 117, k: 3 }; this.pad = { l: 0, r: 0, t: 0, b: 0 };
    this.mode = 'names'; this.year = 0; this.word = 'hill'; this.theme = 'light'; this.picked = []; this.hover = null; this.boxes = [];
    this.listen();
  }
  get pal() { return INK[this.theme]; }

  // ---- the ground while it is still rising -------------------------------------------------
  sketch({ mesh, h, sea }, W, H) {
    this.world = null; this.W = W; this.H = H;
    const S = 2, tri = this._sk?.mesh === mesh ? this._sk.tri : triangles(mesh);
    this._sk = { mesh, tri };
    let top = 0; for (let k = 0; k < mesh.n; k++) if (h[k] > top) top = h[k];
    const g = new Float32Array(mesh.n); for (let k = 0; k < mesh.n; k++) g[k] = sea[k] ? -0.02 * top : h[k];
    const r = rasterise(mesh, tri, g, W, H, S); r.data = blur(r.data, r.w, r.h, 1);
    const s = shade(r, S, 7 / top), c = canvas(r.w, r.h), x = c.getContext('2d'), im = x.createImageData(r.w, r.h), b = rgb(this.pal.bare), se = rgb(this.pal.sea);
    for (let i = 0; i < s.length; i++) {
      const land = r.data[i] > 0, v = s[i], t = land ? mix(b, v < 0 ? this.pal.shadow : this.pal.glow, Math.min(0.85, Math.abs(v) * (v < 0 ? 1.1 : 0.7))) : se;
      im.data[i * 4] = t[0]; im.data[i * 4 + 1] = t[1]; im.data[i * 4 + 2] = t[2]; im.data[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const { ctx } = this, d = this.dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = this.pal.sea; ctx.fillRect(0, 0, this.w, this.h);
    this.place(ctx); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(c, 0, 0, W, H);
  }

  // ---- once the island is finished ---------------------------------------------------------
  setWorld(world) {
    this.world = world; const { land, parish, features, rivers } = world, { mesh, h, sea, lake, level, area, W, H } = land;
    this.W = W; this.H = H; this.maxK = 0;
    const tri = this.tri = triangles(mesh), n = mesh.n;

    const cf = new Float32Array(n); for (let k = 0; k < n; k++) cf[k] = sea[k] ? clamp(h[k] / 10, -1, -0.3) : clamp(h[k] / 12, 0.3, 1);
    const coast = contour(mesh, tri, cf).map(l => ({ pts: soften(l.pts, l.closed), closed: l.closed })).filter(l => l.pts.length > 6);
    this.coast = pathOf(coast);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const k of world.masses[world.mainId]) { x0 = Math.min(x0, mesh.x[k]); x1 = Math.max(x1, mesh.x[k]); y0 = Math.min(y0, mesh.y[k]); y1 = Math.max(y1, mesh.y[k]); }
    // islets count towards the frame, up to a point
    for (const f of features) if (f.kind === 'isle') { x0 = Math.max(x0 - 9, Math.min(x0, f.x - 4)); x1 = Math.min(x1 + 9, Math.max(x1, f.x + 4)); y0 = Math.max(y0 - 7, Math.min(y0, f.y - 4)); y1 = Math.min(y1 + 7, Math.max(y1, f.y + 4)); }
    this.bounds = { x0, x1, y0, y1 };
    const lf = new Float32Array(n); for (let k = 0; k < n; k++) lf[k] = lake[k] ? clamp((level[k] - h[k]) / 14, 0.35, 1) : -0.7;
    this.lakes = pathOf(contour(mesh, tri, lf).map(l => ({ pts: soften(l.pts, l.closed), closed: l.closed })).filter(l => l.pts.length > 20));

    // rivers, drawn in short strokes that widen downstream
    this.reaches = []; this.courses = new Map();
    const lines = rivers.map(r => relax(r.path.map((k, i) => i === 0 && sea[k] ? [(mesh.x[k] + mesh.x[r.path[1]]) / 2, (mesh.y[k] + mesh.y[r.path[1]]) / 2] : [mesh.x[k], mesh.y[k]]), 2));
    const bands = [0.35, 0.55, 0.85, 1.2, 1.6], buckets = bands.map(() => []);
    rivers.forEach((r, i) => {
      const pts = lines[i];
      let run = [pts[0]], b = -1;
      for (let j = 1; j < pts.length; j++) {
        const a = area[r.path[j]], w = a < 90 ? 0 : a < 260 ? 1 : a < 900 ? 2 : a < 2600 ? 3 : 4;
        if (b >= 0 && w !== b) { buckets[b].push(run); run = [pts[j - 1]]; }
        run.push(pts[j]); b = w;
      }
      if (b >= 0) buckets[b].push(run);
    });
    this.reaches = buckets.map((l, i) => ({ w: bands[i], path: pathOf(l.filter(p => p.length > 1).map(p => ({ pts: soften(p, false), closed: false }))) }));
    for (const f of features) if (f.kind === 'river') { const i = rivers.findIndex(r => r.path === f.nodes); this.courses.set(f.id, soften(lines[i], false, 2)); }

    this.relief(); this.grid(); this.isolines(); this.layerKey = null;
    this.fit(true);
  }

  relief() {
    const { land } = this.world, { mesh, h, sea, lake, level, W, H, peak } = land, n = mesh.n;
    const g = new Float32Array(n); for (let k = 0; k < n; k++) g[k] = sea[k] ? -4 : lake[k] ? level[k] : h[k];
    const r = rasterise(mesh, this.tri, g, W, H, RS); r.data = blur(r.data, r.w, r.h, 1);
    const wide = { ...r, data: blur(blur(r.data, r.w, r.h, 7), r.w, r.h, 7) };
    // fine relief over broad relief, so that ranges read from afar and gullies from near
    const fine = shade(r, RS, 7.5 / peak), broad = shade(wide, RS, 13 / peak), s = new Float32Array(fine.length); // vertical exaggeration
    for (let i = 0; i < s.length; i++) s[i] = fine[i] * 0.72 + broad[i] * 0.5;
    const hs = new Float32Array(n); this.contours = [];
    for (let z = 100; z < peak; z += 100) { for (let k = 0; k < n; k++) hs[k] = g[k] - z || 0.01; this.contours.push(...contour(mesh, this.tri, hs).filter(l => l.pts.length > 9).map(l => ({ pts: soften(relax(l.pts, 1), l.closed, 1), closed: l.closed }))); }
    this.contours = pathOf(this.contours);
    this.reliefSize = [r.w, r.h];
    for (const theme of ['light', 'dark']) {
      const P = INK[theme], c = canvas(r.w, r.h), x = c.getContext('2d'), im = x.createImageData(r.w, r.h), D = im.data;
      for (let i = 0; i < s.length; i++) {
        const v = s[i] * P.relief; let a = v < 0 ? Math.min(0.74, -v * 1.05) : Math.min(0.62, v * 1.25), t = v < 0 ? P.shadow : P.glow;
        D[i * 4] = t[0]; D[i * 4 + 1] = t[1]; D[i * 4 + 2] = t[2]; D[i * 4 + 3] = a * 255;
      }
      x.putImageData(im, 0, 0); (this.reliefs ||= {})[theme] = c;
    }
  }

  // Which district each square of a coarse grid belongs to, for washes.
  grid() {
    const { land, parish } = this.world, { mesh, W, H, rock, sea } = land, w = this.gw = Math.ceil(W), h = this.gh = Math.ceil(H);
    const cell = this.cell = new Int16Array(w * h), rk = this.rockCell = new Uint8Array(w * h), dry = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let best = 1e9, bk = 0; const j0 = Math.round(y / 0.8660254), i0 = x;
      for (let j = Math.max(0, j0 - 1); j <= Math.min(mesh.ny - 1, j0 + 1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(mesh.nx - 1, i0 + 1); i++) { const k = j * mesh.nx + i, d = (mesh.x[k] - x) ** 2 + (mesh.y[k] - y) ** 2 + (sea[k] ? 0.4 : 0); if (d < best) { best = d; bk = k; } }
      cell[y * w + x] = parish[bk]; rk[y * w + x] = rock[bk]; dry[y * w + x] = best < 1e9 && !sea[bk] ? 1 : 0;
    }
    this.dry = blur(dry, w, h, 2); // the open sea needs no colouring
  }

  // Lines between neighbouring districts, ready to be drawn wherever speech differs.
  isolines() {
    const { parish, land } = this.world, { mesh, sea } = land, T = this.tri, edge = new Map(), n = mesh.n;
    const cx = i => (mesh.x[T[i]] + mesh.x[T[i + 1]] + mesh.x[T[i + 2]]) / 3, cy = i => (mesh.y[T[i]] + mesh.y[T[i + 1]] + mesh.y[T[i + 2]]) / 3;
    const pairs = new Map();
    for (let i = 0; i < T.length; i += 3) for (const [a, b] of [[T[i], T[i + 1]], [T[i + 1], T[i + 2]], [T[i], T[i + 2]]]) {
      if (parish[a] === parish[b] || (sea[a] && sea[b])) continue;
      const key = Math.min(a, b) * n + Math.max(a, b);
      if (!edge.has(key)) { edge.set(key, i); continue; }
      const j = edge.get(key), p = Math.min(parish[a], parish[b]) * 1000 + Math.max(parish[a], parish[b]);
      if (!pairs.has(p)) pairs.set(p, new Map());
      const m = pairs.get(p); (m.get(i) || m.set(i, []).get(i)).push(j); (m.get(j) || m.set(j, []).get(j)).push(i);
    }
    this.borders = [...pairs].map(([p, m]) => {
      const seen = new Set(), lines = [];
      const walk = s => { const l = [s]; seen.add(s); for (let k = s; ;) { const q = m.get(k).find(q => !seen.has(q)); if (q === undefined) break; seen.add(q); l.push(q); k = q; } if (l.length > 1) lines.push({ pts: soften(relax(l.map(i => [cx(i), cy(i)]), 2), false, 1), closed: false }); };
      for (const [k, v] of m) if (v.length === 1 && !seen.has(k)) walk(k);
      for (const k of m.keys()) if (!seen.has(k)) walk(k);
      return { a: Math.floor(p / 1000), b: p % 1000, path: pathOf(lines) };
    });
  }

  /** Who speaks what in a district; blends over a generation when it changes. */
  speech(p, year) {
    const log = this.world.parishes[p].log; let a = null, b = null;
    for (const e of log) { if (e.year <= year) { if (!a || a.lang !== e.lang) b = a ? { lang: a.lang, until: e.year } : { lang: null, until: e.year }; a = e; } }
    if (!a) return [null, null, 1];
    const t = clamp((year - b.until) / 45, 0, 1);
    return [a, b.lang, t];
  }
  dialectAt(p, year) { let d = null; for (const e of this.world.parishes[p].log) if (e.year <= year) d = e; else break; return d; }

  washes() {
    const { world, pal } = this, rocks = this.mode === 'rocks', w = this.gw, h = this.gh;
    const state = rocks ? 'rocks' : world.parishes.map(p => { const [a, b, t] = this.speech(p.id, this.year); return `${a ? a.lang.index : '-'}${b ? b.index : '-'}${t < 1 ? t.toFixed(2) : ''}`; }).join();
    const key = this.theme + state; if (key === this.layerKey) return; this.layerKey = key;
    const kinds = rocks ? world.land.rockIds.length : world.langs.length + 1, f = [];
    if (rocks) for (let i = 0; i < kinds; i++) { const g = new Float32Array(w * h); for (let k = 0; k < g.length; k++) g[k] = this.rockCell[k] === i ? 1 : 0; f.push(blur(g, w, h, 1)); }
    else {
      const wt = world.parishes.map(p => { const [a, b, t] = this.speech(p.id, this.year), v = new Float32Array(kinds); v[a ? a.lang.index + 1 : 0] += t; if (t < 1) v[b ? b.index + 1 : 0] += 1 - t; return v; });
      for (let i = 0; i < kinds; i++) { const g = new Float32Array(w * h); let any = false; for (let k = 0; k < g.length; k++) { g[k] = wt[this.cell[k]][i]; any ||= g[k] > 0; } f.push(any ? blur(blur(g, w, h, 2), w, h, 1) : null); }
    }
    const cols = rocks ? world.land.rockIds.map(r => mix(rgb(pal.rocks[r]), pal.washTo, pal.wash * 0.5)) : [rgb(pal.bare), ...world.langs.map((_, i) => washOf(pal, i))];
    const ink = rgb(this.theme === 'light' ? '#2a2f2c' : '#e8efe9');
    const W = w * TS, H = h * TS, c = this.wash && this.wash.width === W && this.wash.height === H ? this.wash : (this.wash = canvas(W, H)), x = c.getContext('2d'), im = x.createImageData(W, H), D = im.data;
    const live = f.map((g, i) => g && i).filter(i => i !== null);
    for (let y = 0; y < H; y++) {
      const gy = Math.min(h - 1.001, y / TS), j = gy | 0, v = gy - j;
      for (let q = 0; q < W; q++) {
        const gx = Math.min(w - 1.001, q / TS), i = gx | 0, u = gx - i, k = j * w + i; if (this.dry[k] < 1e-3) continue;
        let b1 = -1, b2 = -1, w1 = 0;
        for (const l of live) { const g = f[l], s = (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + w] * (1 - u) + g[k + w + 1] * u) * v; if (s > b1) { b2 = b1; b1 = s; w1 = l; } else if (s > b2) b2 = s; }
        let col = cols[w1]; const d = b1 - b2;
        if (d < 0.11 && b2 > 0) col = mix(col, ink, (1 - d / 0.11) * 0.55);
        const o = (y * W + q) * 4; D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; D[o + 3] = 255;
      }
    }
    x.putImageData(im, 0, 0);
  }

  // ---- view -------------------------------------------------------------------------------------
  resize() {
    const r = this.el.getBoundingClientRect(); this.dpr = Math.min(2.5, window.devicePixelRatio || 1);
    this.w = r.width; this.h = r.height; this.el.width = Math.round(r.width * this.dpr); this.el.height = Math.round(r.height * this.dpr);
    if (this.world) { const k = this.fitK(); if (this.view.k < k * 1.02 || !this.touched) this.fit(true); }
  }
  fitK(b = this.bounds, m = 14) { const p = this.pad; return Math.min((this.w - p.l - p.r - 2 * m) / (b.x1 - b.x0), (this.h - p.t - p.b - 2 * m) / (b.y1 - b.y0)); }
  target(b, k) { const p = this.pad; return { k, x: (b.x0 + b.x1) / 2 - (p.l - p.r) / 2 / k, y: (b.y0 + b.y1) / 2 - (p.t - p.b) / 2 / k }; }
  fit(now) { if (!this.world) return; this.touched = false; this.glide(this.target(this.bounds, this.fitK()), now); }
  glide(to, now) {
    cancelAnimationFrame(this.anim);
    if (now || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.view = to; this.draw(); return; }
    const from = { ...this.view }, t0 = performance.now(), go = t => {
      const u = clamp((t - t0) / 520, 0, 1), e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, k = from.k * (to.k / from.k) ** e;
      const m = Math.abs(to.k - from.k) < 1e-6 ? e : (1 / from.k - 1 / k) / (1 / from.k - 1 / to.k);
      this.view = { k, x: from.x + (to.x - from.x) * m, y: from.y + (to.y - from.y) * m }; this.draw();
      if (u < 1) this.anim = requestAnimationFrame(go);
    };
    this.anim = requestAnimationFrame(go);
  }
  /** Brings features into view without throwing the reader across the map more than needed. */
  show(ids) {
    const F = ids.map(i => this.world.features[i]).filter(Boolean); if (!F.length) return;
    const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }, add = (x, y, r) => { b.x0 = Math.min(b.x0, x - r); b.x1 = Math.max(b.x1, x + r); b.y0 = Math.min(b.y0, y - r); b.y1 = Math.max(b.y1, y + r); };
    for (const f of F) { if (f.kind === 'land') { this.fit(); return; } add(f.x, f.y, 26); if (f.kind === 'river') for (const p of this.courses.get(f.id)) add(p[0], p[1], 8); }
    const kf = this.fitK(), k = clamp(this.fitK(b, 30), kf, kf * 2.4);
    this.touched = true; this.glide(this.target(b, k));
  }
  place(c) { const { k, x, y } = this.view, d = this.dpr; c.setTransform(d * k, 0, 0, d * k, d * (this.w / 2 - x * k), d * (this.h / 2 - y * k)); }
  toScreen(x, y) { const v = this.view; return [this.w / 2 + (x - v.x) * v.k, this.h / 2 + (y - v.y) * v.k]; }
  toWorld(x, y) { const v = this.view; return [(x - this.w / 2) / v.k + v.x, (y - this.h / 2) / v.k + v.y]; }
  zoomBy(f, sx = this.w / 2, sy = this.h / 2) {
    const kf = this.fitK(), [wx, wy] = this.toWorld(sx, sy), k = clamp(this.view.k * f, kf * 0.9, kf * 9);
    cancelAnimationFrame(this.anim); this.touched = true;
    this.view = { k, x: wx - (sx - this.w / 2) / k, y: wy - (sy - this.h / 2) / k }; this.keep(); this.draw();
  }
  keep() { const b = this.bounds, v = this.view, m = 30; v.x = clamp(v.x, b.x0 - m, b.x1 + m); v.y = clamp(v.y, b.y0 - m, b.y1 + m); }

  // ---- drawing --------------------------------------------------------------------------------------
  draw() { if (this.queued) return; this.queued = requestAnimationFrame(() => { this.queued = 0; this.paint(); }); }
  paint() {
    if (!this.world || !this.w) return;
    this.washes();
    const { ctx, pal, view: v, dpr: d } = this, k = v.k, kf = this.fitK(), z = k / kf;
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = pal.sea; ctx.fillRect(0, 0, this.w, this.h);
    this.place(ctx); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    // water-lining: the old engravers' way of making land stand out of the sea
    const g = z ** 0.35 / k;
    [[15.5, 0.55], [11, 0.65], [7.2, 0.8], [4, 0.95]].forEach(([r, w], i) => {
      ctx.strokeStyle = pal.lining[i]; ctx.lineWidth = (r + w) * 2 * g; ctx.stroke(this.coast);
      ctx.strokeStyle = pal.shoal[i]; ctx.lineWidth = r * 2 * g; ctx.stroke(this.coast);
    });
    ctx.save(); ctx.clip(this.coast, 'evenodd');
    ctx.drawImage(this.wash, 0, 0, this.gw, this.gh);
    ctx.drawImage(this.reliefs[this.theme], 0, 0, this.reliefSize[0] / RS, this.reliefSize[1] / RS);
    ctx.strokeStyle = pal.contour; ctx.lineWidth = 0.7 / k; ctx.stroke(this.contours);
    ctx.strokeStyle = pal.water;
    for (const r of this.reaches) { ctx.lineWidth = Math.max(0.55, r.w * 1.35 * z ** 0.45) / k; ctx.globalAlpha = r.w < 0.4 ? clamp(z * 0.5, 0.35, 0.9) : 0.95; ctx.stroke(r.path); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.lake; ctx.fill(this.lakes, 'evenodd'); ctx.lineWidth = 0.9 / k; ctx.stroke(this.lakes);
    ctx.restore();
    if (this.mode === 'words') this.drawBorders();
    ctx.strokeStyle = pal.coast; ctx.lineWidth = 1.1 / k; ctx.stroke(this.coast);
    this.drawPicked();
    ctx.setTransform(d, 0, 0, d, 0, 0);
    this.boxes = [];
    if (this.mode === 'words') this.letterWords(); else this.letterNames(z);
  }

  drawPicked() {
    const { ctx, pal, view: { k } } = this;
    for (const id of [...this.picked, ...(this.hover !== null && !this.picked.includes(this.hover) ? [this.hover] : [])]) {
      const f = this.world.features[id], strong = this.picked.includes(id); if (!f || f.kind !== 'river') continue;
      const p = pathOf([{ pts: this.courses.get(id), closed: false }]);
      if (strong) { ctx.strokeStyle = pal.pickRing; ctx.lineWidth = 7 / k; ctx.stroke(p); }
      ctx.strokeStyle = strong ? pal.pick : pal.water; ctx.lineWidth = 3 / k; ctx.stroke(p);
    }
  }

  // Where two neighbouring districts of one language say the word differently, a line; the heavier, the further apart.
  drawBorders() {
    const { ctx, pal, view: { k } } = this;
    const said = this.world.parishes.map(p => { const e = this.dialectAt(p.id, this.year); return e ? { lang: e.lang, segs: e.dialect.say(this.word).map(t => t.s) } : null; });
    ctx.strokeStyle = pal.line;
    for (const b of this.borders) { const A = said[b.a], B = said[b.b]; if (!A || !B || A.lang !== B.lang) continue; const d = formDist(A.segs, B.segs); if (d < 0.001) continue; ctx.lineWidth = (0.9 + Math.min(2.6, d * 7)) / k; ctx.stroke(b.path); }
  }

  label(text, x, y, { font, color, align = 'center', spacing = 0, halo = 3.4, under = false }) {
    const { ctx, pal } = this; ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
    ctx.strokeStyle = pal.halo; ctx.lineWidth = halo; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
    if (under) { const w = ctx.measureText(text).width, x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x; ctx.fillRect(x0, y + 2.5, w, 1.4); }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }
  width(text, font, spacing = 0) { const { ctx } = this; ctx.font = font; return ctx.measureText(text).width + spacing * text.length; }

  textFor(f, name) {
    if (this.mode === 'meanings') return titled(meaning(name, this.world, this.year));
    return writtenAt(name, this.year);
  }

  letterNames(z) {
    const { world, pal, ctx } = this, items = [], small = this.w < 560;
    for (const f of world.features) {
      if (f.kind === 'land') continue;
      const name = nameAt(f, this.year); if (!name) continue;
      const forced = this.picked.includes(f.id) || this.hover === f.id;
      const rankTown = f.kind === 'town' ? f.place : 99;
      let p = f.kind === 'town' ? 0.35 + f.size * 0.75 : f.kind === 'upland' ? 1.05 : f.kind === 'river' ? 0.38 + f.size * 0.7 : f.kind === 'hill' ? 0.2 + f.size * 0.72 : 0.3 + f.size * 0.6;
      if (forced) p += 10;
      items.push({ f, name, p, forced, rankTown });
    }
    items.sort((a, b) => b.p - a.p);
    const cut = small ? 0.92 - 0.42 * Math.log2(Math.max(1, z)) : 0.62 - 0.36 * Math.log2(Math.max(1, z));
    const taken = [], hit = b => taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
    const inView = (x, y) => x > -60 && y > -30 && x < this.w + 60 && y < this.h + 30;
    // symbols go down first, so lettering can keep clear of them
    for (const it of items) {
      const { f } = it, [x, y] = this.toScreen(f.x, f.y); it.x = x; it.y = y;
      if (!inView(x, y) && f.kind !== 'river' && f.kind !== 'upland') { it.off = true; continue; }
      it.dim = it.p < cut && !it.forced;
      if (f.kind === 'town') { const r = it.rankTown < 6 ? 3.6 : it.rankTown < 22 ? 2.7 : 2; it.r = r; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = it.rankTown < 6 ? pal.sym : pal.halo; ctx.globalAlpha = 1; ctx.fill(); ctx.strokeStyle = pal.sym; ctx.lineWidth = 1.3; ctx.stroke(); taken.push([x - r, y - r, x + r, y + r]); }
      if (f.kind === 'hill' && (!it.dim || z > 1.6)) { const r = 2.6 + f.size * 1.8; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8); ctx.lineTo(x - r, y + r * 0.8); ctx.closePath(); ctx.fillStyle = pal.sym; ctx.fill(); it.r = r; taken.push([x - r, y - r, x + r, y + r]); }
      if (it.forced && f.kind !== 'river' && f.kind !== 'upland') { ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.strokeStyle = pal.pickRing; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = pal.pick; ctx.lineWidth = 2; ctx.stroke(); }
    }
    for (const it of items) {
      if (it.off || it.dim) continue;
      const { f, name } = it, text = this.textFor(f, name); if (!text) continue;
      const color = pal.names[name.morphs.reduce((a, m) => Math.min(a, m.lang.index), 9)], under = it.forced, up = small ? 0.94 : 1, plus = it.forced ? 1.5 : 0;
      if (f.kind === 'river') { this.letterRiver(it, text, color, taken, hit, up); continue; }
      const style = {
        town: it.rankTown < 6 ? [`700 ${17 * up}px ${SERIF}`, 0] : it.rankTown < 22 ? [`400 ${15 * up}px ${SERIF}`, 0] : [`400 ${13.5 * up}px ${SERIF}`, 0],
        hill: [`500 ${(12.6 + f.size * 2.2) * up}px ${SANS}`, 0.1], upland: [`500 ${15 * up}px ${SANS}`, z > 1.4 ? 5 : 3.4], lake: [`italic 400 ${14 * up}px ${SERIF}`, 0], bay: [`italic 400 ${(13.5 + f.size * 2.5) * up}px ${SERIF}`, 0.3],
        head: [`500 ${13 * up}px ${SANS}`, 0], isle: [`500 ${(12.6 + f.size * 2) * up}px ${SANS}`, 0],
      }[f.kind];
      const [font, sp] = style, w = this.width(text, font, sp), h = parseFloat(font.match(/([\d.]+)px/)[1]), r = (it.r || 0) + (it.forced ? 11 : 3);
      const opts = f.kind === 'upland' || f.kind === 'bay' ? [['center', 0, h * 0.35], ['center', 0, -h * 0.7], ['center', 0, h * 1.3]]
        : f.kind === 'head' ? (Math.cos(f.faces) > 0 ? [['left', 6, h * 0.3], ['left', 6, -h * 0.6], ['center', 0, h * 1.4]] : [['right', -6, h * 0.3], ['right', -6, -h * 0.6], ['center', 0, h * 1.4]])
        : f.kind === 'isle' ? (() => { const q = Math.sqrt(f.area * 0.866 / Math.PI) * this.view.k; return [['left', q + 5, h * 0.3], ['right', -q - 5, h * 0.3], ['center', 0, q + h + 1], ['center', 0, -q - 5]]; })()
        : f.kind === 'lake' ? [['center', 0, h * 0.3], ['left', 9, -5], ['right', -9, h], ['center', 0, h * 1.6]]
        : [['left', r + 2, h * 0.32], ['right', -r - 2, h * 0.32], ['center', 0, -r - 3], ['center', 0, r + h * 0.8], ['left', r, -h * 0.35], ['left', r, h * 0.95], ['right', -r, -h * 0.35], ['right', -r, h * 0.95]];
      const keep = it.forced ? opts.length : 0; let done = false;
      for (let i = 0; i < opts.length + (keep ? 1 : 0); i++) {
        const force = i === opts.length, [al, ox, oy] = opts[force ? 0 : i], X = it.x + ox, Y = it.y + oy, x0 = al === 'left' ? X : al === 'right' ? X - w : X - w / 2;
        const b = [x0 - 2, Y - h * 0.78, x0 + w + 2, Y + h * 0.26];
        if (!force && (hit(b) || b[0] < 2 || b[2] > this.w - 2)) continue;
        if (this.mask && this.mask.some(m => b[0] < m[2] && b[2] > m[0] && b[1] < m[3] && b[3] > m[1]) && !force) continue;
        taken.push(b); this.boxes.push({ id: f.id, b }); this.label(text, X, Y, { font, color, align: al, spacing: sp, under: it.forced, halo: it.forced ? 5 : 3.4 }); done = true; break;
      }
      if (!done && it.r) this.boxes.push({ id: f.id, b: [it.x - 6, it.y - 6, it.x + 6, it.y + 6] });
    }
    for (const it of items) if (!it.off && (it.r || it.f.kind === 'isle' || it.f.kind === 'lake')) this.boxes.push({ id: it.f.id, b: [it.x - 9, it.y - 9, it.x + 9, it.y + 9], weak: true });
  }

  // River names follow their rivers.
  letterRiver(it, text, color, taken, hit, up) {
    const { ctx, pal } = this, f = it.f, size = (13 + f.size * 3) * up, font = `italic 400 ${size}px ${SERIF}`, sp = 0.6, chars = [...text.normalize('NFC')];
    ctx.font = font; const cw = chars.map(c => ctx.measureText(c).width + (c === ' ' ? 2.5 : sp)), w = cw.reduce((a, b) => a + b, 0);
    let pts = this.courses.get(f.id).map(p => this.toScreen(p[0], p[1]));
    if (pts[0][0] > pts[pts.length - 1][0]) pts = pts.slice().reverse();
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = len[len.length - 1]; if (L < w * 1.04 && !it.forced) return;
    const at = s => { let i = 1, z = pts.length - 1; while (i < z) { const m = (i + z) >> 1; if (len[m] < s) i = m + 1; else z = m; } const t = clamp((s - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]), 0, 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; };
    const smooth = s => { let x = 0, y = 0, n = 0; for (let o = -14; o <= 14; o += 7) { const p = at(clamp(s + o, 0, L)); x += p[0]; y += p[1]; n++; } return [x / n, y / n]; };
    let best = null; const spots = [];
    for (const lift of [-size * 0.3, size * 0.92]) for (let s = 4; s + w < L - 4; s += Math.max(6, L / 40)) {
      let bend = 0, prev = null, bad = false; const mid = [];
      for (let q = 0; q <= 8; q++) {
        const a = smooth(s + w * q / 8), b = smooth(Math.min(L, s + w * q / 8 + 6)), t = Math.atan2(b[1] - a[1], b[0] - a[0]);
        if (prev !== null) bend += Math.abs(Math.atan2(Math.sin(t - prev), Math.cos(t - prev))); prev = t;
        const X = a[0] - Math.sin(t) * lift * -1, Y = a[1] + Math.cos(t) * lift; mid.push([X, Y, t]);
        if (Math.abs(t) > 1.75 || (mid.length > 1 && Math.abs(Math.atan2(Math.sin(t - mid[mid.length - 2][2]), Math.cos(t - mid[mid.length - 2][2]))) > 0.5)) bad = true;
        if (X < 4 || Y < 14 || X > this.w - 4 || Y > this.h - 4) bad = true;
        const B = [X - size * 0.45, Y - size * 0.75, X + size * 0.45, Y + size * 0.3]; if (hit(B) || (this.mask && this.mask.some(m => B[0] < m[2] && B[2] > m[0] && B[1] < m[3] && B[3] > m[1]))) bad = true;
      }
      if (bad) continue;
      const cost = bend + Math.abs((s + w / 2) / L - 0.45) * 0.8 + (lift > 0 ? 0.25 : 0) + Math.abs(mid[4][2]) * 0.25;
      if (cost < 3.4) spots.push({ cost, s, lift });
    }
    // letters must not bunch up on the inside of a bend
    const set = ({ s, lift }) => chars.map((c, i) => { const o = s + cw[i] / 2, a = smooth(o - 4), b = smooth(o + 4), m = smooth(o), t = Math.atan2(b[1] - a[1], b[0] - a[0]); s += cw[i]; return [c, m[0] + Math.sin(t) * -lift, m[1] + Math.cos(t) * lift, t]; });
    const even = g => g.every((q, i) => !i || Math.hypot(q[1] - g[i - 1][1], q[2] - g[i - 1][2]) > (cw[i] + cw[i - 1]) / 2 * 0.74);
    let glyphs = null; for (const c of spots.sort((a, b) => a.cost - b.cost).slice(0, 14)) { const g = set(c); if (even(g)) { best = c; glyphs = g; break; } }
    if (!best) {
      if (!it.forced) return;
      const p = at(L * 0.45); this.label(text, p[0] + 10, p[1] - 8, { font, color, align: 'left', under: true, halo: 5 }); const b = [p[0] + 8, p[1] - 8 - size, p[0] + 12 + w, p[1]]; taken.push(b); this.boxes.push({ id: f.id, b }); return;
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = font; ctx.lineJoin = 'round';
    for (const pass of [0, 1]) for (const [c, x, y, t] of glyphs) { ctx.save(); ctx.translate(x, y); ctx.rotate(t); if (pass) { ctx.fillStyle = color; ctx.fillText(c, 0, 0); } else { ctx.strokeStyle = pal.halo; ctx.lineWidth = it.forced ? 5 : 3.2; ctx.strokeText(c, 0, 0); } ctx.restore(); }
    for (const [, x, y] of glyphs) { const b = [x - size * 0.45, y - size * 0.8, x + size * 0.45, y + size * 0.3]; taken.push(b); this.boxes.push({ id: f.id, b }); }
  }

  // One word, as every district says it. Neighbours who agree share one label.
  letterWords() {
    const { world, pal } = this, P = world.parishes, said = P.map(p => { const e = this.dialectAt(p.id, this.year); if (!e) return null; const form = e.dialect.say(this.word); return { lang: e.lang, key: e.lang.index + plain(form), text: spell(form, 'scholar'), ipa: ipa(form) }; });
    const seen = new Set(), groups = [];
    for (const p of P) { if (!said[p.id] || seen.has(p.id)) continue; const g = [p.id]; seen.add(p.id); for (let i = 0; i < g.length; i++) for (const l of P[g[i]].links) if (!seen.has(l.to) && said[l.to]?.key === said[p.id].key && !(l.cost > 40)) { seen.add(l.to); g.push(l.to); } groups.push(g); }
    const taken = [];
    for (const g of groups.sort((a, b) => b.length - a.length)) {
      const cx = g.reduce((s, i) => s + P[i].x, 0) / g.length, cy = g.reduce((s, i) => s + P[i].y, 0) / g.length, c = g.reduce((b, i) => (P[i].x - cx) ** 2 + (P[i].y - cy) ** 2 < (P[b].x - cx) ** 2 + (P[b].y - cy) ** 2 ? i : b, g[0]);
      const s = said[c], size = clamp(14 + Math.sqrt(g.length) * 3.6, 16, 34), font = `400 ${size}px ${SERIF}`, w = this.width(s.ipa, font), [x, y] = this.toScreen(P[c].x, P[c].y);
      for (const dy of [0, -size, size, -size * 1.8, size * 1.8]) { const b = [x - w / 2 - 3, y + dy - size * 0.8, x + w / 2 + 3, y + dy + size * 0.3]; if (taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])) continue; taken.push(b); this.label(s.ipa, x, y + dy, { font, color: pal.names[s.lang.index], halo: 4.5 }); break; }
    }
    this.wordStats = { ways: new Set(said.filter(Boolean).map(s => s.key)).size };
  }

  // ---- hands -----------------------------------------------------------------------------------------
  hitTest(x, y, slack = 4) {
    let best = null;
    for (const { id, b, weak } of this.boxes) { const dx = Math.max(b[0] - x, 0, x - b[2]), dy = Math.max(b[1] - y, 0, y - b[3]), d = Math.hypot(dx, dy) + (weak ? 2 : 0); if (d <= slack + (weak ? 2 : 0) && (!best || d < best.d)) best = { id, d }; }
    if (best) return best.id;
    if (this.mode === 'words' || !this.world) return null;
    const [wx, wy] = this.toWorld(x, y); let r = null, rd = (slack + 4) / this.view.k;
    for (const [id, pts] of this.courses) if (nameAt(this.world.features[id], this.year)) for (const p of pts) { const d = Math.hypot(p[0] - wx, p[1] - wy); if (d < rd) { rd = d; r = id; } }
    return r;
  }
  listen() {
    const el = this.el, pts = new Map(); let start = null, moved = false, gap = 0;
    const pos = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    el.addEventListener('pointerdown', e => { if (!this.world) return; cancelAnimationFrame(this.anim); el.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); moved = pts.size > 1; start = { p: pos(e), v: { ...this.view } }; gap = 0; });
    el.addEventListener('pointermove', e => {
      if (!this.world) return; const p = pos(e);
      if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') { const id = this.hitTest(...p); if (id !== this.hover) { this.hover = id; el.style.cursor = id === null ? '' : 'pointer'; this.draw(); this.onHover?.(id); } } return; }
      pts.set(e.pointerId, p);
      if (pts.size === 2) { const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.zoomBy(g / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = g; moved = true; return; }
      const dx = p[0] - start.p[0], dy = p[1] - start.p[1]; if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true; this.touched = true; this.view = { ...this.view, x: start.v.x - dx / this.view.k, y: start.v.y - dy / this.view.k }; this.keep(); this.draw();
    });
    const up = e => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (!moved && e.type === 'pointerup') this.onPick?.(this.hitTest(...pos(e), e.pointerType === 'mouse' ? 4 : 12)); if (pts.size === 1) { start = { p: [...pts.values()][0], v: { ...this.view } }; } gap = 0; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => { if (this.hover !== null) { this.hover = null; this.draw(); } });
    el.addEventListener('wheel', e => { if (!this.world) return; e.preventDefault(); this.zoomBy(Math.exp(-clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.012 : 0.0022)), ...pos(e)); }, { passive: false });
    el.addEventListener('dblclick', e => { if (this.world) this.zoomBy(1.8, ...pos(e)); });
    el.addEventListener('keydown', e => {
      const s = 60 / this.view.k, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
      if (m && this.world) { e.preventDefault(); this.touched = true; this.view.x += m[0]; this.view.y += m[1]; this.keep(); this.draw(); }
      if (e.key === '+' || e.key === '=') this.zoomBy(1.4); if (e.key === '-') this.zoomBy(1 / 1.4); if (e.key === '0') this.fit();
    });
  }
}
export { gloss, eventAt };

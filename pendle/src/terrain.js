// The ground. An island is lifted out of the sea and worn down by its own rivers.
//
// Rivers cut in proportion to how much water they carry and how steep they are:
//     dh/dt = U - K * A^m * slope
// solved implicitly from the sea upward (Braun & Willett 2013), on a jittered
// hexagonal lattice so that valleys do not line up with a grid. K depends on the
// rock exposed at each point, and the rock comes from tilted, folded beds, so hard
// bands stand up as ridges and soft ones become vales.

import { Rng, makeNoise } from './rng.js';

export const ROCKS = {
  granite:   { k: 0.42, look: ['grey'],           name: 'granite' },
  slate:     { k: 0.55, look: ['black', 'blue'],  name: 'slate' },
  basalt:    { k: 0.48, look: ['black'],          name: 'basalt' },
  redstone:  { k: 1.00, look: ['red'],            name: 'red sandstone' },
  chalk:     { k: 0.80, look: ['white', 'bright'], name: 'chalk' },
  limestone: { k: 0.72, look: ['white', 'grey'],  name: 'limestone' },
  greensand: { k: 1.45, look: ['green'],          name: 'greensand' },
  clay:      { k: 2.10, look: ['brown', 'green'], name: 'clay' },
  grit:      { k: 0.68, look: ['brown', 'grey'],  name: 'gritstone' },
};

const SQ = Math.sqrt(3) / 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function lattice(nx, ny, size, rng) {
  // `size` is the spacing in world units; the world is measured on the fine lattice.
  const n = nx * ny, x = new Float32Array(n), y = new Float32Array(n);
  const nb = new Int32Array(n * 6).fill(-1), nd = new Float32Array(n * 6);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, edge = i === 0 || j === 0 || i === nx - 1 || j === ny - 1;
    const jx = edge ? 0 : rng.range(-0.34, 0.34), jy = edge ? 0 : rng.range(-0.34, 0.34);
    x[k] = (i + (j & 1 ? 0.5 : 0) + jx) * size;
    y[k] = (j * SQ + jy) * size;
  }
  const even = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  const odd = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, off = j & 1 ? odd : even;
    for (let e = 0; e < 6; e++) {
      const a = i + off[e][0], b = j + off[e][1];
      if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const q = b * nx + a;
      nb[k * 6 + e] = q;
      nd[k * 6 + e] = Math.hypot(x[k] - x[q], y[k] - y[q]);
    }
  }
  return { nx, ny, n, size, x, y, nb, nd };
}

// Binary heap keyed by a float array, reused between calls.
class Heap {
  constructor(n) { this.id = new Int32Array(n + 1); this.key = new Float64Array(n + 1); this.len = 0; }
  push(id, key) {
    let i = ++this.len;
    const K = this.key, I = this.id;
    while (i > 1) { const p = i >> 1; if (K[p] <= key) break; K[i] = K[p]; I[i] = I[p]; i = p; }
    K[i] = key; I[i] = id;
  }
  pop() {
    const K = this.key, I = this.id, top = I[1], k = K[this.len], id = I[this.len--], n = this.len;
    let i = 1;
    for (;;) {
      let c = i << 1; if (c > n) break;
      if (c < n && K[c + 1] < K[c]) c++;
      if (K[c] >= k) break;
      K[i] = K[c]; I[i] = I[c]; i = c;
    }
    K[i] = k; I[i] = id;
    return top;
  }
}

// Priority-flood (Barnes 2014): walks inland from the sea, so that every hollow is
// given an outlet. Returns nodes ordered from the sea up, and each one's way down.
export function route(mesh, h, sea, work = {}) {
  const { n, nb, nd } = mesh;
  const fill = work.fill ||= new Float64Array(n), order = work.order ||= new Int32Array(n);
  const rec = work.rec ||= new Int32Array(n), dist = work.dist ||= new Float32Array(n);
  const seen = work.seen ||= new Uint8Array(n), heap = work.heap ||= new Heap(n);
  seen.fill(0); heap.len = 0;
  let m = 0;
  for (let k = 0; k < n; k++) if (sea[k]) { seen[k] = 1; fill[k] = h[k]; rec[k] = k; }
  for (let k = 0; k < n; k++) if (sea[k]) for (let e = 0; e < 6; e++) {
    const q = nb[k * 6 + e];
    if (q >= 0 && !seen[q]) { seen[q] = 1; fill[q] = Math.max(h[q], 1e-7); rec[q] = k; dist[q] = nd[k * 6 + e]; heap.push(q, fill[q]); }
  }
  while (heap.len) {
    const k = heap.pop();
    order[m++] = k;
    for (let e = 0; e < 6; e++) {
      const q = nb[k * 6 + e];
      if (q < 0 || seen[q]) continue;
      seen[q] = 1;
      fill[q] = h[q] > fill[k] ? h[q] : fill[k] + 1e-7;
      rec[q] = k; dist[q] = nd[k * 6 + e];
      heap.push(q, fill[q]);
    }
  }
  // Where the ground falls more than one way, water takes the steepest.
  for (let i = 0; i < m; i++) {
    const k = order[i];
    let best = 0, to = rec[k], d = dist[k];
    for (let e = 0; e < 6; e++) {
      const q = nb[k * 6 + e];
      if (q < 0) continue;
      const s = (fill[k] - (sea[q] ? 0 : fill[q])) / nd[k * 6 + e];
      if (s > best) { best = s; to = q; d = nd[k * 6 + e]; }
    }
    rec[k] = to; dist[k] = d;
  }
  work.count = m;
  return work;
}

function drain(mesh, w, sea) {
  const area = w.area ||= new Float32Array(mesh.n);
  const cell = mesh.size * mesh.size * SQ;
  area.fill(cell);
  for (let i = w.count - 1; i >= 0; i--) { const k = w.order[i]; area[w.rec[k]] += area[k]; }
  return area;
}

/** Generates the island. A generator, so a page can draw it as it rises. */
export function* raise(seed, opts = {}) {
  const NX = opts.nx || 320, NY = opts.ny || 270; // fine lattice
  const W = NX, H = NY * SQ;
  const rng = new Rng(seed).fork('ground');
  const shape = makeNoise(rng.fork('shape')), warp = makeNoise(rng.fork('warp'));
  const range = makeNoise(rng.fork('range')), fold = makeNoise(rng.fork('fold'));

  // A few overlapping swells along one structural axis make a coast with gulfs in it.
  const strike = rng.range(-0.9, 0.9) + (rng.chance(0.3) ? Math.PI / 2 : 0);
  const ca = Math.cos(strike), sa = Math.sin(strike);
  const swells = [];
  const count = rng.int(3, 5);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1) - 0.5) * 2, r = rng.range(0.17, 0.27);
    const off = rng.range(-0.15, 0.15);
    swells.push({ x: 0.5 + ca * t * 0.24 - sa * off, y: 0.5 + sa * t * 0.22 + ca * off, r, s: rng.range(0.8, 1.2) });
  }
  const islets = [];
  const landness = (px, py) => {
    const u0 = px / W, v0 = py / H;
    const u = u0 + 0.05 * warp.fbm(u0 * 3.1 + 5, v0 * 2.6, 4), v = v0 + 0.06 * warp.fbm(u0 * 3.1, v0 * 2.6 + 9, 4);
    let s = 0;
    for (const w of swells) { const d2 = ((u - w.x) ** 2 * 1.25 + (v - w.y) ** 2) / (w.r * w.r); s += w.s * Math.exp(-d2 * 1.1); }
    s = s - 0.43 + 0.74 * shape.fbm(u0 * 4.6, v0 * 3.9, 6, 0.5);
    for (const i of islets) { const d2 = ((u - i.x) ** 2 * 1.4 + (v - i.y) ** 2) / (i.r * i.r); if (d2 < 6) s = Math.max(s, i.s * Math.exp(-d2) - 0.16 + 0.12 * shape(u0 * 26, v0 * 23)); }
    const margin = Math.min(u0, 1 - u0, (v0) * 1.0, (1 - v0) * 1.0);
    return s - 1.6 * smooth(0.085, 0.0, margin);
  };

  // Skerries and islets, dropped into the shallows.
  const isleRng = rng.fork('islets'), isleCount = isleRng.int(5, 11);
  for (let t = 0; t < 900 && islets.length < isleCount; t++) {
    const x = isleRng.range(0.1, 0.9), y = isleRng.range(0.12, 0.88), L = landness(x * W, y * H);
    if (L > -0.16 || L < -0.5 || islets.some(i => Math.hypot(i.x - x, i.y - y) < 0.07)) continue;
    islets.push({ x, y, r: isleRng.range(0.012, 0.03), s: isleRng.range(0.32, 0.55) });
  }

  // The rock: beds laid flat, then tilted across the island and gently folded.
  const names = rng.shuffle(['slate', 'redstone', 'limestone', 'clay', 'greensand', 'chalk', 'grit']);
  const beds = names.slice(0, 6).map(name => ({ name, thick: rng.range(0.7, 1.3) }));
  const total = beds.reduce((s, b) => s + b.thick, 0);
  const dipA = strike + Math.PI / 2 * (rng.chance(0.5) ? 1 : -1) + rng.range(-0.5, 0.5);
  const dx = Math.cos(dipA), dy = Math.sin(dipA);
  const plutons = Array.from({ length: rng.int(1, 3) }, () => ({
    x: rng.range(0.3, 0.7) * W, y: rng.range(0.3, 0.7) * H, r: rng.range(0.05, 0.1) * W, name: rng.chance(0.65) ? 'granite' : 'basalt',
  }));
  const rockIds = [...beds.map(b => b.name), 'granite', 'basalt'];
  const RK = rockIds.map(r => ROCKS[r].k);
  const foldAt = (px, py) => 0.13 * fold.fbm(px / W * 2.4, py / H * 2.0, 3);
  const pluton = (px, py) => {
    for (const p of plutons) {
      const d = Math.hypot(px - p.x, py - p.y) / p.r + 0.5 * fold.fbm(px / W * 7, py / H * 6, 3);
      if (d < 1) return beds.length + (p.name === 'granite' ? 0 : 1);
    }
    return -1;
  };
  const makeBeds = mesh => {
    const base = new Float32Array(mesh.n), intr = new Int8Array(mesh.n);
    for (let k = 0; k < mesh.n; k++) {
      const px = mesh.x[k], py = mesh.y[k];
      base[k] = 0.5 + ((px / W - 0.5) * dx + (py / H - 0.5) * dy) * 0.95 + foldAt(px, py);
      intr[k] = pluton(px, py);
    }
    return { base, intr };
  };
  const rockAt = (b, k, z) => {
    if (b.intr[k] >= 0) return b.intr[k];
    let q = clamp(b.base[k] + z * 0.16, 0, 0.9999) * total;
    for (let i = 0; i < beds.length; i++) { q -= beds[i].thick; if (q < 0) return i; }
    return beds.length - 1;
  };

  const grain = [rng.range(2.6, 3.4), rng.range(4.2, 5.8)];
  const M = 0.45, DT = 1;
  const erode = function* (mesh, h, up, sea, bed, steps, kScale, label) {
    const w = {}, { n, nb } = mesh, lap = new Float32Array(n);
    for (let s = 0; s < steps; s++) {
      route(mesh, h, sea, w);
      const A = drain(mesh, w, sea);
      for (let i = 0; i < w.count; i++) {
        const k = w.order[i], r = w.rec[k];
        const hr = sea[r] ? 0 : h[r];
        const F = kScale * RK[rockAt(bed, k, h[k])] * DT * Math.pow(A[k], M) / w.dist[k];
        const h0 = Math.max(h[k], w.fill[k]) + up[k] * DT;
        h[k] = (h0 + F * hr) / (1 + F);
      }
      // Soil creeps downhill and rounds off the ridges.
      const D = 0.07 / (mesh.size * mesh.size) * (mesh.size > 1 ? 1.6 : 1);
      for (let k = 0; k < n; k++) {
        if (sea[k]) { lap[k] = 0; continue; }
        let t = 0; for (let e = 0; e < 6; e++) { const q = nb[k * 6 + e]; t += (q < 0 || sea[q] ? 0 : h[q]) - h[k]; }
        lap[k] = t / 6;
      }
      for (let k = 0; k < n; k++) h[k] += D * 2.2 * lap[k];
      if (s % 3 === 2) yield { label, mesh, h, sea, step: s / steps };
    }
    return w;
  };

  const setup = mesh => {
    const up = new Float32Array(mesh.n), sea = new Uint8Array(mesh.n), h = new Float32Array(mesh.n);
    for (let k = 0; k < mesh.n; k++) {
      const px = mesh.x[k], py = mesh.y[k], L = landness(px, py);
      const i = k % mesh.nx, j = (k / mesh.nx) | 0;
      if (L <= 0 || i === 0 || j === 0 || i === mesh.nx - 1 || j === mesh.ny - 1) { sea[k] = 1; h[k] = L * 0.5; continue; }
      const u = px / W - 0.5, v = py / H - 0.5, along = u * ca + v * sa, across = -u * sa + v * ca;
      const ridge = range.ridge(along * grain[0] + 3, across * grain[1] + 1, 3);
      up[k] = smooth(0.0, 0.55, L) * (0.07 + 1.1 * Math.pow(ridge, 5)) + 0.022;
      h[k] = 0.02 + 0.05 * (0.5 + 0.5 * shape(px * 0.21, py * 0.21));
    }
    return { up, sea, h };
  };

  // Coarse lattice first for the big valleys, then the fine one for their branches.
  const coarse = lattice(NX >> 1, NY >> 1, 2, rng.fork('coarse'));
  const c = setup(coarse), cb = makeBeds(coarse);
  yield* erode(coarse, c.h, c.up.map(u => u * 0.055), c.sea, cb, 90, 0.05, 'rising');

  const mesh = lattice(NX, NY, 1, rng.fork('fine'));
  const f = setup(mesh), fb = makeBeds(mesh), { h, sea } = f;
  const jitter = makeNoise(rng.fork('jitter'));
  for (let k = 0; k < mesh.n; k++) if (!sea[k]) {
    h[k] = Math.max(0.004, sample(coarse, c.h, c.sea, mesh.x[k], mesh.y[k]) + 0.03 * jitter(mesh.x[k] * 0.6, mesh.y[k] * 0.6));
  }
  yield* erode(mesh, h, f.up.map(u => u * 0.055), sea, fb, 42, 0.05, 'wearing');

  // Scale to metres, then let the sea rise a little and drown the valley mouths.
  let top = 0; for (let k = 0; k < mesh.n; k++) if (!sea[k] && h[k] > top) top = h[k];
  const peak = rng.range(780, 1340), drown = rng.range(0.006, 0.016);
  const rock = new Uint8Array(mesh.n);
  for (let k = 0; k < mesh.n; k++) {
    rock[k] = rockAt(fb, k, sea[k] ? 0 : h[k]);
    h[k] = sea[k] ? h[k] * 200 - 4 : (h[k] / top - drown) * peak / (1 - drown);
  }
  tidyCoast(mesh, h, sea);

  // Ice: some high valleys were scooped below their own lips, and hold lakes.
  const w = {};
  route(mesh, h, sea, w); drain(mesh, w, sea);
  const lakesWanted = rng.int(3, 7);
  scoop(mesh, h, sea, w, rng.fork('ice'), lakesWanted, peak);
  route(mesh, h, sea, w);
  const area = drain(mesh, w, sea);
  const lake = new Uint8Array(mesh.n), level = new Float32Array(mesh.n);
  for (let k = 0; k < mesh.n; k++) { level[k] = sea[k] ? 0 : w.fill[k]; if (!sea[k] && w.fill[k] - h[k] > 1.2) lake[k] = 1; }

  return {
    seed, mesh, W, H, h, sea, lake, level, area, rec: w.rec, order: w.order.slice(0, w.count),
    rock, rockIds, peak, strike, kmPerUnit: rng.range(0.42, 0.55),
  };
}

// Sea floods whatever is below zero and joined to it; specks of land are drowned.
function tidyCoast(mesh, h, sea) {
  const { n, nb } = mesh, stack = [];
  for (let k = 0; k < n; k++) if (sea[k]) stack.push(k);
  while (stack.length) {
    const k = stack.pop();
    for (let e = 0; e < 6; e++) { const q = nb[k * 6 + e]; if (q >= 0 && !sea[q] && h[q] <= 0) { sea[q] = 1; stack.push(q); } }
  }
  const mark = new Int32Array(n);
  let id = 0;
  for (let s = 0; s < n; s++) if (!sea[s] && !mark[s]) {
    const comp = [s]; mark[s] = ++id;
    for (let i = 0; i < comp.length; i++) for (let e = 0; e < 6; e++) { const q = nb[comp[i] * 6 + e]; if (q >= 0 && !sea[q] && !mark[q]) { mark[q] = id; comp.push(q); } }
    if (comp.length < 14) for (const k of comp) { sea[k] = 1; h[k] = -3; }
  }
  for (let k = 0; k < n; k++) if (!sea[k] && h[k] < 1) h[k] = 1;
}

function scoop(mesh, h, sea, w, rng, wanted, peak) {
  const { n, x, y } = mesh, done = [];
  const up = new Int32Array(n).fill(-1);
  for (let i = 0; i < w.count; i++) { const k = w.order[i], r = w.rec[k]; if (!sea[r] && (up[r] < 0 || w.area[k] > w.area[up[r]])) up[r] = k; }
  const spots = [];
  for (let i = 0; i < w.count; i++) {
    const k = w.order[i];
    if (w.area[k] > 90 && w.area[k] < 900 && h[k] > peak * 0.05 && h[k] < peak * 0.38) spots.push(k);
  }
  const tries = rng.shuffle(spots).slice(0, 260);
  for (const out of tries) {
    if (done.length >= wanted) break;
    if (done.some(d => Math.hypot(x[d] - x[out], y[d] - y[out]) < 26)) continue;
    const len = rng.int(9, 22), path = [out];
    while (path.length < len && up[path[path.length - 1]] >= 0) path.push(up[path[path.length - 1]]);
    if (path.length < 8) continue;
    const L = h[out], head = h[path[path.length - 1]];
    // Only where valley sides rise steeply does a lake read as a lake.
    if (head - L > peak * 0.12) continue;
    const wide = rng.range(1.5, 2.7), touched = new Map();
    path.forEach((k, i) => {
      if (i === 0) return;
      const t = i / path.length, r = wide * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)) ** 0.6;
      const R = Math.ceil(r) + 1, ci = k % mesh.nx, cj = (k / mesh.nx) | 0;
      for (let b = cj - R; b <= cj + R; b++) for (let a = ci - R; a <= ci + R; a++) {
        if (a < 1 || b < 1 || a >= mesh.nx - 1 || b >= mesh.ny - 1) continue;
        const q = b * mesh.nx + a, d = Math.hypot(x[q] - x[k], y[q] - y[k]);
        if (d < r && !sea[q]) { const depth = 34 * (1 - (d / r) ** 2) * Math.sin(Math.PI * t) + 3; touched.set(q, Math.max(touched.get(q) || 0, depth)); }
      }
    });
    touched.delete(out);
    for (const [q, d] of touched) h[q] = Math.min(h[q], L - d);
    done.push(out);
  }
}

// Height at any point: barycentric over the lattice triangle that holds it.
export function sample(mesh, h, sea, px, py) {
  const j0 = Math.round(py / (SQ * mesh.size)), i0 = Math.round(px / mesh.size - (j0 & 1 ? 0.5 : 0));
  let s = 0, ws = 0;
  for (let j = j0 - 2; j <= j0 + 2; j++) for (let i = i0 - 2; i <= i0 + 2; i++) {
    if (i < 0 || j < 0 || i >= mesh.nx || j >= mesh.ny) continue;
    const k = j * mesh.nx + i, d2 = ((mesh.x[k] - px) ** 2 + (mesh.y[k] - py) ** 2) / (mesh.size * mesh.size);
    const w = Math.exp(-d2 * 2.2); s += w * (sea && sea[k] ? 0 : h[k]); ws += w;
  }
  return ws ? s / ws : 0;
}

export function raiseNow(seed, opts) {
  const it = raise(seed, opts);
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}

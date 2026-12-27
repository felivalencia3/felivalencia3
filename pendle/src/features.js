// Reading the land: which things stand out enough to need a name, and what is true of
// each of them. Nobody names a river "black water" here unless it runs over dark rock.

import { Rng, makeNoise } from './rng.js';
import { ROCKS } from './terrain.js';

const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

export function survey(land) {
  const { mesh, h, sea, lake, area, rec, order, rock, rockIds, peak, W, H } = land;
  const { n, nb, nd, x, y, nx } = mesh;
  const rng = new Rng(land.seed).fork('features');
  const features = [];
  const add = f => { f.id = features.length; features.push(f); return f; };

  // --- land masses
  const mass = new Int16Array(n).fill(-1), masses = [];
  for (let s = 0; s < n; s++) if (!sea[s] && mass[s] < 0) {
    const nodes = [s]; mass[s] = masses.length;
    for (let i = 0; i < nodes.length; i++) for (let e = 0; e < 6; e++) { const q = nb[nodes[i] * 6 + e]; if (q >= 0 && !sea[q] && mass[q] < 0) { mass[q] = masses.length; nodes.push(q); } }
    masses.push(nodes);
  }
  const mainId = masses.reduce((b, m, i) => m.length > masses[b].length ? i : b, 0);

  // --- distance from the coast, both ways (positive inland)
  const shore = new Float32Array(n).fill(1e9), queue = [];
  for (let k = 0; k < n; k++) for (let e = 0; e < 6; e++) { const q = nb[k * 6 + e]; if (q >= 0 && sea[q] !== sea[k]) { shore[k] = 0.5; queue.push(k); break; } }
  for (let i = 0; i < queue.length; i++) { const k = queue[i]; for (let e = 0; e < 6; e++) { const q = nb[k * 6 + e]; if (q >= 0 && shore[q] > shore[k] + 1) { shore[q] = shore[k] + 1; queue.push(q); } } }

  const slope = new Float32Array(n);
  for (let k = 0; k < n; k++) if (!sea[k]) { let s = 0; for (let e = 0; e < 6; e++) { const q = nb[k * 6 + e]; if (q >= 0) s = Math.max(s, Math.abs(h[k] - Math.max(0, h[q])) / nd[k * 6 + e]); } slope[k] = s; }
  const lookOf = nodes => {
    const c = {}; for (const k of nodes) { const r = rockIds[rock[k]]; c[r] = (c[r] || 0) + 1; }
    const [r] = Object.entries(c).sort((a, b) => b[1] - a[1])[0] || ['clay'];
    return { rock: r, look: ROCKS[r].look };
  };
  const around = (cx, cy, r, f) => {
    const R = Math.ceil(r) + 1, j0 = Math.round(cy / 0.8660254), i0 = Math.round(cx);
    for (let j = Math.max(0, j0 - R); j <= Math.min(mesh.ny - 1, j0 + R); j++) for (let i = Math.max(0, i0 - R); i <= Math.min(nx - 1, i0 + R); i++) {
      const k = j * nx + i; if ((x[k] - cx) ** 2 + (y[k] - cy) ** 2 <= r * r) f(k);
    }
  };

  // --- rivers: follow the larger branch upstream; the smaller one gets its own name
  const kids = Array.from({ length: n }, () => null);
  for (let i = 0; i < order.length; i++) { const k = order[i], r = rec[k]; if (!sea[r]) (kids[r] ||= []).push(k); }
  const rivers = [], riverOf = new Int16Array(n).fill(-1);
  const heads = [];
  for (let i = 0; i < order.length; i++) if (sea[rec[order[i]]] && area[order[i]] > 260) heads.push([order[i], rec[order[i]], null]);
  while (heads.length) {
    const [mouth, into, parent] = heads.shift(), path = [into, mouth];
    let k = mouth;
    for (;;) {
      const up = (kids[k] || []).filter(q => area[q] > 26).sort((a, b) => area[b] - area[a]);
      if (!up.length) break;
      for (const q of up.slice(1)) if (area[q] > 230) heads.push([q, k, rivers.length]);
      k = up[0]; path.push(k);
    }
    let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(x[path[i]] - x[path[i - 1]], y[path[i]] - y[path[i - 1]]);
    rivers.push({ path, len, area: area[mouth], parent });
  }
  const named = rivers.map((r, i) => ({ r, i })).filter(({ r }) => r.len > 15).sort((a, b) => b.r.area - a.r.area).slice(0, 30);
  const riverFeature = {};
  for (const { r, i } of named) {
    const mid = r.path[Math.floor(r.path.length * 0.3)], a = r.path[1], z = r.path[r.path.length - 1];
    const chord = Math.hypot(x[a] - x[z], y[a] - y[z]);
    const f = add({
      kind: 'river', nodes: r.path, x: x[mid], y: y[mid], node: mid, len: r.len, area: r.area, ...lookOf(r.path),
      steep: (h[z] - h[a]) / r.len, bend: r.len / Math.max(1, chord), lakes: r.path.some(k => lake[k]), toSea: r.parent === null,
      size: clamp(Math.log(r.area / 230) / Math.log(20), 0.05, 1),
    });
    riverFeature[i] = f.id;
    for (const k of r.path) if (!sea[k] && riverOf[k] < 0) riverOf[k] = f.id;
  }
  for (const { r, i } of named) if (r.parent !== null && riverFeature[r.parent] !== undefined) features[riverFeature[i]].into = riverFeature[r.parent];

  // --- peaks, ranked by how far you must climb down before you can climb higher
  const idx = []; for (let k = 0; k < n; k++) if (!sea[k]) idx.push(k);
  idx.sort((a, b) => h[b] - h[a]);
  const root = new Int32Array(n).fill(-1), top = new Int32Array(n), prom = new Map();
  const find = k => { while (root[k] !== k) { root[k] = root[root[k]]; k = root[k]; } return k; };
  for (const k of idx) {
    root[k] = k; top[k] = k;
    for (let e = 0; e < 6; e++) {
      const q = nb[k * 6 + e]; if (q < 0 || root[q] < 0) continue;
      const a = find(k), b = find(q); if (a === b) continue;
      const [hi, lo] = h[top[a]] >= h[top[b]] ? [a, b] : [b, a];
      if (top[lo] !== k) prom.set(top[lo], h[top[lo]] - h[k]);
      root[lo] = hi;
    }
  }
  for (const k of idx) if (root[k] === k) prom.set(top[k], h[top[k]]);
  const peaks = [...prom].filter(([k, p]) => p > 28 && h[k] > 70 && shore[k] > 2).sort((a, b) => b[1] * (0.4 + h[b[0]] / peak) - a[1] * (0.4 + h[a[0]] / peak));
  const hills = [];
  for (const [k, p] of peaks) {
    if (hills.length >= 34) break;
    if (hills.some(f => Math.hypot(f.x - x[k], f.y - y[k]) < 10)) continue;
    const near = []; around(x[k], y[k], 4, q => { if (!sea[q]) near.push(q); });
    const steep = near.reduce((s, q) => s + slope[q], 0) / near.length;
    hills.push(add({
      kind: 'hill', x: x[k], y: y[k], node: k, height: Math.round(h[k]), prom: p, ...lookOf(near), steep,
      isolated: p / h[k] > 0.72, coastal: shore[k] < 9, size: clamp(0.15 + 0.5 * h[k] / peak + 0.5 * p / peak, 0, 1),
    }));
  }
  const byHeight = [...hills].sort((a, b) => b.height - a.height);
  byHeight.forEach((f, i) => { f.rank = i; });

  // --- uplands: broad high ground, labelled along its length
  const hiMark = new Uint8Array(n), uplands = [];
  for (const k of idx) if (h[k] > peak * 0.36 && !hiMark[k]) {
    const comp = [k]; hiMark[k] = 1;
    for (let i = 0; i < comp.length; i++) for (let e = 0; e < 6; e++) { const q = nb[comp[i] * 6 + e]; if (q >= 0 && !hiMark[q] && !sea[q] && h[q] > peak * 0.36) { hiMark[q] = 1; comp.push(q); } }
    if (comp.length > 260) uplands.push(comp);
  }
  for (const comp of uplands.sort((a, b) => b.length - a.length).slice(0, 4)) {
    let cx = 0, cy = 0; for (const k of comp) { cx += x[k]; cy += y[k]; } cx /= comp.length; cy /= comp.length;
    let sxx = 0, syy = 0, sxy = 0; for (const k of comp) { const a = x[k] - cx, b = y[k] - cy; sxx += a * a; syy += b * b; sxy += a * b; }
    const t = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(t), uy = Math.sin(t), bins = Array.from({ length: 7 }, () => [0, 0, 0]);
    const spread = Math.sqrt((sxx * ux * ux + 2 * sxy * ux * uy + syy * uy * uy) / comp.length);
    for (const k of comp) { const s = ((x[k] - cx) * ux + (y[k] - cy) * uy) / spread, b = bins[clamp(Math.floor((s + 1.6) / 3.2 * 7), 0, 6)], w = h[k]; b[0] += x[k] * w; b[1] += y[k] * w; b[2] += w; }
    const line = bins.filter(b => b[2]).map(b => [b[0] / b[2], b[1] / b[2]]);
    if (line.length < 4) continue;
    if (line[0][0] > line[line.length - 1][0]) line.reverse();
    const mid = line[line.length >> 1];
    let node = comp[0], bd = 1e9; for (const k of comp) { const d = (x[k] - mid[0]) ** 2 + (y[k] - mid[1]) ** 2; if (d < bd) { bd = d; node = k; } }
    add({ kind: 'upland', x: mid[0], y: mid[1], node, line, area: comp.length, ...lookOf(comp), size: clamp(comp.length / 3000, 0.4, 1) });
  }

  // --- lakes
  const seenLake = new Uint8Array(n);
  for (let s = 0; s < n; s++) if (lake[s] && !seenLake[s]) {
    const comp = [s]; seenLake[s] = 1;
    for (let i = 0; i < comp.length; i++) for (let e = 0; e < 6; e++) { const q = nb[comp[i] * 6 + e]; if (q >= 0 && lake[q] && !seenLake[q]) { seenLake[q] = 1; comp.push(q); } }
    if (comp.length < 12) continue;
    let cx = 0, cy = 0; for (const k of comp) { cx += x[k]; cy += y[k]; } cx /= comp.length; cy /= comp.length;
    let sxx = 0, syy = 0, sxy = 0; for (const k of comp) { const a = x[k] - cx, b = y[k] - cy; sxx += a * a; syy += b * b; sxy += a * b; }
    const d = Math.sqrt((sxx - syy) ** 2 + 4 * sxy * sxy), ratio = Math.sqrt((sxx + syy + d) / Math.max(1e-6, sxx + syy - d));
    const node = comp.reduce((b, k) => (x[k] - cx) ** 2 + (y[k] - cy) ** 2 < (x[b] - cx) ** 2 + (y[b] - cy) ** 2 ? k : b, comp[0]);
    const ring = new Set(); for (const k of comp) for (let e = 0; e < 6; e++) { const q = nb[k * 6 + e]; if (q >= 0 && !lake[q]) ring.add(q); }
    add({ kind: 'lake', x: cx, y: cy, node, nodes: comp, slim: ratio, alt: h[node], angle: 0.5 * Math.atan2(2 * sxy, sxx - syy), ...lookOf(ring), size: clamp(comp.length / 110, 0.25, 0.8) });
  }

  // --- the coast: where land closes round the water, a bay; where water closes round the land, a head
  const coast = []; for (const k of masses[mainId]) if (shore[k] < 1) coast.push(k);
  const share = R => { const m = new Map(); for (const k of coast) { let a = 0, b = 0; around(x[k], y[k], R, q => { b++; if (!sea[q]) a++; }); m.set(k, a / b); } return m; };
  const taken = [];
  const extremes = (R, bays, heads2, gap) => {
    const s = share(R), list = [...s];
    const seaDir = k => { let sx = 0, sy = 0, c = 0; around(x[k], y[k], R, q => { if (sea[q]) { sx += x[q]; sy += y[q]; c++; } }); return c ? [sx / c, sy / c] : [x[k], y[k]]; };
    for (const [k, v] of list.sort((a, b) => b[1] - a[1])) {
      if (bays <= 0 || v < 0.625) break;
      if (taken.some(t => Math.hypot(t[0] - x[k], t[1] - y[k]) < (t[2] === 'bay' ? gap * 1.5 : gap * 0.6))) continue;
      const [ax, ay] = seaDir(k); taken.push([x[k], y[k], 'bay']); bays--;
      const rim = []; around(x[k], y[k], 6, q => { if (!sea[q]) rim.push(q); });
      add({ kind: 'bay', x: ax, y: ay, node: k, closed: v, R, ...lookOf(rim), size: clamp(0.2 + R / 40 + (v - 0.62), 0.2, 0.85), faces: Math.atan2(ay - y[k], ax - x[k]) });
    }
    for (const [k, v] of list.reverse()) {
      if (heads2 <= 0 || v > 0.33) break;
      if (taken.some(t => Math.hypot(t[0] - x[k], t[1] - y[k]) < (t[2] === 'head' ? gap * 1.6 : gap * 0.6))) continue;
      const [ax, ay] = seaDir(k); taken.push([x[k], y[k], 'head']); heads2--;
      const rim = []; around(x[k], y[k], 6, q => { if (!sea[q]) rim.push(q); });
      let up = 0; for (const q of rim) up = Math.max(up, h[q]);
      add({ kind: 'head', x: x[k], y: y[k], node: k, R, ...lookOf(rim), alt: up, size: clamp(0.25 + R / 50 + (0.33 - v), 0.2, 0.75), faces: Math.atan2(ay - y[k], ax - x[k]) });
    }
  };
  extremes(20, 4, 4, 17); extremes(9, 7, 7, 13);

  // --- islets
  masses.forEach((nodes, i) => {
    if (i === mainId) return;
    let cx = 0, cy = 0; for (const k of nodes) { cx += x[k]; cy += y[k]; } cx /= nodes.length; cy /= nodes.length;
    const node = nodes.reduce((b, k) => (x[k] - cx) ** 2 + (y[k] - cy) ** 2 < (x[b] - cx) ** 2 + (y[b] - cy) ** 2 ? k : b, nodes[0]);
    let up = 0; for (const k of nodes) up = Math.max(up, h[k]);
    add({ kind: 'isle', x: cx, y: cy, node, area: nodes.length, alt: up, ...lookOf(nodes), size: clamp(0.18 + nodes.length / 700, 0.2, 0.8) });
  });

  // --- where people would live
  const taste = makeNoise(rng.fork('taste')), sites = [];
  const score = new Float32Array(n).fill(-1e9);
  for (let k = 0; k < n; k++) {
    if (sea[k] || lake[k] || mass[k] !== mainId && masses[mass[k]].length < 120) continue;
    let river = 0; for (let e = 0; e < 6; e++) { const q = nb[k * 6 + e]; if (q >= 0 && !sea[q]) river = Math.max(river, area[q]); } river = Math.max(river, area[k]);
    score[k] = 1.1 * clamp(Math.log(river / 30) / 5, 0, 1) + (shore[k] < 2 ? 0.45 + (river > 260 ? 0.6 : 0) : 0) - slope[k] / 55 - h[k] / 420 + 0.35 * taste.fbm(x[k] / 24, y[k] / 24, 3);
  }
  for (const f of features) if (f.kind === 'bay') around(x[f.node], y[f.node], 3, k => { score[k] += 0.4; });
  const cand = idx.filter(k => score[k] > -5).sort((a, b) => score[b] - score[a]);
  const want = Math.round(clamp(idx.length / 390, 46, 92));
  const cellR = Math.sqrt(idx.length * 0.866 / want);
  for (const pass of [1.0, 0.8]) for (const k of cand) {
    if (sites.length >= want) break;
    const need = cellR * pass * (1 + clamp(h[k] / peak, 0, 0.5));
    if (sites.some(s => (x[s] - x[k]) ** 2 + (y[s] - y[k]) ** 2 < need * need)) continue;
    sites.push(k);
  }

  // --- travel: hills are slow, valleys quick, and a boat along the shore is quicker still
  const step = (a, b, d) => {
    if (sea[a] && sea[b]) return d * (shore[a] < 9 ? 0.42 : 0.62);
    if (sea[a] !== sea[b]) return d + 3.2;
    const climb = Math.abs(h[a] - h[b]) / d;
    return d * (1 + climb / 38 + Math.max(h[a], h[b]) / 420 + (lake[a] ? 0.6 : 0)) + (area[b] > 2600 && area[a] < 2600 ? 1.5 : 0);
  };
  const cost = new Float64Array(n).fill(1e9), parish = new Int16Array(n).fill(-1);
  { // Dijkstra from every site at once
    const heap = []; const push = (k, c) => { let i = heap.length; heap.push([k, c]); while (i > 0) { const p = (i - 1) >> 1; if (heap[p][1] <= c) break; heap[i] = heap[p]; i = p; } heap[i] = [k, c]; };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][1] < heap[c][1]) c++; if (heap[c][1] >= l[1]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return t; };
    sites.forEach((k, i) => { cost[k] = 0; parish[k] = i; push(k, 0); });
    while (heap.length) {
      const [k, c] = pop(); if (c > cost[k]) continue;
      for (let e = 0; e < 6; e++) { const q = nb[k * 6 + e]; if (q < 0) continue; const v = c + step(k, q, nd[k * 6 + e]); if (v < cost[q]) { cost[q] = v; parish[q] = parish[k]; push(q, v); } }
    }
  }
  const links = sites.map(() => new Map());
  for (let k = 0; k < n; k++) for (let e = 0; e < 6; e++) {
    const q = nb[k * 6 + e]; if (q < 0 || parish[q] === parish[k]) continue;
    const c = cost[k] + cost[q] + step(k, q, nd[k * 6 + e]), a = parish[k], b = parish[q];
    if (c < (links[a].get(b) ?? 1e9)) { links[a].set(b, c); links[b].set(a, c); }
  }
  const parishes = sites.map((k, i) => ({ id: i, node: k, x: x[k], y: y[k], alt: h[k], coastal: shore[k] < 3, links: [...links[i]].map(([to, c]) => ({ to, cost: c })), features: [] }));

  // --- the settlements themselves, and everything a founder could have noticed there
  const nearest = (kinds, px, py, max) => { let b = null, bd = max; for (const f of features) if (kinds.includes(f.kind)) { const d = Math.hypot((f.kind === 'bay' ? x[f.node] : f.x) - px, (f.kind === 'bay' ? y[f.node] : f.y) - py); if (d < bd) { bd = d; b = f; } } return b?.id; };
  const rank = [...sites.keys()].sort((a, b) => score[sites[b]] - score[sites[a]]);
  rank.forEach((si, place) => {
    const k = sites[si], px = x[k], py = y[k];
    let river, flow = 0, meets = new Set();
    around(px, py, 3.2, q => { const r = riverOf[q]; if (r >= 0) { meets.add(r); if (area[q] > flow) { flow = area[q]; river = r; } } });
    const wet = slope[k] < 6 && h[k] < 60 && flow > 500;
    const tree = h[k] > 260 ? 'pine' : wet ? 'alder' : ['chalk', 'limestone'].includes(rockIds[rock[k]]) ? 'ash' : ['redstone', 'greensand', 'granite'].includes(rockIds[rock[k]]) ? 'birch' : 'oak';
    const near = []; around(px, py, 4, q => { if (!sea[q]) near.push(q); });
    add({
      kind: 'town', x: px, y: py, node: k, site: si, place, ...lookOf(near), river, atMouth: river !== undefined && shore[k] < 6 && features[river].toSea, flow,
      meets: meets.size > 1, coastal: shore[k] < 3, bay: nearest(['bay'], px, py, 7), hill: nearest(['hill'], px, py, 9), lake: nearest(['lake'], px, py, 8), isle: mass[k] !== mainId,
      alt: h[k], tree, wet, size: clamp(1 - place / sites.length, 0.05, 1),
    });
  });

  { // the island itself
    let cx = 0, cy = 0; for (const k of masses[mainId]) { cx += x[k]; cy += y[k]; } cx /= masses[mainId].length; cy /= masses[mainId].length;
    const node = masses[mainId].reduce((b, k) => (x[k] - cx) ** 2 + (y[k] - cy) ** 2 < (x[b] - cx) ** 2 + (y[b] - cy) ** 2 ? k : b, masses[mainId][0]);
    add({ kind: 'land', x: cx, y: cy, node, ...lookOf(masses[mainId]), size: 1 });
  }
  for (const f of features) { f.parish = parish[f.node]; parishes[f.parish].features.push(f.id); }
  return { land, features, parishes, parish, shore, slope, rivers, riverOf, mass, masses, mainId, sites };
}

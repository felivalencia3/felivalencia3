// Turning lattice data into smooth outlines and shaded ground.

export function triangles(mesh) {
  const { nx, ny } = mesh, out = new Int32Array((nx - 1) * (ny - 1) * 6);
  let o = 0;
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (j & 1) { out[o++] = a; out[o++] = b; out[o++] = d; out[o++] = a; out[o++] = d; out[o++] = c; }
    else { out[o++] = a; out[o++] = b; out[o++] = c; out[o++] = b; out[o++] = d; out[o++] = c; }
  }
  return out;
}

/** Outline of the region where f > 0, as closed or open polylines. */
export function contour(mesh, tri, f, pick = null) {
  const { x, y, n } = mesh, pts = new Map(), next = new Map();
  const cross = (a, b) => {
    if (a > b) [a, b] = [b, a];
    const key = a * n + b;
    if (!pts.has(key)) { const t = f[a] / (f[a] - f[b]); pts.set(key, [x[a] + (x[b] - x[a]) * t, y[a] + (y[b] - y[a]) * t]); }
    return key;
  };
  const link = (p, q) => { (next.get(p) || next.set(p, []).get(p)).push(q); (next.get(q) || next.set(q, []).get(q)).push(p); };
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i], b = tri[i + 1], c = tri[i + 2], A = f[a] > 0, B = f[b] > 0, C = f[c] > 0;
    if (A === B && B === C) continue;
    if (pick && !pick(a, b, c)) continue;
    if (A !== B && B !== C) link(cross(a, b), cross(b, c));
    else if (A !== B) link(cross(a, b), cross(a, c));
    else link(cross(b, c), cross(a, c));
  }
  return chain(next).map(l => ({ pts: l.keys.map(k => pts.get(k)), closed: l.closed }));
}

function chain(next) {
  const seen = new Set(), lines = [];
  const walk = s => {
    const keys = [s]; seen.add(s); let k = s, closed = false;
    for (;;) {
      const q = next.get(k).find(q => !seen.has(q));
      if (q === undefined) { closed = keys.length > 2 && next.get(k).includes(s); break; }
      seen.add(q); keys.push(q); k = q;
    }
    lines.push({ keys, closed });
  };
  for (const [k, v] of next) if (v.length === 1 && !seen.has(k)) walk(k);
  for (const k of next.keys()) if (!seen.has(k)) walk(k);
  return lines;
}

/** Chaikin corner-cutting. */
export function soften(pts, closed, rounds = 2) {
  for (let r = 0; r < rounds; r++) {
    const out = [], n = pts.length;
    if (!closed) out.push(pts[0]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!closed) out.push(pts[n - 1]);
    pts = out;
  }
  return pts;
}
export function relax(pts, rounds = 2) {
  for (let r = 0; r < rounds; r++) pts = pts.map((p, i) => i === 0 || i === pts.length - 1 ? p : [(pts[i - 1][0] + 2 * p[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * p[1] + pts[i + 1][1]) / 4]);
  return pts;
}

export function pathOf(lines) {
  const p = new Path2D();
  for (const { pts, closed } of lines) { p.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]); if (closed) p.closePath(); }
  return p;
}

/** Heights on a pixel grid, S pixels to the unit. */
export function rasterise(mesh, tri, h, W, H, S) {
  const w = Math.ceil(W * S), hh = Math.ceil(H * S), out = new Float32Array(w * hh), { x, y } = mesh;
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i], b = tri[i + 1], c = tri[i + 2];
    const ax = x[a] * S, ay = y[a] * S, bx = x[b] * S, by = y[b] * S, cx = x[c] * S, cy = y[c] * S;
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (!d) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(hh - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      const u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d, t = 1 - u - v;
      if (u < -0.001 || v < -0.001 || t < -0.001) continue;
      out[py * w + px] = u * h[a] + v * h[b] + t * h[c];
    }
  }
  return { data: out, w, h: hh };
}

export function blur(src, w, h, r) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length), k = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let i = -r; i <= r; i++) s += src[o + Math.min(w - 1, Math.max(0, i))]; for (let x = 0; x < w; x++) { tmp[o + x] = s * k; s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += tmp[Math.min(h - 1, Math.max(0, i)) * w + x]; for (let y = 0; y < h; y++) { out[y * w + x] = s * k; s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; } }
  return out;
}

/** Light from the north-west, with a softer light from above, as Swiss mapmakers do it. */
export function shade(raster, S, scale) {
  const { data, w, h } = raster, out = new Float32Array(w * h);
  const L = [-0.60, -0.60, 0.53], z = scale;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const gx = (data[i + 1] - data[i - 1]) * 0.5 * S * z, gy = (data[i + w] - data[i - w]) * 0.5 * S * z;
    const n = 1 / Math.sqrt(gx * gx + gy * gy + 1);
    out[i] = (-gx * L[0] - gy * L[1] + L[2]) * n * 0.82 + n * 0.18 - (L[2] * 0.82 + 0.18);
  }
  return out;
}

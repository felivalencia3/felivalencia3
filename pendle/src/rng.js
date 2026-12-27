// Seeded randomness. Every part of the world draws from its own named stream,
// so changing how rivers are named never moves a mountain.

function hash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16; h = Math.imul(h, 2246822507);
  h ^= h >>> 13; h = Math.imul(h, 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export class Rng {
  constructor(seed) {
    this.seed = String(seed);
    // sfc32, seeded from four hashes of the seed string
    this.a = hash(this.seed + '|a'); this.b = hash(this.seed + '|b');
    this.c = hash(this.seed + '|c'); this.d = 1;
    for (let i = 0; i < 12; i++) this.next();
  }
  next() {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  fork(name) { return new Rng(this.seed + '/' + name); }
  range(lo, hi) { return lo + (hi - lo) * this.next(); }
  int(lo, hi) { return lo + Math.floor(this.next() * (hi - lo + 1)); }
  chance(p) { return this.next() < p; }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  gauss(mean = 0, sd = 1) {
    const u = 1 - this.next(), v = this.next();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  weighted(list, weight) {
    let total = 0;
    const w = list.map((x, i) => { const v = Math.max(0, weight(x, i)); total += v; return v; });
    if (total <= 0) return null;
    let r = this.next() * total;
    for (let i = 0; i < list.length; i++) { r -= w[i]; if (r < 0) return list[i]; }
    return list[list.length - 1];
  }
  shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}

// Gradient noise on a square lattice, quintic fade. Returns roughly -1..1.
export function makeNoise(rng) {
  const perm = new Uint8Array(512), gx = new Float32Array(256), gy = new Float32Array(256);
  const p = rng.shuffle(Array.from({ length: 256 }, (_, i) => i));
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  for (let i = 0; i < 256; i++) {
    const a = rng.next() * Math.PI * 2;
    gx[i] = Math.cos(a); gy[i] = Math.sin(a);
  }
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255;
    const g = (cx, cy, dx, dy) => { const h = perm[perm[cx & 255] + (cy & 255)]; return gx[h] * dx + gy[h] * dy; };
    const u = fade(xf), v = fade(yf);
    const a = g(X, Y, xf, yf), b = g(X + 1, Y, xf - 1, yf);
    const c = g(X, Y + 1, xf, yf - 1), d = g(X + 1, Y + 1, xf - 1, yf - 1);
    return 1.5 * (a + u * (b - a) + v * (c + u * (d - c) - (a + u * (b - a))));
  };
  noise.fbm = (x, y, oct = 5, gain = 0.5, lac = 2) => {
    let s = 0, a = 1, n = 0;
    for (let o = 0; o < oct; o++) { s += a * noise(x + o * 17.3, y - o * 9.1); n += a; a *= gain; x *= lac; y *= lac; }
    return s / n;
  };
  noise.ridge = (x, y, oct = 4) => {
    let s = 0, a = 1, n = 0;
    for (let o = 0; o < oct; o++) { s += a * (1 - Math.abs(noise(x + o * 31.7, y + o * 11.9))); n += a; a *= 0.5; x *= 2; y *= 2; }
    return s / n;
  };
  return noise;
}

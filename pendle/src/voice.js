// A small talking machine, after Dennis Klatt's formant synthesizer of 1980. A buzz (the
// vocal cords) or a hiss (a narrowing) goes through resonators tuned like a mouth.

import { SEG, isV, short } from './phon.js';

const HISSY = 1.5, TILT = 0.9, LIFT = 0.5; // balance of hiss, buzz and brightness
const RATE = 22050, STEP = 44; // samples between updates of the mouth's shape: 2 ms

// Resonances of the vowels, in hertz.
const VOWEL = {
  i: [280, 2250, 2950], y: [285, 1800, 2200], ɨ: [310, 1500, 2350], u: [315, 780, 2250], e: [400, 2050, 2650], ø: [410, 1500, 2250], ə: [500, 1420, 2450],
  o: [440, 840, 2400], ɛ: [570, 1820, 2520], ɔ: [590, 900, 2450], æ: [690, 1700, 2430], a: [740, 1260, 2450],
};
// Where the second and third resonances point when the mouth closes at each place, and how
// far a neighbouring vowel pulls them.
const PLACE = { 0: [860, 2200, 0.52], 1: [1420, 2600, 0.36], 2: [1750, 2650, 0.32], 3: [1950, 2550, 0.25], 4: [2250, 2950, 0.15], 5: [1500, 2150, 0.75], 6: [1500, 2500, 1] };
// The hiss of each narrowing: pairs of [centre, width, loudness].
const HISS = {
  s: [[5200, 1100, 1], [7600, 1800, 0.9]], ʃ: [[2700, 500, 1], [4200, 1500, 0.75]], f: [[1500, 2500, 0.1], [7500, 4500, 0.28]], θ: [[6200, 3500, 0.26], [1600, 2000, 0.07]], ɬ: [[2900, 900, 0.5], [4600, 1800, 0.5]],
};
const BURST = { 0: [[700, 900, 0.5], [1600, 2500, 0.25]], 2: [[4300, 2000, 0.8], [6300, 2500, 0.6]], 5: null };

const locus = (c, v) => { const p = PLACE[SEG[c].place], t = v ? VOWEL[short(v)] : VOWEL.ə, lab = SEG[c].lab ? 0.7 : 1; return [p[0] + (t[1] - p[0]) * p[2], p[1] + (t[2] - p[1]) * p[2] * 0.7].map((x, i) => x * (i ? 1 : lab)); };

/** A curve through given points, read in order. */
class Track {
  constructor(v) { this.p = [[0, v]]; this.i = 0; }
  to(t, v) { const last = this.p[this.p.length - 1]; this.p.push([Math.max(t, last[0]), v]); return this; }
  hold(t) { return this.to(t, this.p[this.p.length - 1][1]); }
  at(t) { const p = this.p; while (this.i < p.length - 1 && p[this.i + 1][0] <= t) this.i++; const a = p[this.i], b = p[this.i + 1]; if (!b) return a[1]; return a[1] + (b[1] - a[1]) * (t - a[0]) / Math.max(1e-6, b[0] - a[0]); }
}

/** Plans the movements of the mouth for a form: a set of tracks, in seconds. */
export function plan(form, pace = 1) {
  const S = form, T = { f0: new Track(0), voice: new Track(0), breath: new Track(0), hiss: new Track(0), f1: new Track(500), f2: new Track(1420), f3: new Track(2450), nose: new Track(0) }, noise = [];
  const near = (i, d) => { for (let j = i + d; j >= 0 && j < S.length && S[j].s !== ' '; j += d) if (isV(S[j].s)) return S[j].s; return null; };
  const shape = (t, f) => { T.f1.to(t, f[0]); T.f2.to(t, f[1]); T.f3.to(t, f[2]); };
  let t = 0.03; T.voice.hold(t); T.breath.hold(t); T.hiss.hold(t);
  const beats = []; const n = S.length, lastV = (() => { for (let i = n - 1; i >= 0; i--) if (isV(S[i].s)) return i; return -1; })();
  for (let i = 0; i < n; i++) {
    const { s, st } = S[i], p = S[i - 1]?.s, q = S[i + 1]?.s, seg = SEG[s];
    if (s === ' ') { t += 0.035 * pace; T.voice.to(t, 0); continue; }
    const start = !p || p === ' ', end = !q || q === ' ', twin = p === s, solo = S.filter(x => isV(x.s)).length === 1;
    if (seg.v) {
      let d = (seg.long ? 0.2 : 0.115) * (st || solo ? 1.15 : 0.78) * (s === 'ə' ? 0.72 : 1) * (i === lastV ? 1.3 : 1) * pace; const f = VOWEL[short(s)], t1 = t + d, tr = Math.min(0.05, d * 0.38);
      if (start) { T.voice.hold(t).to(t + 0.02, 1); shape(t, f); }
      const from = p && isV(p) ? VOWEL[short(p)].map((x, k) => (x + f[k]) / 2) : null; if (from) shape(t, from);
      else if (p && p !== ' ' && ['stop', 'affricate', 'fricative', 'nasal'].includes(SEG[p].manner)) { const l = locus(p, s); shape(t, [SEG[p].place === 6 ? f[0] : Math.min(f[0], 330 + 0.25 * (f[0] - 280)), l[0], l[1]]); }
      T.voice.to(t + 0.018, st || solo ? 1 : 0.78); shape(t + tr, f); shape(t1 - tr, f);
      if (q && isC(q) && ['stop', 'affricate', 'fricative', 'nasal'].includes(SEG[q].manner)) { const l = locus(q, s); shape(t1, [SEG[q].place === 6 ? f[0] : Math.min(f[0], 330 + 0.35 * (f[0] - 280)), l[0], l[1]]); }
      T.voice.to(t1 - 0.012, end ? 0.55 : st || solo ? 0.95 : 0.74); T.nose.to(t1 - (q && seg_(q)?.manner === 'nasal' ? 0.03 : 0), 0);
      if (end) T.voice.to(t1 + 0.05, 0);
      beats.push([t + d * 0.35, st || solo, t1]); t = t1 + (end ? 0.05 : 0); continue;
    }
    const v = near(i, 1) || near(i, -1), l = locus(s, v);
    switch (seg.manner) {
      case 'stop': case 'affricate': {
        const hold = (twin ? 0.04 : start ? 0.03 : 0.07) * pace, t1 = t + hold;
        T.voice.to(t + 0.008, seg.voice ? 0.16 : 0).to(t1, seg.voice ? 0.1 : 0); if (seg.voice) T.f1.to(t + 0.01, 200).to(t1, 220);
        if (q === s) { t = t1; break; } // one long closure
        T.f2.to(t1, l[0]); T.f3.to(t1, l[1]);
        const k = seg.place === 5, b = seg.sib ? HISS[seg.place === 3 ? 'ʃ' : 's'] : k ? [[l[0] * 1.02, 260, 0.9], [l[0] * 2.4, 1500, 0.25]] : BURST[seg.place] || BURST[2];
        const len = seg.sib ? (seg.voice ? 0.05 : 0.085) : seg.voice ? 0.009 : k ? 0.02 : 0.013, air = seg.voice || seg.sib ? 0 : p === 's' ? 0.008 : (k ? 0.032 : 0.026) * (end ? 0.6 : 1), t2 = t1 + len;
        noise.push([t1 - 0.001, t2 + 0.004, b]); T.hiss.to(t1, 0).to(t1 + 0.002, seg.voice ? 0.42 : seg.sib ? 0.62 : 0.8).to(t2, seg.sib ? 0.5 : 0.35).to(t2 + 0.006, 0);
        if (air) T.breath.to(t2 - 0.004, 0).to(t2 + 0.004, 0.42).to(t2 + air, 0.2).to(t2 + air + 0.02, 0);
        T.voice.to(t2 + air, seg.voice ? 0.3 : 0); t = t2 + air + (end ? 0.02 : 0); break;
      }
      case 'fricative': {
        const d = (s === 'h' ? 0.065 : seg.voice ? 0.075 : seg.sib ? 0.115 : 0.1) * (twin ? 0.6 : 1) * (end ? 1.2 : 1) * pace, t1 = t + d;
        if (s === 'h') { const f = VOWEL[short(v || 'ə')]; shape(t + 0.01, f); T.voice.to(t + 0.01, 0.04).to(t1 - 0.01, 0.06); T.breath.to(t, 0).to(t + 0.02, 0.55).to(t1, 0.4).to(t1 + 0.02, 0); shape(t1, f); t = t1; break; }
        const back = seg.place === 5, b = back ? [[l[0], 420, 0.75], [l[0] * 2.3, 1400, 0.3]] : HISS[{ v: 'f', ð: 'θ', z: 's', ʒ: 'ʃ' }[s] || s] || HISS.s, loud = { s: 0.55, z: 0.36, ʃ: 0.62, ʒ: 0.4, f: 0.75, v: 0.3, θ: 0.7, ð: 0.22 }[s] || (seg.voice ? 0.32 : 0.62);
        noise.push([t - 0.004, t1 + 0.012, b]); T.hiss.to(t, 0).to(t + 0.022, loud).to(t1 - 0.018, loud * 0.95).to(t1 + 0.008, 0);
        T.voice.to(t + 0.012, seg.voice ? 0.42 : 0).to(t1 - 0.004, seg.voice ? 0.42 : 0); T.f1.to(t + 0.02, 290).to(t1, 310); T.f2.to(t1, l[0]); T.f3.to(t1, l[1]); t = t1; break;
      }
      case 'nasal': {
        const d = 0.068 * (end ? 1.5 : 1) * (twin ? 0.8 : 1) * pace, t1 = t + d, f = [270, { 0: 1000, 2: 1400, 4: 2000, 5: 1150 }[seg.place], 2300];
        shape(t + 0.003, f); T.nose.to(t - 0.002, T.nose.p.at(-1)[1]).to(t + 0.003, 1); T.voice.to(t + 0.006, 0.5).to(t1 - 0.004, 0.5); shape(t1 - 0.003, f); T.nose.to(t1 - 0.002, 1).to(t1 + 0.004, 0); if (end) T.voice.to(t1 + 0.03, 0); t = t1 + (end ? 0.03 : 0); break;
      }
      case 'rhotic': {
        const d = (start || twin ? 0.075 : 0.045) * pace, t1 = t + d, taps = start || twin ? 2 : 1, vf = VOWEL[short(v || 'ə')], f = [430, vf[1] * 0.6 + 540, 2050];
        shape(t + 0.008, f); T.voice.hold(t); for (let k = 0; k < taps; k++) { const a = t + d * (k + 0.15) / taps, w = d * 0.7 / taps; T.voice.to(a, 0.72).to(a + w * 0.35, 0.16).to(a + w * 0.65, 0.16).to(a + w, 0.7); }
        shape(t1 - 0.005, f); if (end) T.voice.to(t1 + 0.03, 0.4).to(t1 + 0.07, 0); t = t1 + (end ? 0.07 : 0); break;
      }
      case 'lateral': {
        const d = 0.066 * (end ? 1.5 : 1) * (twin ? 0.8 : 1) * pace, t1 = t + d, f = seg.place === 4 ? [280, 2050, 2800] : [350, end ? 950 : 1150, 2750];
        if (seg.fric) { noise.push([t, t1 + 0.03, HISS.ɬ]); T.hiss.to(t, 0).to(t + 0.02, 0.5).to(t1, 0.45).to(t1 + 0.02, 0); T.voice.to(t + 0.01, 0).to(t1, 0); shape(t1, f); t = t1 + 0.02; break; }
        T.voice.hold(Math.max(t, 0)); shape(t + 0.018, f); T.voice.to(t + 0.02, 0.56).to(t1 - 0.015, 0.56); shape(t1 - 0.012, f); if (end) T.voice.to(t1 + 0.04, 0); t = t1 + (end ? 0.04 : 0); break;
      }
      default: { // y and w
        const d = 0.062 * (end ? 1.4 : 1) * pace, t1 = t + d, f = s === 'j' ? [270, 2250, 3000] : [290, 650, 2200];
        shape(t + 0.03, f); T.voice.to(t + 0.02, 0.62).to(t1 - 0.01, 0.68); shape(t1 - 0.015, f); if (end) T.voice.to(t1 + 0.04, 0); t = t1 + (end ? 0.04 : 0);
      }
    }
  }
  const total = t + 0.04; T.voice.to(total, 0); T.hiss.to(total, 0); T.breath.to(total, 0);
  // the tune: a fall across the whole name, with a rise on each beat
  const base = x => 122 - 26 * (x / total); T.f0 = new Track(base(0)); beats.forEach(([m, st, e], k) => { T.f0.to(m, base(m) + (st ? 26 : 0)); if (k === beats.length - 1) T.f0.to(e, 84); });
  return { T, noise, total };
}
const isC = s => SEG[s]?.v === false, seg_ = s => SEG[s];

class Pole { // a two-pole resonator
  constructor() { this.a = 1; this.b = this.c = this.y1 = this.y2 = 0; }
  tune(f, bw) { const r = Math.exp(-Math.PI * bw / RATE); this.c = -r * r; this.b = 2 * r * Math.cos(2 * Math.PI * f / RATE); this.a = 1 - this.b - this.c; }
  run(x) { const y = this.a * x + this.b * this.y1 + this.c * this.y2; this.y2 = this.y1; this.y1 = y; return y; }
}
class Zero extends Pole { // its inverse: a frequency the nose swallows
  run(x) { const y = (x - this.b * this.y1 - this.c * this.y2) / this.a; this.y2 = this.y1; this.y1 = x; return y; }
}

class Band { // a resonator that lets nothing through far from its centre
  constructor() { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.a = this.b = this.c = 0; }
  tune(f, bw) { const w = Math.tan(Math.PI * Math.min(bw, 6000) / RATE), n = 1 / (1 + w); this.a = w * n; this.b = 2 * Math.cos(2 * Math.PI * f / RATE) * n; this.c = -(1 - w) * n; }
  run(x) { const y = this.a * (x - this.x2) + this.b * this.y1 + this.c * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}

/** Speaks a form into an array of samples. */
export function render(form, pace = 1) {
  const { T, noise, total } = plan(form, pace), n = Math.ceil(total * RATE), out = new Float32Array(n);
  const R = [new Pole(), new Pole(), new Pole(), new Pole(), new Pole()], np = new Pole(), nz = new Zero(), H = [new Band(), new Band()]; R[3].tune(3500, 250); R[4].tune(4500, 350);
  let seed = 22695477; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) | 0; return seed / 2147483648; };
  let phase = 0, period = RATE / 120, tilt = 0, hi = 0, bank = -1, gain = [0, 0], dc = 0, px = 0;
  let av0 = 0, ab0 = 0, ah0 = 0, av1 = 0, ab1 = 0, ah1 = 0;
  for (let i = 0; i < n; i++) {
    const k = i % STEP;
    if (k === 0) {
      const t = i / RATE; av0 = av1; ab0 = ab1; ah0 = ah1; av1 = T.voice.at(t); ab1 = T.breath.at(t); ah1 = T.hiss.at(t);
      const f1 = T.f1.at(t), f2 = Math.max(f1 + 180, T.f2.at(t)), f3 = Math.max(f2 + 200, T.f3.at(t)), nose = T.nose.at(t);
      R[0].tune(f1, 55 + 60 * nose + 160 * ab1); R[1].tune(f2, 85 + 110 * nose + 60 * ab1); R[2].tune(f3, 130 + 100 * nose); np.tune(270, 100); nz.tune(270 + 230 * nose, 100);
      while (bank + 1 < noise.length && noise[bank + 1][0] <= t + STEP / RATE) { bank++; noise[bank][2].forEach(([f, w, g], j) => { H[j].tune(Math.min(f, 9800), w); gain[j] = g * HISSY * Math.sqrt(900 / w); }); }
    }
    const u = k / STEP, av = av0 + (av1 - av0) * u, ab = ab0 + (ab1 - ab0) * u, ah = ah0 + (ah1 - ah0) * u;
    // one breath of the vocal cords: open for six tenths of each cycle, then shut
    if (++phase >= period) { phase -= period; period = RATE / Math.max(60, T.f0.at(i / RATE) * (1 + 0.008 * rnd())); }
    const open = 0.6 * period, x = phase / open, g = phase < open ? (2 * x - 3 * x * x) : 0, was = tilt; tilt += (g - tilt) * TILT; const w = rnd(), air = w * (phase < open ? 1 : 0.55);
    let y = (tilt - LIFT * was) * av + air * ab * 0.42 + air * av * 0.012;
    y = nz.run(np.run(y)); for (const r of R) y = r.run(y);
    let z = 0; if (ah > 0.0005) { hi = w; const e = hi * ah * (av > 0.2 ? (phase < open ? 1 : 0.4) : 1); z = H[0].run(e) * gain[0] + H[1].run(e) * gain[1]; } else { H[0].run(0); H[1].run(0); }
    const s = y * 1.0 + z * 0.55; dc = 0.995 * (dc + s - px); px = s; out[i] = dc;
  }
  let top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); const f = top ? 0.82 / top : 0; for (let i = 0; i < n; i++) out[i] *= f;
  return out;
}

let audio, playing;
/** Says a form aloud. Must be called from a click. */
export function say(form, done) {
  audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.();
  const data = render(form, 1.12), b = audio.createBuffer(1, data.length, RATE); b.getChannelData(0).set(data);
  if (playing) { playing.onended = null; try { playing.stop(); } catch { /* already over */ } playing.done?.(); }
  const src = audio.createBufferSource(), low = audio.createBiquadFilter(); low.type = 'highshelf'; low.frequency.value = 3000; low.gain.value = 2;
  src.buffer = b; src.connect(low).connect(audio.destination); src.done = done; src.onended = () => { if (playing === src) playing = null; done?.(); }; src.start(); playing = src;
}
export { RATE };

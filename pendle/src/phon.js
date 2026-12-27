// Sounds. A form is a list of tokens: { s: segment, st: stressed?, m: morpheme, id: thread }.
// `m` says which piece of the name a sound belongs to, and `id` follows a single sound
// through every change it undergoes, so a name's whole history can be drawn as threads.

const cons = (place, manner, voice, extra = {}) => ({ v: false, place, manner, voice, ...extra });
const vow = (height, back, round) => ({ v: true, height, back, round, long: false });

// place: 0 lip, 1 teeth, 2 ridge, 3 behind the ridge, 4 palate, 5 velum, 6 throat
export const SEG = {
  p: cons(0, 'stop', 0), b: cons(0, 'stop', 1), t: cons(2, 'stop', 0), d: cons(2, 'stop', 1),
  k: cons(5, 'stop', 0), 'g': cons(5, 'stop', 1), 'kʷ': cons(5, 'stop', 0, { lab: 1 }), 'gʷ': cons(5, 'stop', 1, { lab: 1 }),
  'bʰ': cons(0, 'stop', 1, { asp: 1 }), 'dʰ': cons(2, 'stop', 1, { asp: 1 }), 'gʰ': cons(5, 'stop', 1, { asp: 1 }),
  ts: cons(2, 'affricate', 0, { sib: 1 }), dz: cons(2, 'affricate', 1, { sib: 1 }),
  tʃ: cons(3, 'affricate', 0, { sib: 1 }), dʒ: cons(3, 'affricate', 1, { sib: 1 }),
  f: cons(0, 'fricative', 0), v: cons(0, 'fricative', 1), θ: cons(1, 'fricative', 0), ð: cons(1, 'fricative', 1),
  s: cons(2, 'fricative', 0, { sib: 1 }), z: cons(2, 'fricative', 1, { sib: 1 }),
  ʃ: cons(3, 'fricative', 0, { sib: 1 }), ʒ: cons(3, 'fricative', 1, { sib: 1 }),
  x: cons(5, 'fricative', 0), ɣ: cons(5, 'fricative', 1), 'xʷ': cons(5, 'fricative', 0, { lab: 1 }), h: cons(6, 'fricative', 0),
  m: cons(0, 'nasal', 1), n: cons(2, 'nasal', 1), ɲ: cons(4, 'nasal', 1), ŋ: cons(5, 'nasal', 1),
  l: cons(2, 'lateral', 1), ɬ: cons(2, 'lateral', 0, { fric: 1 }), ʎ: cons(4, 'lateral', 1),
  r: cons(2, 'rhotic', 1), j: cons(4, 'glide', 1), w: cons(5, 'glide', 1, { lab: 1 }),
  i: vow(0, 0, 0), y: vow(0, 0, 1), ɨ: vow(0, 1, 0), u: vow(0, 2, 1),
  e: vow(1, 0, 0), ø: vow(1, 0, 1), ə: vow(1.5, 1, 0), o: vow(1, 2, 1),
  ɛ: vow(2, 0, 0), ɔ: vow(2, 2, 1), æ: vow(2.5, 0, 0), a: vow(3, 1, 0),
};
for (const v of ['i', 'y', 'ɨ', 'u', 'e', 'ø', 'o', 'ɛ', 'ɔ', 'æ', 'a']) SEG[v + 'ː'] = { ...SEG[v], long: true };

export const isV = s => SEG[s]?.v === true;
export const isC = s => SEG[s]?.v === false;
export const short = s => s.endsWith('ː') ? s.slice(0, -1) : s;
export const long = s => s.endsWith('ː') || s === 'ə' ? s : s + 'ː';
const manner = (...m) => s => isC(s) && m.includes(SEG[s].manner);

export const CLASS = {
  V: isV, C: isC,
  T: s => ['p', 't', 'k', 'kʷ'].includes(s),
  D: s => ['b', 'd', 'g', 'gʷ'].includes(s),
  K: s => ['k', 'g', 'x', 'ɣ', 'ŋ', 'kʷ', 'gʷ'].includes(s),      // made with the back of the tongue
  P: s => ['p', 'b', 'f', 'v', 'm', 'w'].includes(s),              // made with the lips
  S: s => ['s', 'z', 'ʃ', 'ʒ'].includes(s),
  F: manner('fricative'), N: manner('nasal'), W: manner('glide'),
  L: s => ['l', 'r', 'ʎ'].includes(s),
  R: s => isC(s) && ['nasal', 'lateral', 'rhotic'].includes(SEG[s].manner) && !SEG[s].fric,
  O: s => isC(s) && ['stop', 'affricate', 'fricative'].includes(SEG[s].manner) || s === 'ɬ',
  E: s => isV(s) && SEG[s].back === 0,                              // front vowels
  I: s => ['i', 'iː', 'j', 'e', 'eː'].includes(s),                  // what makes consonants palatal
  U: s => isV(s) && SEG[s].back === 2,                              // back rounded vowels
};

const table = (a, b) => { const x = a.split(' '), y = b.split(' '); return s => { const i = x.indexOf(s); return i < 0 ? s : y[i]; }; };
export const OPS = {
  voice: table('p t k kʷ f θ s ʃ x ts tʃ', 'b d g gʷ v ð z ʒ ɣ dz dʒ'),
  devoice: table('b d g gʷ v ð z ʒ ɣ dz dʒ', 'p t k kʷ f θ s ʃ x ts tʃ'),
  long, short,
  front: table('a o u ɔ aː oː uː ɔː', 'e ø y ø ɛː øː yː øː'),
  raise: table('æː ɛː eː aː ɔː oː', 'eː eː iː ɔː oː uː'),
};

let nextId = 1;
export const tok = (s, st = 0, m = 0, id = nextId++) => ({ s, st, m, id });
export const copy = form => form.map(t => ({ ...t }));
export const fresh = form => form.map(t => ({ ...t, id: nextId++ }));

const NAMES = Object.keys(SEG).sort((a, b) => b.length - a.length);
/** Reads "ˈnokteː" into tokens. A stress mark applies to the next vowel. */
export function parse(str, m = 0) {
  const out = []; let i = 0, st = 0;
  outer: while (i < str.length) {
    if (str[i] === 'ˈ' || str[i] === "'") { st = 1; i++; continue; }
    if (str[i] === ' ') { out.push(tok(' ', 0, m)); i++; continue; }
    if (str[i] === '.' || str[i] === '-') { i++; continue; }
    for (const s of NAMES) if (str.startsWith(s, i)) {
      out.push(tok(s, isV(s) && st ? 1 : 0, m)); if (isV(s)) st = 0;
      i += s.length; continue outer;
    }
    throw new Error(`unknown sound at "${str.slice(i)}" in "${str}"`);
  }
  return out;
}
export const plain = form => form.map(t => t.s).join('');

// ---- syllables ----------------------------------------------------------------

const SON = { stop: 1, affricate: 1.2, fricative: 2, nasal: 3, lateral: 4, rhotic: 5, glide: 6 };
const son = s => isV(s) ? 7 : SEG[s].fric ? 2 : SON[SEG[s].manner];
const stopish = s => SEG[s].manner === 'stop';

export function onsetOk(c) {
  if (c.length === 0) return true;
  if (c.length === 1) return true;
  const [a, b] = c;
  if (c.length === 2) {
    if (a === b) return false;
    if ((a === 's' || a === 'ʃ') && ['p', 't', 'k', 'kʷ', 'm', 'n', 'l', 'w', 'r'].includes(b)) return !(b === 'r');
    if (a === 'w') return b === 'r' || b === 'l';
    if (son(a) > 2 || SEG[a].fric) return a !== 'j' && a !== 'ŋ' && (b === 'j' || b === 'w');
    if (a === 'h') return ['r', 'l', 'n', 'w', 'j'].includes(b);
    if (['l', 'r'].includes(b)) return !(b === 'l' && [1, 2, 3].includes(SEG[a].place)) && !SEG[a].sib && !SEG[a].lab;
    if (b === 'n') return ['k', 'g', 'x', 'h', 'f'].includes(a);
    if (b === 'w') return !SEG[a].lab;
    if (b === 'j') return !SEG[a].lab && SEG[a].place !== 3;
    return false;
  }
  if (c.length === 3) return a === 's' && ['p', 't', 'k'].includes(b) && ['l', 'r', 'w'].includes(c[2]) && onsetOk([b, c[2]]);
  return false;
}
export function codaOk(c) {
  if (c.length === 0) return true;
  if (c.length === 1) return !['h', 'kʷ', 'gʷ', 'xʷ'].includes(c[0]);
  if (c.length > 2) return false;
  const [a, b] = c;
  if (a === b || ['h', 'kʷ', 'gʷ', 'xʷ', 'j', 'w'].includes(b)) return false;
  if (son(a) >= 3 && son(b) < son(a)) {
    if (SEG[a].manner === 'nasal' && stopish(b)) return SEG[a].place === SEG[b].place && b !== 'b' && b !== 'g';
    if (son(a) >= 6) return son(b) <= 4;
    return true;
  }
  if (['s', 'x', 'f', 'θ', 'ʃ'].includes(a) && ['t', 'k', 'p'].includes(b)) return a !== 'x' && a !== 'f' && a !== 'θ' || b === 't';
  if (['p', 't', 'k'].includes(a) && b === 's') return true;
  if (['p', 'k'].includes(a) && b === 't') return true;
  return false;
}
const splitOk = c => {
  for (let i = 0; i <= c.length; i++) {
    const k = c.length - i;
    if (i <= 2 && k <= 3 && k >= 1 && codaOk(c.slice(0, i)) && onsetOk(c.slice(i))) return true;
  }
  return false;
};

/** Makes whatever a change left behind sayable again. */
export function tidy(form, lang = {}) {
  let f = form;
  for (let guard = 0; guard < 24; guard++) {
    const g = repair(f, lang);
    if (g === f) break;
    f = g;
  }
  return restress(f, lang);
}

const at = (f, i) => i < 0 || i >= f.length ? ' ' : f[i].s;
const drop = (f, i) => f.filter((_, j) => j !== i);
const put = (f, i, s, like) => { const g = f.slice(); g.splice(i, 0, tok(s, 0, like.m)); return g; };
const set = (f, i, s) => { const g = f.slice(); g[i] = { ...g[i], s }; return g; };

function repair(f, lang) {
  // vowels side by side
  for (let i = 0; i + 1 < f.length; i++) {
    const a = f[i].s, b = f[i + 1].s;
    if (!isV(a) || !isV(b)) continue;
    const st = f[i].st || f[i + 1].st;
    if (b === 'ə' || short(a) === short(b)) { const g = drop(f, i + 1); g[i] = { ...g[i], st, s: short(a) === short(b) ? (lang.length === false ? short(a) : long(a)) : a }; return g; }
    if (a === 'ə') { const g = drop(f, i); g[i] = { ...g[i], st }; return g; }
    if (!f[i].st && SEG[a].height <= 1 && SEG[a].back !== 1 && !isV(at(f, i - 1))) return set(f, i, SEG[a].back === 0 ? 'j' : 'w');
    if (!f[i + 1].st && SEG[b].height === 0 && !SEG[b].long && SEG[b].back !== 1 && !isV(at(f, i + 2))) return set(f, i + 1, SEG[b].back === 0 ? 'j' : 'w');
    return put(f, i + 1, SEG[a].back === 0 ? 'j' : SEG[a].back === 2 ? 'w' : SEG[b].back === 0 ? 'j' : 'w', f[i]);
  }
  // runs of consonants
  for (let i = 0; i < f.length; i++) {
    if (!isC(f[i].s)) continue;
    let j = i; while (j < f.length && isC(f[j].s)) j++;
    const run = f.slice(i, j).map(t => t.s), first = at(f, i - 1) === ' ', last = at(f, j) === ' ';
    const r = repairRun(f, i, run, first, last, lang);
    if (r !== f) return r;
    i = j;
  }
  return f;
}

function repairRun(f, i, run, first, last, lang) {
  const n = run.length;
  if (first && last) return n > 1 ? drop(f, i) : f;             // a word with no vowel left
  // glides caught between consonants turn into vowels
  for (let k = 0; k < n; k++) if (run[k] === 'j' || run[k] === 'w') {
    const before = k > 0 || first, after = k < n - 1 || last;
    if (before && after && !(first && k === 0)) return set(f, i + k, run[k] === 'j' ? 'i' : 'u');
  }
  for (let k = 0; k + 1 < n; k++) {
    const a = run[k], b = run[k + 1];
    if (a === b && (n > 2 || first || last || !lang.gem)) return drop(f, i + k);
    // clusters agree in voice
    if (CLASS.O(a) && CLASS.O(b) && a !== 'h' && b !== 'h' && SEG[a].voice !== SEG[b].voice) {
      if (!last && SEG[b].voice && OPS.voice(a) !== a) return set(f, i + k, OPS.voice(a));
      if (OPS.devoice(a) !== a) return set(f, i + k, OPS.devoice(a));
      if (OPS.devoice(b) !== b) return set(f, i + k + 1, OPS.devoice(b));
    }
    if (b === 'h' && !first) return drop(f, i + k + 1);
    if (a === 'h' && !first) return drop(f, i + k);
    // m/n take the place of a following stop
    if ((a === 'n' || a === 'm' || a === 'ŋ' || a === 'ɲ') && stopish(b)) {
      const want = SEG[b].place === 0 ? 'm' : SEG[b].place === 5 ? 'ŋ' : 'n';
      if (a !== want) return set(f, i + k, want);
    }
  }
  if (first) {
    if (onsetOk(run)) return f;
    if (n > 2) return drop(f, run[0] === 's' ? i + n - 1 : i);
    if (son(run[0]) >= 3) return put(f, i + 1, 'ə', f[i]);
    if (CLASS.R(run[1])) return put(f, i + 1, 'ə', f[i]);
    return drop(f, i);
  }
  if (last) {
    if (codaOk(run)) return f;
    if (n === 1) return drop(f, i);
    if (CLASS.R(run[n - 1]) && !(n === 2 && run[0] === run[1])) {
      if (son(run[n - 1]) >= son(run[n - 2])) return put(f, i + n - 1, 'ə', f[i + n - 1]);
    }
    if (n > 2) return drop(f, i + 1);
    return drop(f, i + (SEG[run[0]].manner === 'nasal' || son(run[0]) > 3 ? 1 : 0));
  }
  if (n === 1) return f;
  if (n === 2) return f;
  if (splitOk(run)) return f;
  // a sonorant trapped in the middle gets a vowel; otherwise the middle stop falls out
  for (let k = 1; k < n - 1; k++) if (CLASS.R(run[k]) && son(run[k - 1]) < son(run[k])) return put(f, i + k, 'ə', f[i + k]);
  for (let k = 1; k < n - 1; k++) if (stopish(run[k])) return drop(f, i + k);
  return drop(f, i + 1);
}

/** Every word needs one beat. */
function restress(f, lang) {
  let start = 0, out = f;
  for (let i = 0; i <= f.length; i++) {
    if (i < f.length && f[i].s !== ' ') continue;
    const vs = [];
    let has = false;
    for (let k = start; k < i; k++) if (isV(f[k].s)) { vs.push(k); has ||= !!f[k].st; }
    if (vs.length && !has) {
      out = out === f ? f.slice() : out;
      const k = pickStress(f, vs, lang.stress || 'initial');
      out[k] = { ...out[k], st: 1 };
    }
    start = i + 1;
  }
  // a stressed schwa opens up into a full vowel
  for (let i = 0; i < out.length; i++) if (out[i].st && out[i].s === 'ə') { if (out === f) out = f.slice(); out[i] = { ...out[i], s: 'e' }; }
  return out;
}
function pickStress(f, vs, rule) {
  const full = vs.filter(k => f[k].s !== 'ə'), v = full.length ? full : vs;
  if (rule === 'final') return v[v.length - 1];
  if (rule === 'penult') return v[Math.max(0, v.length - 2)];
  if (rule === 'latin') {
    if (vs.length < 3) return vs[0];
    const k = vs[vs.length - 2];
    let c = 0; for (let i = k + 1; i < f.length && isC(f[i].s); i++) c++;
    const muta = c === 2 && stopish(f[k + 1].s) && CLASS.L(f[k + 2].s);
    return SEG[f[k].s].long || (c > 1 && !muta) ? k : vs[vs.length - 3];
  }
  return v[0];
}
export function stressBy(form, rule) {
  const f = form.map(t => t.st ? { ...t, st: 0 } : t);
  return restress(f, { stress: rule });
}

/** Writes a form in IPA, with the stress mark at the start of its syllable. */
export function ipa(form, marks = true) {
  let out = '';
  const words = []; let w = [];
  for (const t of form) if (t.s === ' ') { words.push(w); w = []; } else w.push(t);
  words.push(w);
  out = words.map(word => {
    const nv = word.filter(t => isV(t.s)).length, s = word.findIndex(t => t.st);
    let mark = -1;
    if (marks && nv > 1 && s >= 0) {
      let i = s; while (i > 0 && isC(word[i - 1].s)) i--;
      const run = word.slice(i, s).map(t => t.s);
      let k = 0;
      if (i > 0) while (k < run.length && !(onsetOk(run.slice(k)) && codaOk(run.slice(0, k)))) k++;
      if (i > 0 && run.length > 1 && k === 0 && !['l', 'r', 'w', 'j'].includes(run[1])) k = 1;
      mark = i + Math.min(k, run.length);
    }
    return word.map((t, i) => (i === mark ? 'ˈ' : '') + t.s).join('');
  }).join(' ');
  return out;
}

/** How unlike two sounds are, 0 (same) to 1. */
export function segDist(a, b) {
  if (a === b) return 0;
  const A = SEG[a], B = SEG[b];
  if (!A || !B) return 1;
  if (A.v !== B.v) return (A.v ? (A.height === 0 && B.manner === 'glide') : (B.height === 0 && A.manner === 'glide')) ? 0.5 : 1;
  if (A.v) return Math.min(1, 0.05 + Math.abs(A.height - B.height) * 0.17 + Math.abs(A.back - B.back) * 0.16 + (A.round !== B.round ? 0.08 : 0) + (A.long !== B.long ? 0.08 : 0) - (short(a) === short(b) ? 0.05 : 0));
  const ord = { stop: 0, affricate: 1, fricative: 2, nasal: 3.2, lateral: 4.2, rhotic: 5, glide: 5.6 };
  return Math.min(1, 0.05 + Math.abs(ord[A.manner] - ord[B.manner]) * 0.16 + Math.min(4, Math.abs(A.place - B.place)) * 0.12
    + (A.voice !== B.voice ? 0.12 : 0) + ((A.lab || 0) !== (B.lab || 0) ? 0.1 : 0) + ((A.sib || 0) !== (B.sib || 0) ? 0.12 : 0));
}

/** Weighted edit distance between two lists of segments, normalised by length. */
export function formDist(a, b) {
  const n = a.length, m = b.length;
  if (!n || !m) return 1;
  let prev = Array.from({ length: m + 1 }, (_, j) => j * 0.7);
  for (let i = 1; i <= n; i++) {
    const cur = [i * 0.7];
    for (let j = 1; j <= m; j++) cur[j] = Math.min(prev[j] + 0.7, cur[j - 1] + 0.7, prev[j - 1] + segDist(a[i - 1], b[j - 1]) * 1.2);
    prev = cur;
  }
  return prev[m] / Math.max(n, m);
}

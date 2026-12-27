// Languages: an ancestral word-stock per family, then centuries of sound change before
// anyone lands. Two peoples of one family arrive with the same words worn differently.

import { parse, tidy, stressBy, plain, copy, isV, isC, SEG, formDist, fresh } from './phon.js';
import { apply } from './sca.js';
import { LAWS, LAW } from './laws.js';
import { spell, minded } from './spell.js';

// Things worth a word. `is` groups words that would make a name repeat itself.
export const CONCEPTS = {
  hill: ['hill', 'height'], mountain: ['mountain', 'height'], ridge: ['ridge', 'height'], head: ['head', 'point'], nose: ['nose', 'point'],
  river: ['river', 'water'], stream: ['stream', 'water'], water: ['water', 'water'], lake: ['lake', 'mere'], pool: ['pool', 'mere'],
  bay: ['bay', 'bay'], harbour: ['harbour', 'bay'], island: ['island', 'isle'], rock: ['rock', 'isle'],
  upland: ['upland', 'moor'], moor: ['moor', 'moor'], valley: ['valley', 'valley'], marsh: ['marsh', 'marsh'], wood: ['wood', 'wood'], field: ['field', 'field'],
  ford: ['ford'], bridge: ['bridge'], mouth: ['mouth'], meeting: ['meeting-place'], spring: ['spring'],
  farm: ['farm', 'settle'], town: ['town', 'settle'], fort: ['fort', 'fort'], hall: ['hall', 'settle'], market: ['market'], shrine: ['shrine'],
  black: ['black'], white: ['white'], red: ['red'], green: ['green'], grey: ['grey'], blue: ['blue'], brown: ['brown'], bright: ['bright'],
  high: ['high'], big: ['great'], little: ['little'], long: ['long'], broad: ['broad'], deep: ['deep'], old: ['old'], new: ['new'], cold: ['cold'],
  rough: ['rough'], crooked: ['crooked'], bald: ['bald'], swift: ['swift'], quiet: ['quiet'], loud: ['loud'], round: ['round'], steep: ['steep'],
  stone: ['stone'], sand: ['sand'], oak: ['oak'], birch: ['birch'], pine: ['pine'], alder: ['alder'], ash: ['ash tree'], heather: ['heather'], reed: ['reed'],
  wolf: ['wolf'], deer: ['deer'], eagle: ['eagle'], seal: ['seal'], raven: ['raven'], boar: ['boar'], otter: ['otter'], salmon: ['salmon'],
  horse: ['horse'], sheep: ['sheep'], cattle: ['cattle'], goat: ['goat'], gull: ['gull'],
  god: ['god'], king: ['king'], stranger: ['stranger'], wind: ['wind'], sun: ['sun'], moon: ['moon'], snow: ['snow'], mist: ['mist'], fire: ['fire'], salt: ['salt'],
  north: ['north'], south: ['south'], east: ['east'], west: ['west'], upper: ['upper'], nether: ['lower'], people: ['people'], three: ['three'],
};
export const gloss = c => CONCEPTS[c][0];
export const sense = c => CONCEPTS[c]?.[1] || c;
const COMMON = new Set(['hill', 'river', 'water', 'head', 'nose', 'lake', 'bay', 'island', 'ford', 'mouth', 'farm', 'fort', 'black', 'white', 'red', 'big', 'old', 'new', 'stone', 'stream', 'little', 'long', 'high']);

const bag = str => str.trim().split(/\s+/).map(x => { const [s, w] = x.split(':'); return { s: s === '-' ? '' : s, w: +(w || 1) }; });

// Sound-palettes. Each is a loose sketch of a real corner of the world, then shuffled.
const PALETTES = [
  { id: 'western', on: 'b:3 d:3 g:3 t:3 k:4 kʷ:2 m:3 n:3 r:2.5 l:3 s:2.5 w:3 j:1 -:2 b.r:1.2 d.r:1 g.r:.8 t.r:.8 k.r:.6 g.l:1 k.l:.6 s.l:.5 s.n:.4 g.w:.2',
    v: 'a:4 e:3 i:2.5 o:3 u:2 aː:1.4 iː:1 uː:.7', coda: 'n:4 r:4 l:3 s:1 k:2 t:2 d:2 g:1.2 m:1.5 b:1 n.t:.8 n.n:1.2 r.d:.7 r.n:.7 l.t:.5 r.k:.5 k.t:.5 l.l:.5 w:.4', shape: [6, 2.4, 0.5],
    end: 'o.s:4 aː:3 i.s:1.5 u.s:1 o.n:1.5', stress: 'penult', order: 'first', spell: ['cambrian', 'cambrian', 'insular'], gem: true },
  { id: 'northern', on: 'b:3 d:2.5 g:2.5 p:1 t:2.5 k:2.5 f:2 θ:1.2 s:3 h:3 m:2.5 n:2 r:2.5 l:2.5 w:2.5 j:.6 -:1.5 s.t:1.5 s.k:1 b.r:1 g.r:1 d.r:.6 f.l:.7 k.l:.6 h.r:.8 h.l:.5 s.n:.5 b.l:.6 k.n:.4 s.t.r:.5 s.w:.4',
    v: 'a:4 e:2 i:2.6 u:2.4 aː:1 eː:.7 iː:1.2 oː:1.4 uː:1 a.j:1.2 a.w:1.1', coda: 'n:2.5 r:2.5 l:2.5 s:1.3 k:2.5 t:2.5 d:2 g:1.4 m:1.5 f:1 θ:.8 r.g:.8 r.d:.7 l.d:.8 n.d:.8 n.g:.6 s.t:.8 r.n:.7 l.m:.4 x.t:.6 r.k:.5 l.l:.7 k.k:.5', shape: [8, 1.2, 0.3],
    end: 'a:3 u.z:1.4 a.z:2.4 i:1.4 oː:1.4 -:.6', stress: 'initial', order: 'last', spell: ['insular', 'norse', 'insular'], gem: true },
  { id: 'southern', on: 'p:2.5 t:3 k:4 b:1.4 d:1.6 g:1.6 f:2 s:3 m:3 n:2 r:1.6 l:2.6 w:2 kʷ:.8 -:2.6 p.l:.6 k.l:.6 f.l:.5 t.r:.8 p.r:.8 k.r:.6 g.r:.4 s.t:.7 s.p:.4',
    v: 'a:4 e:3 i:2.4 o:2.8 u:2 aː:1 eː:.8 iː:.8 oː:.9 uː:.6 a.w:.4 a.j:.4', coda: 'n:3 r:3 l:3 s:1.4 k:2 t:2.4 d:1.6 m:2 p:1 b:.8 n.t:1 r.t:.7 l.t:.6 r.n:.5 k.t:.6 s.t:.6 l.l:.8 n.n:.6 r.r:.6 m.p:.4', shape: [5, 3.2, 0.7],
    end: 'u.s:3 a:3.4 u.m:1.6 i.s:1.4 oː:.8', stress: 'latin', order: 'first', spell: ['romance', 'romance', 'insular'], gem: true },
  { id: 'pyrenean', on: 'b:3.4 d:1 g:2.4 t:1.6 k:1.4 ts:1.2 tʃ:.8 s:2 ʃ:.8 m:2 n:1.6 l:2.4 -:4.4 h:1.2 j:.6',
    v: 'a:4.5 e:3 i:3 o:2.6 u:2.4 a.j:.6 a.w:.6 e.j:.3', coda: 'r:3 r.r:2 l:2.4 n:2.6 s:1.2 ts:1.2 tʃ:.6 t:1.2 k:1.2 d:1.4 g:1.6 b:1 r.d:.8 n.d:.8 n.t:.4 l.d:.5 r.g:.5 s.k:.5 ɲ:.5', shape: [3, 5, 1.6],
    end: 'a:4 e:2.4 i:2 o:1.4 u:1', stress: 'penult', order: 'last', spell: ['romance', 'insular'], gem: true },
  { id: 'boreal', on: 'p:3 t:3 k:4 s:2.6 h:2.6 m:2.6 n:2 l:2.8 r:1.8 v:2.4 j:1.8 -:2.6',
    v: 'a:4 e:2 i:2.4 o:2 u:2.2 y:1 æ:1.4 ø:.6 aː:1 iː:.6 uː:.7 eː:.4 oː:.5 u.o:.0 a.j:.5 a.w:.5', coda: 'l:2.6 r:2.4 n:2.4 s:1.6 t:1.8 k:1.8 m:1.4 v:1.2 k.k:1.2 t.t:.8 p.p:.6 l.l:1 n.t:.8 r.k:.6 s.k:.7 l.k:.5 h.t:.7 n.n:.6 r.v:.7 l.m:.5 j:.6 s.t:.5', shape: [6, 3, 0.6],
    end: 'a:3.4 i:3 o:1 u:1.6 e:1', stress: 'initial', order: 'last', spell: ['finnic', 'finnic', 'norse'], gem: true },
  { id: 'eastern', on: 'b:2.6 d:2.4 g:2 p:2 t:2 k:2.6 s:2 z:1 ʃ:.8 x:1 tʃ:1 ts:.6 v:2 m:2.4 n:1.6 r:1.4 l:1.8 j:1 -:1 b.r:1 g.r:.8 s.t:.9 s.l:.7 v.r:.5 z.v:.3 s.v:.4 d.r:.6 k.r:.6 g.l:.5 p.r:.6 x.l:.4 m.l:.2 z.l:.3 s.k:.4 t.r:.4',
    v: 'a:3 e:2.6 i:2 o:4 u:1.8 ɨ:1.2 aː:.4 iː:.4', coda: 'r:2.2 l:2.2 n:2 d:1.8 g:1.4 b:1.2 v:1.4 s:1.2 z:.8 k:1.4 t:1.4 m:1 x:.8 r.d:.6 l.g:.3 s.t:.8 r.n:.7 l.n:.3 r.g:.3 tʃ:.5 ʃ:.4 n.k:.4', shape: [5, 2.6, 0.6],
    end: 'a:3.6 o:2.4 u:1.4 i:1 -:1.4', stress: 'penult', order: 'last', spell: ['slavic', 'slavic', 'finnic'], gem: false },
  { id: 'oceanic', on: 'p:2.4 t:2.8 k:3 m:2.8 n:2.2 ŋ:1.4 l:2 r:1.8 h:2.4 w:2 v:.8 s:.8 -:2.4',
    v: 'a:5 e:2.4 i:2.8 o:2.4 u:2.6 aː:.8 oː:.4 uː:.3', coda: 'n:2 k:2 l:2 t:2 m:2 r:1.6 ŋ:1.4 h:1.2 p:1 w:.6 v:.6', shape: [5, 4, 0],
    end: 'a:4 i:2.4 u:2 o:1.8 e:1.6', stress: 'penult', order: 'first', spell: ['oceanic'], gem: false },
];

function perturb(rng, items) {
  // Drop a few sounds and lean on others, so that no two families of one palette sound alike.
  const kept = items.map(i => ({ ...i, w: i.w * Math.exp(rng.gauss(0, 0.55)) }));
  return kept.filter(i => i.w > 0.12);
}
const draw = (rng, items) => rng.weighted(items, i => i.w).s;

export function makeFamily(rng, avoid = []) {
  const P = rng.pick(PALETTES.filter(p => !avoid.includes(p.id)));
  const on = perturb(rng, bag(P.on)), v = perturb(rng, bag(P.v)), coda = perturb(rng, bag(P.coda).map(c => ({ ...c, w: c.s.includes('.') ? c.w * 0.6 : c.w }))), end = perturb(rng, bag(P.end));
  const lang = { gem: P.gem, stress: P.stress };
  const words = {}, used = new Set();
  const root = common => {
    const shape = rng.weighted([1, 2, 3], (_, i) => P.shape[i] * (common ? [6, 0.35, 0][i] : [1.6, 0.9, 0.3][i]));
    let s = '';
    for (let i = 0; i < shape; i++) s += (i ? draw(rng, coda.concat(on.filter(o => o.s && !o.s.includes('.')))) : draw(rng, on)) + '.' + draw(rng, v) + '.';
    return s + draw(rng, coda);
  };
  const make = (common, affix = true) => {
    for (let t = 0; t < 40; t++) {
      const r = root(common), str = affix ? r + '.' + draw(rng, end) : r;
      const f = stressBy(tidy(parse(str), lang), P.stress), key = plain(f);
      if (used.has(key) || f.length < 3 || f.length > (common ? 6 : 8)) continue;
      if ([...used].some(u => u.slice(0, 4) === key.slice(0, 4) && Math.abs(u.length - key.length) < 2)) continue;
      used.add(key); return f;
    }
    return stressBy(tidy(parse(root(false) + '.a'), lang), P.stress);
  };
  for (const c of Object.keys(CONCEPTS)) words[c] = make(COMMON.has(c));
  // One word often does for two things.
  const same = [['river', 'water'], ['mountain', 'hill'], ['bay', 'harbour'], ['pool', 'lake'], ['rock', 'stone'], ['nose', 'head'], ['town', 'farm'], ['town', 'fort'], ['moor', 'upland'], ['hill', 'head'], ['bright', 'white'], ['upland', 'mountain'], ['stream', 'river'], ['big', 'high']];
  const shared = {};
  for (const [a, b] of same) if (rng.chance(0.28)) { words[a] = words[b]; shared[a] = b; }
  const people = Array.from({ length: 34 }, () => make(true, rng.chance(0.7)));
  const gods = Array.from({ length: 4 }, () => make(false));
  return { palette: P, words, people, gods, make, shared };
}

/** A dialect is a language plus the ordered list of laws one place has been through. */
export class Dialect {
  constructor(lang, laws = [], parent = null) { this.lang = lang; this.laws = laws; this.memo = new Map(); this.parent = parent; }
  with(law, year) {
    const kids = this.kids ||= new Map(), key = law.id + '@' + year;
    if (!kids.has(key)) kids.set(key, new Dialect(this.lang, [...this.laws, { law, year }], this));
    return kids.get(key);
  }
  say(word, base = this.lang.words[word]) {
    let f = this.memo.get(word);
    if (!f) {
      f = this.parent ? apply(this.laws[this.laws.length - 1].law.rules, this.parent.say(word, base), this.lang) : base;
      this.memo.set(word, f);
    }
    return f;
  }
  person(i) { return this.say('person:' + i, this.lang.people[i]); }
  god(i) { return this.say('god:' + i, this.lang.gods[i]); }
  /** What sounds this dialect has, and whether its syllables may close. */
  get stock() {
    if (this._stock) return this._stock;
    const c = {}; let closed = 0, vowels = 0;
    for (const w of Object.keys(CONCEPTS)) { const f = this.say(w); f.forEach((t, i) => { c[t.s] = (c[t.s] || 0) + 1; if (isV(t.s)) vowels++; if (isC(t.s) && (!f[i + 1] || isC(f[i + 1].s))) closed++; }); }
    const segs = Object.keys(c).filter(s => c[s] > 1 || SEG[s].v);
    return this._stock = { segs, open: closed / vowels < 0.12 };
  }
}

const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const PROBE = Object.keys(CONCEPTS);

/** Chooses the next sound law a dialect falls into: one that touches many words but spares its length. */
export function nextLaw(rng, dialect, taste, year, extra = []) {
  const words = rng.shuffle(PROBE).slice(0, 44).map(w => dialect.say(w)).concat(extra.slice(0, 16));
  const len = mean(words.map(w => w.length)), before = new Set(words.map(plain)).size;
  const recent = new Map(dialect.laws.map(l => [l.law.id, l.year]));
  const pool = LAWS.map(law => {
    let w = law.w * (taste[law.id] ?? 1);
    if (recent.has(law.id)) w *= year - recent.get(law.id) < 700 ? 0 : 0.25;
    if (law.cut) w *= len < 3.4 ? 0.02 : len < 3.9 ? 0.35 : len > 5 ? 2 : 1;
    if (law.grow) w *= len > 5 ? 0.3 : len < 3.8 ? 1.8 : 1;
    return { law, w };
  });
  for (let t = 0; t < 26; t++) {
    const c = rng.weighted(pool, p => p.w);
    if (!c) break;
    c.w = 0;
    const after = words.map(f => apply(c.law.rules, f, dialect.lang));
    const hit = after.filter((f, i) => f !== words[i]).length / words.length;
    if (hit < 0.05 || (hit < 0.12 && rng.chance(0.5))) continue;
    if (new Set(after.map(plain)).size < before - words.length * 0.08) continue;
    if (mean(after.map(f => f.length)) < 2.9) continue;
    return c.law;
  }
  return null;
}

export function makeLanguage(rng, family, { years, arrives, cousin = null, index }) {
  const P = family.palette;
  const taste = Object.fromEntries(LAWS.map(l => [l.id, Math.exp(rng.gauss(0, 0.8))]));
  const lang = {
    index, family, taste, arrives, palette: P.id,
    order: rng.chance(0.86) ? P.order : (P.order === 'first' ? 'last' : 'first'),
    stress: P.stress, gem: P.gem, spelling: rng.pick(P.spell), cousinOf: cousin,
    words: { ...family.words }, people: family.people, gods: family.gods,
  };
  // Some words are replaced outright over the centuries.
  if (cousin) for (const c of Object.keys(lang.words)) if (rng.chance(0.24)) lang.words[c] = family.make(COMMON.has(c));
  lang.ancestral = { ...lang.words };
  // Laws the language went through on the way here. Cousins share the earliest ones.
  let d = new Dialect(lang);
  const start = arrives - years, sharedLaws = cousin ? cousin.before.slice(0, 2) : [];
  for (const s of sharedLaws) d = d.with(s.law, s.year);
  const n = Math.round(years / 170);
  for (let i = sharedLaws.length; i < n; i++) {
    const year = Math.round(start + (i + rng.next()) * years / n);
    const law = nextLaw(rng, d, taste, year);
    if (law) d = d.with(law, year);
  }
  lang.before = d.laws;
  for (const c of Object.keys(lang.words)) lang.words[c] = d.say(c);
  lang.people = lang.people.map((_, i) => d.person(i));
  lang.gods = lang.gods.map((_, i) => d.god(i));
  // Once stress has had centuries to move, some languages fix it anew.
  if (P.stress === 'latin') lang.stress = 'penult';
  // The people take their name from their own word for themselves.
  const self = spell(lang.words.people, lang.spelling === 'norse' ? 'insular' : lang.spelling).replace(/[^\p{L}]/gu, '');
  lang.self = self;
  lang.name = minded(demonym(self, rng));
  // a possessive ending for "X's farm"
  lang.gen = rng.weighted([{ s: 's', w: 3 }, { s: '', w: 3 }, { s: 'in', w: 1 }, { s: 'an', w: 1 }, { s: 'i', w: 1 }], x => x.w).s;
  lang.bare = rng.chance(0.75); // first halves of compounds shed their endings
  lang.root = new Dialect(lang);
  return lang;
}

function demonym(self, rng) {
  let s = self.replace(/[áàâä]/g, 'a').replace(/[éèêë]/g, 'e').replace(/[íîï]/g, 'i').replace(/[óôö]/g, 'o').replace(/[úûŵü]/g, 'u');
  const long = s.length > 5;
  s = s.replace(/(us|os|az|uz|is|on|um|as)$/i, '').replace(/[aeiouyāēīōūåø]+$/i, '') || self;
  if (s.length < 2) s = self.replace(/[aeiou]$/i, '') || self;
  const tail = rng.pick(long ? ['ic', 'ish', 'an'] : ['ic', 'ish', 'ian', 'ic']);
  return s + tail;
}
export { fresh, formDist, copy };

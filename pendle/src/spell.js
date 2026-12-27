// Spelling. Each people writes in its own habits, and those habits are what the reader
// sees on the map, so a k can be c, k, ck or qu depending on who held the pen.

import { SEG, isV, isC, short } from './phon.js';

const E_ = s => s && isV(s) && SEG[s].back === 0 && !SEG[s].round;

// A context handed to every spelling rule.
function contexts(word) {
  return word.map((t, i) => {
    const s = word[i].s, p = word[i - 1]?.s, n = word[i + 1]?.s, n2 = word[i + 2]?.s;
    return {
      s, p, n, n2, i, st: !!t.st, first: i === 0, last: i === word.length - 1,
      soft: E_(n) || n === 'j', open: n && isC(n) && n2 && isV(n2),
      afterShort: p && isV(p) && !SEG[p].long && !!word[i - 1].st,
      alone: word.filter(x => isV(x.s)).length === 1,
      nextV: n && isV(n), prevV: p && isV(p), prevC: !p || isC(p),
    };
  });
}

const dbl = (c, one, two) => c.afterShort && (c.last || c.nextV) ? two : one;
const glide = (c, off, on) => c.prevV && !c.nextV ? off : on;

const STYLES = {
  // roughly English
  insular: {
    p: c => dbl(c, 'p', c.last ? 'p' : 'pp'), b: c => dbl(c, 'b', c.last ? 'b' : 'bb'), t: c => dbl(c, 't', c.last ? 't' : 'tt'), d: c => dbl(c, 'd', c.last ? 'd' : 'dd'),
    k: c => c.n === 's' ? '' : dbl(c, c.soft || c.last || c.n === 'n' && c.first ? 'k' : 'c', 'ck'), s: c => c.p === 'k' ? 'x' : dbl(c, 's', 'ss'),
    'kʷ': 'qu', 'gʷ': 'gw', g: c => dbl(c, 'g', c.last ? 'g' : 'gg'), f: c => dbl(c, 'f', 'ff'), v: 'v', θ: 'th', ð: 'th', z: c => c.prevV && c.nextV ? 's' : 'z',
    ʃ: 'sh', ʒ: 'zh', tʃ: c => c.last && c.afterShort ? 'tch' : 'ch', dʒ: c => c.last ? (c.afterShort ? 'dge' : 'ge') : c.soft && !c.first ? 'g' : 'j',
    ts: c => c.last ? 'tz' : 'ts', dz: 'dz', x: c => c.prevV ? 'gh' : 'ch', ɣ: 'gh', 'xʷ': 'wh', h: 'h',
    m: c => dbl(c, 'm', c.last ? 'm' : 'mm'), n: c => dbl(c, 'n', c.last ? 'n' : 'nn'), ɲ: c => c.last ? 'gn' : 'ny', ŋ: c => 'kg'.includes(c.n || '-') ? 'n' : 'ng',
    l: c => dbl(c, 'l', 'll'), ɬ: c => c.first ? 'll' : 'lh', ʎ: c => c.last ? 'll' : 'ly', r: c => dbl(c, 'r', c.last ? 'r' : 'rr'), 
    j: c => glide(c, 'y', 'y'), w: c => glide(c, 'w', 'w'),
    a: 'a', æ: 'a', e: 'e', ɛ: 'e', o: 'o', ɔ: 'o', i: c => c.last ? 'y' : 'i', u: 'u', y: c => c.last ? 'ew' : 'u', ø: 'eo', ɨ: 'y', ə: c => c.last ? 'a' : 'e',
    aː: c => c.last ? 'ah' : 'a', eː: c => c.last ? 'ay' : 'ai', iː: c => 'ee', oː: c => c.last ? 'oe' : 'oa', uː: 'oo', ɛː: 'ea', ɔː: c => c.last ? 'aw' : 'au', yː: c => c.last ? 'ew' : 'ui', øː: 'eo', æː: 'a',
    pairs: { aj: c => c.end ? 'igh' : 'y', ej: c => c.end ? 'ay' : 'ai', ow: c => 'ow', aw: c => c.end ? 'ow' : 'ou', oj: c => c.end ? 'oy' : 'oi', ew: 'ew', iw: 'ew', æw: 'ow', ɔj: 'oy', ɔw: 'ow', ɛj: 'ey', æj: 'ay', əj: 'ey', əw: 'ow', uj: 'ui', ɛw: 'ew', øj: 'oy', yj: 'uy' },
    silentE: true,
  },
  // roughly Welsh
  cambrian: {
    p: 'p', b: 'b', t: 't', d: 'd', k: 'c', g: 'g', 'kʷ': 'cw', 'gʷ': c => 'gw', f: 'ff', v: 'f', θ: 'th', ð: 'dd', s: 's', z: 's', ʃ: c => c.nextV ? 'si' : 's', ʒ: c => c.nextV ? 'si' : 's',
    tʃ: 'ts', dʒ: 'j', ts: 'ts', dz: 'ds', x: 'ch', ɣ: 'g', 'xʷ': 'chw', h: 'h', m: 'm', n: c => dbl(c, 'n', c.last ? 'n' : 'nn'), ɲ: c => c.nextV ? 'ni' : 'n', ŋ: c => 'kg'.includes(c.n || '-') ? 'n' : 'ng',
    l: 'l', ɬ: 'll', ʎ: c => c.nextV ? 'li' : 'l', r: c => c.first ? 'rh' : dbl(c, 'r', c.last ? 'r' : 'rr'), j: 'i', w: 'w',
    a: 'a', æ: 'a', e: 'e', ɛ: 'e', o: 'o', ɔ: 'o', i: 'i', u: 'w', y: 'u', ø: 'oe', ɨ: 'y', ə: c => c.last ? 'a' : 'y',
    aː: c => c.alone ? 'â' : 'a', eː: c => c.alone ? 'ê' : 'e', iː: c => c.alone ? 'î' : 'i', oː: c => c.alone ? 'ô' : 'o', uː: c => c.alone ? 'ŵ' : 'w', ɛː: c => c.alone ? 'ê' : 'e', ɔː: c => c.alone ? 'ô' : 'o', yː: c => c.alone ? 'û' : 'u', øː: 'oe', æː: 'a',
    pairs: { aj: 'ai', ej: 'ei', oj: 'oe', uj: 'wy', aw: 'aw', ew: 'ew', iw: 'iw', ow: 'ow', əw: 'yw', ɔj: 'oe', ɛj: 'ei' },
  },
  // roughly Icelandic
  norse: {
    p: c => dbl(c, 'p', c.last ? 'p' : 'pp'), b: 'b', t: c => dbl(c, 't', c.last ? 't' : 'tt'), d: 'd', k: c => dbl(c, 'k', c.last ? 'k' : 'kk'), g: c => dbl(c, 'g', c.last ? 'g' : 'gg'), 'kʷ': 'kv', 'gʷ': 'gv', f: 'f', v: 'v', θ: c => c.first ? 'þ' : 'þ', ð: 'ð', s: 's', z: 's',
    ʃ: 'sj', ʒ: 'sj', tʃ: c => c.nextV ? 'kj' : 'k', dʒ: c => c.nextV ? 'gj' : 'g', ts: 'ts', dz: 'ds', x: c => c.first ? 'h' : 'gh', ɣ: 'g', 'xʷ': 'hv', h: 'h', m: c => dbl(c, 'm', c.last ? 'm' : 'mm'), n: c => dbl(c, 'n', 'nn'), ɲ: c => c.nextV ? 'nj' : 'n', ŋ: c => 'kg'.includes(c.n || '-') ? 'n' : 'ng',
    l: c => dbl(c, 'l', 'll'), ɬ: 'hl', ʎ: c => c.nextV ? 'lj' : 'll', r: c => dbl(c, 'r', c.last ? 'r' : 'rr'), j: 'j', w: 'v',
    a: 'a', æ: 'æ', e: 'e', ɛ: 'e', o: 'o', ɔ: 'o', i: 'i', u: 'u', y: 'y', ø: 'ø', ɨ: 'y', ə: 'e',
    aː: 'á', eː: 'é', iː: 'í', oː: 'ó', uː: 'ú', ɛː: 'æ', ɔː: 'á', yː: 'ý', øː: 'ø', æː: 'æ',
    pairs: { aj: 'ei', ej: 'ei', oj: 'øy', aw: 'au', ow: 'ou', ɔj: 'øy', ɛj: 'ei', æj: 'ei', əw: 'au', ew: 'ev', iw: 'yv', uj: 'øy' },
  },
  // roughly Iberian
  romance: {
    p: 'p', b: 'b', t: 't', d: 'd', k: c => c.soft ? 'qu' : 'c', g: c => c.soft ? 'gu' : 'g', 'kʷ': c => 'cu', 'gʷ': c => 'gu', f: 'f', v: 'v', θ: c => c.soft ? 'c' : 'z', ð: 'd', s: c => c.prevV && c.nextV ? 'ss' : 's', z: c => c.prevV && c.nextV ? 's' : 'z',
    ʃ: 'x', ʒ: c => c.soft ? 'g' : 'j', tʃ: c => c.last ? 'tx' : 'ch', dʒ: c => c.soft ? 'g' : 'j', ts: c => c.soft ? 'c' : c.last ? 'z' : 'ç', dz: 'z', x: c => c.last ? 'h' : 'j', ɣ: c => c.soft ? 'gu' : 'g', 'xʷ': 'ju', h: 'h',
    m: 'm', n: 'n', ɲ: c => c.last ? 'ny' : 'ñ', ŋ: c => 'kg'.includes(c.n || '-') ? 'n' : 'ng', l: 'l', ɬ: 'l', ʎ: c => c.last ? 'l' : 'll', r: c => c.prevV && c.nextV && c.afterShort ? 'r' : 'r', j: c => c.prevC && !c.first ? 'i' : 'y', w: c => c.first ? (c.soft ? 'v' : 'gu') : c.prevV ? 'v' : 'u',
    a: 'a', æ: 'a', e: 'e', ɛ: 'e', o: 'o', ɔ: 'o', i: 'i', u: 'u', y: 'ü', ø: 'eu', ɨ: 'i', ə: 'e', aː: 'a', eː: 'e', iː: 'i', oː: 'o', uː: 'u', ɛː: 'e', ɔː: 'o', yː: 'ü', øː: 'eu', æː: 'a',
    pairs: { aj: c => c.end ? 'ay' : 'ai', ej: c => c.end ? 'ey' : 'ei', oj: c => c.end ? 'oy' : 'oi', uj: c => c.end ? 'uy' : 'ui', aw: 'au', ew: 'eu', ow: 'ou', iw: 'iu', əw: 'eu' },
    accent: true,
  },
  // roughly Czech and Croatian
  slavic: {
    p: 'p', b: 'b', t: 't', d: 'd', k: 'k', g: 'g', 'kʷ': 'kv', 'gʷ': 'gv', f: 'f', v: 'v', θ: 'th', ð: 'đ', s: 's', z: 'z', ʃ: 'š', ʒ: 'ž', tʃ: 'č', dʒ: 'dž', ts: 'c', dz: 'dz', x: 'h', ɣ: 'g', 'xʷ': 'hv', h: 'h',
    m: 'm', n: 'n', ɲ: c => c.nextV ? 'nj' : 'ň', ŋ: 'n', l: 'l', ɬ: 'l', ʎ: 'lj', r: 'r', j: 'j', w: 'v',
    a: 'a', æ: 'ä', e: 'e', ɛ: 'e', o: 'o', ɔ: 'o', i: 'i', u: 'u', y: 'ü', ø: 'ö', ɨ: 'y', ə: c => c.last ? 'a' : 'e', aː: 'á', eː: 'é', iː: 'í', oː: 'ó', uː: 'ú', ɛː: 'é', ɔː: 'ó', yː: 'ü', øː: 'ö', æː: 'á',
    pairs: { aw: 'au', ow: 'ou', ew: 'eu' },
  },
  // roughly Finnish and Estonian
  finnic: {
    p: 'p', b: 'b', t: 't', d: 'd', k: 'k', g: 'g', 'kʷ': 'kv', 'gʷ': 'gv', f: 'f', v: 'v', θ: 'th', ð: 'd', s: 's', z: 's', ʃ: 'š', ʒ: 'ž', tʃ: 'tš', dʒ: 'dž', ts: 'ts', dz: 'ds', x: 'h', ɣ: 'g', 'xʷ': 'hv', h: 'h',
    m: 'm', n: 'n', ɲ: c => c.nextV ? 'nj' : 'n', ŋ: c => 'kg'.includes(c.n || '-') ? 'n' : 'ng', l: 'l', ɬ: 'hl', ʎ: c => c.nextV ? 'lj' : 'l', r: 'r', j: 'j', w: 'v',
    a: 'a', æ: 'ä', e: 'e', ɛ: 'e', o: 'o', ɔ: 'o', i: 'i', u: 'u', y: 'y', ø: 'ö', ɨ: 'õ', ə: 'e', aː: 'aa', eː: 'ee', iː: 'ii', oː: 'oo', uː: 'uu', ɛː: 'ee', ɔː: 'oo', yː: 'yy', øː: 'öö', æː: 'ää',
    pairs: { aj: 'ai', ej: 'ei', oj: 'oi', uj: 'ui', aw: 'au', ow: 'ou', ew: 'eu', iw: 'iu', æj: 'äi', øj: 'öi', yj: 'yi', ɔj: 'oi', ɛj: 'ei' },
  },
  // roughly Maori and Hawaiian
  oceanic: {
    p: 'p', b: 'b', t: 't', d: 'd', k: 'k', g: 'g', 'kʷ': 'kw', 'gʷ': 'gw', f: 'f', v: 'v', θ: 'th', ð: 'dh', s: 's', z: 'z', ʃ: 'sh', ʒ: 'zh', tʃ: 'ch', dʒ: 'j', ts: 'ts', dz: 'dz', x: 'h', ɣ: 'g', 'xʷ': 'wh', h: 'h',
    m: 'm', n: 'n', ɲ: c => c.nextV ? 'ny' : 'n', ŋ: c => 'kg'.includes(c.n || '-') ? 'n' : 'ng', l: 'l', ɬ: 'lh', ʎ: c => c.nextV ? 'ly' : 'l', r: 'r', j: c => c.nextV ? 'y' : 'i', w: c => c.nextV ? 'w' : 'u',
    a: 'a', æ: 'ä', e: 'e', ɛ: 'e', o: 'o', ɔ: 'o', i: 'i', u: 'u', y: 'ü', ø: 'ö', ɨ: 'ï', ə: 'e', aː: 'ā', eː: 'ē', iː: 'ī', oː: 'ō', uː: 'ū', ɛː: 'ē', ɔː: 'ō', yː: 'ü', øː: 'ö', æː: 'ā', pairs: {},
  },
  // what scholars write for forms nobody wrote down
  scholar: {
    p: 'p', b: 'b', t: 't', d: 'd', k: 'k', g: 'g', 'kʷ': 'kʷ', 'gʷ': 'gʷ', f: 'f', v: 'v', θ: 'þ', ð: 'ð', s: 's', z: 'z', ʃ: 'š', ʒ: 'ž', tʃ: 'č', dʒ: 'ǧ', ts: 'ts', dz: 'dz', x: 'x', ɣ: 'ɣ', 'xʷ': 'xʷ', h: 'h',
    m: 'm', n: 'n', ɲ: 'ñ', ŋ: 'ŋ', l: 'l', ɬ: 'ł', ʎ: 'ľ', r: 'r', j: 'y', w: 'w', a: 'a', æ: 'æ', e: 'e', ɛ: 'ɛ', o: 'o', ɔ: 'ɔ', i: 'i', u: 'u', y: 'ü', ø: 'ö', ɨ: 'ï', ə: 'ə',
    aː: 'ā', eː: 'ē', iː: 'ī', oː: 'ō', uː: 'ū', ɛː: 'ɛ̄', ɔː: 'ɔ̄', yː: 'ǖ', øː: 'ȫ', æː: 'ǣ', pairs: {}, lower: true,
  },
};
export const SPELLINGS = Object.keys(STYLES);

/** Spells one word; returns a list of { text, m, id } so letters keep their history. */
function spellWord(word, style) {
  const S = STYLES[style], out = [], ctx = contexts(word);
  const val = (r, c) => typeof r === 'function' ? r(c) : r ?? '';
  for (let i = 0; i < word.length; i++) {
    const t = word[i], n = word[i + 1], c = ctx[i];
    const key = n && isV(t.s) && (n.s === 'j' || n.s === 'w') && !(word[i + 2] && isV(word[i + 2].s)) ? short(t.s) + n.s : null;
    if (key && S.pairs[key]) {
      out.push({ text: val(S.pairs[key], { ...c, end: i + 2 >= word.length }), m: t.m, id: t.id });
      out.push({ text: '', m: n.m, id: n.id });
      i++; continue;
    }
    out.push({ text: val(S[t.s], c), m: t.m, id: t.id });
  }
  if (S.silentE) magicE(word, out);
  if (S.accent) accent(word, out);
  if (!S.lower) {
    const f = out.find(o => o.text);
    if (f) f.text = f.text[0].toUpperCase() + f.text.slice(1);
  }
  return out;
}

// English-style: a long vowel before one final consonant is written with a silent e.
const MAGIC = { aː: 'a', eː: 'a', oː: 'o', ɔː: null, iː: null, uː: 'u' }, MAGICP = { aj: 'i', ej: 'a', ow: 'o' };
function magicE(word, out) {
  const n = word.length, last = word[n - 1]?.s;
  if (n < 2 || !isC(last) || ['w', 'j', 'ŋ', 'ʃ', 'tʃ', 'dʒ', 'x', 'ɣ', 'θ', 'ʎ', 'ɲ', 'h', 'ts'].includes(last)) return;
  const v = word[n - 2], vv = word[n - 3];
  if (!v?.st && !vv?.st) return;
  let i = -1, letter = null;
  if (isV(v.s) && MAGIC[v.s]) { i = n - 2; letter = MAGIC[v.s]; }
  else if (vv && MAGICP[short(vv.s) + v.s]) { i = n - 3; letter = MAGICP[short(vv.s) + v.s]; }
  if (i < 0) return;
  out[i].text = letter;
  out[n - 1].text = (last === 'k' ? 'k' : last === 's' ? 's' : out[n - 1].text) + 'e';
}

const ACUTE = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };
function accent(word, out) {
  const vs = word.map((t, i) => isV(t.s) ? i : -1).filter(i => i >= 0), st = vs.findIndex(i => word[i].st), last = word[word.length - 1].s;
  if (vs.length < 2 || st < 0) return;
  const o = out[vs[st]], open = isV(last) || last === 'n' || last === 's';
  if ((st < vs.length - 2 || (st === vs.length - 1 && open)) && ACUTE[o.text[0]]) o.text = ACUTE[o.text[0]] + o.text.slice(1);
}

export function letters(form, style) {
  const out = []; let word = [];
  const flush = () => { if (word.length) out.push(...spellWord(word, style)); word = []; };
  for (const t of form) { if (t.s === ' ') { flush(); out.push({ text: ' ', m: t.m, id: t.id }); } else word.push(t); }
  flush();
  // no letter three times running (…ll + l…)
  let tail = '';
  for (const o of out) { for (const ch of [...o.text]) { if (tail.endsWith(ch.toLowerCase() + ch.toLowerCase())) o.text = o.text.replace(ch, ''); else tail += ch.toLowerCase(); } }
  return mind(out);
}

// Random sounds will sooner or later spell something vile, and nobody wants that on a map.
// Each rule finds such a string and changes one letter of it: [pattern, which letter, to what].
const RUDE = [
  [/ni+g(?=[aeugh]|\b)/, -1, 'j'], [/ne+gr/, -2, 'v'], [/[ck]unt/, 1, 'o'], [/fuck|phuck/, -2, 'a'], [/shit/, 2, 'e'], [/slut/, 2, 'o'], [/twat/, 2, 'e'], [/wank/, 1, 'e'], [/penis/, 1, 'a'], [/vagin/, 1, 'e'],
  [/kike/, 1, 'e'], [/kaf+[ie]r/, 1, 'o'], [/go{2}k/, 1, 'u'], [/chink/, 2, 'e'], [/tran+[yi]/, 2, 'e'], [/fag+[aeio]?t/, 1, 'e'], [/whore/, 2, 'a'], [/bitch/, 1, 'e'], [/pus+[yi]/, 1, 'o'], [/ji+z{2}/, 1, 'e'], [/dildo/, 1, 'e'],
  [/hitler/, 1, 'e'], [/nazi/, 1, 'e'], [/retard/, 3, 'o'], [/rapist/, 1, 'o'], [/coon(?=s?\b)/, 2, 'u'], [/paki(?=s?\b)/, 3, 'e'],
  [/\bfag(?=s?\b)/, 1, 'e'], [/\bspic(?=s?\b)/, 2, 'e'], [/\bwog(?=s?\b)/, 1, 'e'], [/\bgyp(?=s?\b)/, 1, 'e'], [/\bjews?\b/, 1, 'a'], [/\brape\b/, 3, 'a'], [/\bcocks?\b/, 1, 'e'], [/\bdicks?\b/, 1, 'e'], [/\bpiss\b/, 1, 'e'],
  [/\btits?\b/, 1, 'e'], [/\bcum\b/, 1, 'o'], [/\bass\b/, 0, 'e'], [/\barse\b/, 0, 'o'], [/\banal\b/, 2, 'e'], [/\banus\b/, 2, 'o'], [/\bsemen\b/, 3, 'a'], [/\bputa\b/, 1, 'o'], [/\bporn/, 1, 'e'], [/\bnegro\b/, 1, 'a'],
];
const bareOf = ch => ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()[0] || ch;
function mind(out) {
  for (let pass = 0; pass < 4; pass++) {
    const at = []; let low = ''; out.forEach(o => [...o.text].forEach((ch, i) => { at.push([o, i]); low += bareOf(ch); }));
    let clean = true;
    for (const [re, k, to] of RUDE) {
      const m = re.exec(low); if (!m) continue; clean = false;
      const [o, i] = at[m.index + (k < 0 ? m[0].length + k : k)], cs = [...o.text]; cs[i] = cs[i] === cs[i].toLowerCase() ? to : to.toUpperCase(); o.text = cs.join('');
    }
    if (clean) break;
  }
  return out;
}
/** The same care for a plain string. */
export const minded = text => mind([...text].map(ch => ({ text: ch }))).map(o => o.text).join('');
export const spell = (form, style) => letters(form, style).map(o => o.text).join('');

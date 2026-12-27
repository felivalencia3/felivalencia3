// Three thousand years of people saying the names of things.
//
// Every settlement is a speech community. Peoples land, spread along the easy ground and
// leave the hills to those who were there before. Sound laws start in one place and
// travel outward the same way, so the mountains that part the rivers also part the
// dialects. A name belongs to whoever is living beside the thing it names.

import { Rng } from './rng.js';
import { tok, tidy, copy, isV, isC, SEG, segDist, formDist, stressBy, plain, CLASS } from './phon.js';
import { apply } from './sca.js';
import { CONCEPTS, gloss, sense, makeFamily, makeLanguage, nextLaw, Dialect } from './language.js';
import { ideas } from './coin.js';
import { letters, spell } from './spell.js';

const KEEP = { river: 0.8, hill: 0.62, upland: 0.7, lake: 0.68, bay: 0.55, head: 0.55, isle: 0.72, town: 0.52, land: 0.98 };
// The word a newcomer adds when a borrowed name does not say what the thing is.
const LABEL = { river: ['river', 'water', 'stream'], hill: ['hill', 'mountain', 'head'], upland: ['upland', 'moor', 'mountain'], lake: ['lake'], bay: ['bay'], head: ['head', 'nose'], isle: ['island'], town: ['town', 'fort'], land: ['island'] };
const LABELS = { river: 0.36, hill: 0.55, upland: 0.3, lake: 0.55, bay: 0.5, head: 0.45, isle: 0.55, town: 0.09, land: 0.25 };

export function live(world) {
  const { land, features, parishes } = world;
  const rng = new Rng(land.seed).fork('history');
  const peak = land.peak;
  const state = parishes.map(() => null);                       // who speaks what, where
  for (const p of parishes) p.log = [];
  for (const f of features) f.names = [];
  const langs = [], innovations = [], today = 0;

  // ---- who comes, and when -------------------------------------------------------
  const start = -rng.int(2900, 3300);
  const waves = [
    { arrives: start, share: 1, span: 420 },
    { arrives: -rng.int(1900, 2250), share: rng.range(0.6, 0.84), span: rng.int(260, 480) },
    { arrives: -rng.int(1150, 1450), share: rng.range(0.42, 0.68), span: rng.int(220, 420) },
  ];
  if (rng.chance(0.72)) waves.push({ arrives: -rng.int(720, 940), share: rng.range(0.13, 0.27), span: rng.int(90, 200), raiders: true });
  {
    const fr = rng.fork('families'), A = makeFamily(fr), B = makeFamily(fr, [A.palette.id]), C = makeFamily(fr, [A.palette.id, B.palette.id]), D = makeFamily(fr, [A.palette.id, B.palette.id, C.palette.id]);
    const plan = [[A, null]];
    plan.push(fr.chance(0.2) ? [A, 0] : [B, null]);
    plan.push(fr.chance(0.55) ? (fr.chance(0.5) || plan[1][0] === A ? [A, 0] : [B, 1]) : [C, null]);
    plan.push(fr.chance(0.6) ? [plan[2][0], 2] : [plan[2][0] === C ? D : C, null]);
    waves.forEach((w, i) => {
      const [fam, cousin] = plan[i], c = cousin === null ? null : langs[cousin];
      const years = c ? w.arrives - (c.arrives - c.years) : rng.int(700, 1300);
      let L;
      for (let t = 0; t < 12; t++) {
        L = makeLanguage(rng.fork('lang' + i + '.' + t), fam, { years, arrives: w.arrives, cousin: c, index: i });
        const stem = L.name.slice(0, 4).toLowerCase();
        if (L.self.length > 1 && L.name.length < 11 && !langs.some(o => o.name.slice(0, 4).toLowerCase() === stem)) break;
        if (c) fam.words.people = fam.make(true);
      }
      L.years = years; langs.push(L); w.lang = L;
    });
  }

  // ---- how each people spreads ------------------------------------------------------
  const agenda = new Map();
  const at = (year, fn) => { year = Math.round(year); if (year > today) return; if (!agenda.has(year)) agenda.set(year, []); agenda.get(year).push(fn); };
  const spread = (from, weight, allowed = () => true) => {
    const dist = new Map([[from, 0]]), via = new Map(), open = [[from, 0]], done = new Set();
    while (open.length) {
      open.sort((a, b) => a[1] - b[1]); const [p, c] = open.shift(); if (done.has(p)) continue; done.add(p);
      for (const l of parishes[p].links) { if (!allowed(l.to)) continue; const v = c + weight(l, p); if (v < (dist.get(l.to) ?? Infinity)) { dist.set(l.to, v); via.set(l.to, p); open.push([l.to, v]); } }
    }
    return { dist, via };
  };
  let lastSide = rng.range(0, Math.PI * 2);
  waves.forEach((w, i) => {
    const side = i === 0 ? lastSide : lastSide + rng.range(0.7, 2.4) * (rng.chance(0.5) ? 1 : -1); lastSide = side;
    const coastal = parishes.filter(p => p.coastal);
    const landing = (coastal.length ? coastal : parishes).reduce((b, p) => {
      const s = (p.x / land.W - 0.5) * Math.cos(side) + (p.y / land.H - 0.5) * Math.sin(side) - p.alt / 900 + 0.06 * rng.next();
      return s > b.s ? { p, s } : b;
    }, { p: parishes[0], s: -1e9 }).p;
    w.landing = landing.id;
    const jig = parishes.map(() => rng.range(0.75, 1.35));
    const { dist, via } = spread(landing.id, l => l.cost * jig[l.to] * (1 + parishes[l.to].alt / 170) * (w.raiders && !parishes[l.to].coastal ? 2.6 : 1));
    const reach = [...dist].sort((a, b) => a[1] - b[1]).slice(0, Math.max(3, Math.round(parishes.length * w.share)));
    const far = reach[reach.length - 1][1] || 1;
    for (const [p, d] of reach) at(w.arrives + (d / far) ** 0.9 * w.span, year => arrive(p, w, via.get(p), year));
  });

  // ---- names -------------------------------------------------------------------------
  const current = f => f.names.length && !f.names[f.names.length - 1].ended ? f.names[f.names.length - 1] : null;
  const push = (name, year, type, form, extra = {}) => { name.form = form; name.events.push({ year, type, form, ...extra }); };
  const used = new Map();

  function join(pieces, lang) {
    // Compounds lean on one element: the describing word, wherever it stands.
    const strong = lang.order === 'last' ? 0 : pieces.length - 1;
    let out = [];
    pieces.forEach((p, i) => {
      let part = p.form.filter(t => t.s !== ' ').map(t => tok(t.s, i === strong ? t.st : 0, p.m));
      if (lang.bare && i < pieces.length - 1) {
        let v = part.length - 1; while (v > 0 && isC(part[v].s)) v--;
        if (v > 1 && !p.form[v].st && part.length - v <= 2 && part.slice(0, v).some(t => isV(t.s))) part = part.slice(0, v);
      }
      if (out.length && isV(out[out.length - 1].s) && !out[out.length - 1].st && part.length && isV(part[0].s)) out.pop();
      out = out.concat(part);
    });
    return tidy(out, lang);
  }

  function coin(f, year, why) {
    const st = state[f.parish]; if (!st) return;
    const { lang, dialect } = st, r = rng.fork(`coin${f.id}@${year}`);
    const foreign = parishes[f.parish].links.some(l => state[l.to] && state[l.to].lang !== lang);
    let bigger = null; if (f.kind === 'town') for (const g of features) if (g.kind === 'town' && g.place < f.place && current(g)) { const d = Math.hypot(g.x - f.x, g.y - f.y); if (d < 26 && (!bigger || d < bigger.d)) bigger = { d, x: g.x, y: g.y }; }
    const list = ideas(f, { year, world, wave: lang.index, neighbours: { foreign }, bigger, rng: r, peak });
    for (let t = 0; t < 30; t++) {
      const idea = r.weighted(list, i => i.w); if (!idea) return;
      const key = lang.index + ':' + JSON.stringify([idea.spec, idea.gen]);
      const near = (used.get(key) || []).some(u => Math.hypot(u.x - f.x, u.y - f.y) < (idea.spec ? 400 : 46));
      if (near && t < 24) continue;
      const pieces = [], morphs = [];
      const piece = (form, m) => { m.m = morphs.length; m.lang = lang; m.year = year; m.first = copy(form); morphs.push(m); pieces.push({ form, m: m.m }); };
      const spec = () => {
        const s = idea.spec;
        if (!s) return;
        if (typeof s === 'string') return piece(dialect.say(s), { concept: s, role: 'spec' });
        if (s.person !== undefined) { const form = dialect.person(s.person); return piece(genitive(form, lang, idea.gen), { person: s.person, role: 'spec', said: cap(spell(form, lang.spelling)) }); }
        if (s.god !== undefined) { const form = dialect.god(s.god); return piece(form, { god: s.god, role: 'spec', said: cap(spell(form, lang.spelling)) }); }
        const g = features[s.ref], n = current(g); if (!n) return false;
        return piece(core(n), { ref: g.id, refName: g.names.length - 1, role: 'spec', said: cap(spell(core(n), lang.spelling)) });
      };
      const gen = () => idea.gen && piece(dialect.say(idea.gen), { concept: idea.gen, role: 'gen' });
      if (idea.spec?.ref !== undefined && !current(features[idea.spec.ref])) { idea.w = 0; continue; }
      if (lang.order === 'last') { spec(); gen(); } else { gen(); spec(); }
      const form = pieces.length > 1 ? join(pieces, lang) : tidy(pieces[0].form.map(t => tok(t.s, t.st, 0)), lang);
      if (form.length > 10 || form.length < 2) { idea.w *= 0.2; if (t < 26) continue; }
      if (!used.has(key)) used.set(key, []); used.get(key).push(f);
      const name = { feature: f.id, coined: year, lang, morphs, events: [], form };
      push(name, year, 'coin', form, { lang, why });
      f.names.push(name);
      return name;
    }
  }
  const genitive = (form, lang, gen) => {
    if (!gen || !lang.gen) return form;
    const f = form.slice(), last = f[f.length - 1];
    const add = [...lang.gen].map(c => tok(c, 0, 0));
    if (isV(last.s) && isV(add[0].s)) f.pop();
    if (CLASS.S(last.s) && add[0].s === 's') return form;
    return tidy([...f, ...add], lang);
  };
  /** A name without the label word somebody stuck on it. */
  const core = n => {
    const i = n.form.findIndex(t => t.s === ' '); if (i < 0) return n.form;
    const words = [[]]; for (const t of n.form) t.s === ' ' ? words.push([]) : words[words.length - 1].push(t);
    return words.reduce((b, w) => w.some(t => !n.morphs[t.m].label) && (b === null || w.length > b.length) ? w : b, null) || words[0];
  };

  /** Fits a foreign word into the sounds one's own language has. */
  function adapt(form, dialect) {
    const { segs, open } = dialect.stock, lang = dialect.lang;
    let f = form.map(t => {
      if (t.s === ' ' || segs.includes(t.s)) return { ...t };
      const same = segs.filter(s => isV(s) === isV(t.s));
      return { ...t, s: same.reduce((b, s) => segDist(t.s, s) < segDist(t.s, b) ? s : b, same[0]) };
    });
    if (open) {
      const g = [];
      f.forEach((t, i) => {
        g.push(t); const n = f[i + 1];
        if (isC(t.s) && (!n || n.s === ' ' || (isC(n.s) && !(SEG[n.s].manner === 'glide')))) {
          const v = [...g].reverse().find(x => isV(x.s)) || f.slice(i).find(x => isV(x.s)) || { s: 'a' };
          g.push(tok(v.s.replace('ː', ''), 0, t.m));
        }
      });
      f = g;
    }
    const words = [[]]; for (const t of f) t.s === ' ' ? words.push(t, []) : words[words.length - 1].push(t);
    f = words.flatMap(w => Array.isArray(w) ? stressBy(w, lang.stress) : [w]);
    return tidy(f, lang);
  }

  /** People hear their own words in other people's names. */
  function mishear(name, dialect, r) {
    const f = core(name); if (f.length < 4 || f.length !== name.form.length) return null;
    const S = f.map(t => t.s); let best = null;
    const generic = c => ['hill', 'mountain', 'ridge', 'head', 'nose', 'river', 'stream', 'water', 'lake', 'pool', 'bay', 'harbour', 'island', 'rock', 'valley', 'wood', 'field', 'ford', 'farm', 'town', 'fort', 'hall', 'moor'].includes(c);
    for (const c of Object.keys(CONCEPTS)) {
      const w = dialect.say(c), W = w.map(t => t.s); if (W.length < 3 || W.length > 6) continue;
      for (let L = W.length - 1; L <= W.length + 1; L++) for (const end of [0, 1]) {
        if (L >= S.length + 1 || L < 3) continue;
        if (generic(c) !== ((dialect.lang.order === 'last') === !!end)) continue;
        const chunk = end ? S.slice(S.length - L) : S.slice(0, L), d = formDist(chunk, W);
        if (d > 0.012 && d < 0.21 && (!best || d - W.length * 0.02 < best.score)) best = { score: d - W.length * 0.02, c, w, L, end };
      }
    }
    if (!best) return null;
    const from = best.end ? f.length - best.L : 0, chunk = f.slice(from, from + best.L);
    const swapped = align(chunk, best.w);
    const strong = chunk.some(t => t.st);
    const mid = swapped.map(t => ({ ...t, st: strong ? t.st : 0 }));
    const form = tidy([...f.slice(0, from), ...mid, ...f.slice(from + best.L)], dialect.lang);
    return plain(form) === plain(f) ? null : { form, concept: best.c };
  }
  function align(old, want) {
    // Keeps the thread of each sound that has a counterpart in the word it is mistaken for.
    const n = old.length, m = want.length, D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i + j) * 0.7));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 0.7, D[i][j - 1] + 0.7, D[i - 1][j - 1] + segDist(old[i - 1].s, want[j - 1].s) * 1.2);
    const out = []; let i = n, j = m;
    while (j > 0) {
      if (i > 0 && Math.abs(D[i][j] - (D[i - 1][j - 1] + segDist(old[i - 1].s, want[j - 1].s) * 1.2)) < 1e-9) { out.unshift({ ...old[i - 1], s: want[j - 1].s, st: want[j - 1].st }); i--; j--; }
      else if (i > 0 && Math.abs(D[i][j] - (D[i - 1][j] + 0.7)) < 1e-9) i--;
      else { out.unshift(tok(want[j - 1].s, want[j - 1].st, old[Math.max(0, Math.min(n - 1, i - 1))].m)); j--; }
    }
    return out;
  }

  /** "Pendle" no longer says hill, so somebody says "Pendle Hill". */
  function addLabel(f, name, year, st, type = 'label') {
    const r = rng.fork(`label${f.id}@${year}`), { lang, dialect } = st;
    let c = r.pick(LABEL[f.kind]);
    if (f.kind === 'river' && f.size < 0.4) c = 'stream'; if (f.kind === 'river' && f.size > 0.6) c = 'river';
    if (f.kind === 'isle' && f.area < 30) c = 'rock';
    const word = dialect.say(c), m = name.morphs.length;
    name.morphs.push({ m, lang, year, concept: c, role: 'gen', label: true, first: copy(word) });
    const w = word.map(t => tok(t.s, t.st, m)), gap = tok(' ', 0, m);
    const before = plain(name.form);
    push(name, year, type, lang.order === 'last' ? [...name.form, gap, ...w] : [...w, gap, ...name.form], { lang, concept: c, before });
  }
  /** Does the name still say, in today's words, what kind of thing it is? */
  const transparent = (name, dialect) => name.morphs.some(m => {
    if (m.role !== 'gen' || m.lang !== dialect.lang) return false;
    const now = name.form.filter(t => t.m === m.m).map(t => t.s);
    return now.length && formDist(now, dialect.say(m.concept).map(t => t.s)) < 0.3;
  });

  // ---- events --------------------------------------------------------------------------
  function arrive(p, wave, from, year) {
    const old = state[p], lang = wave.lang, src = from !== undefined && state[from]?.lang === lang ? state[from] : null;
    if (old && old.lang === lang) return;
    const dialect = src ? src.dialect : lang.root;
    state[p] = { lang, dialect };
    parishes[p].log.push({ year, lang, dialect });
    const r = rng.fork(`arrive${p}@${year}`);
    for (const id of parishes[p].features) {
      const f = features[id], name = current(f);
      if (!name) { if (!f.names.length) settleOn(f, year, r); continue; }
      const keep = Math.min(0.98, KEEP[f.kind] + (f.size - 0.5) * 0.45 + (wave.raiders ? 0.12 : 0));
      if (r.chance(keep)) borrow(f, name, state[p], old, year, r);
      else {
        name.ended = { year, lang };
        // A river may be named afresh from the town that still remembers it.
        const town = f.kind === 'river' && features.find(g => g.kind === 'town' && g.river === f.id && current(g)?.morphs.some(m => m.ref === f.id));
        if (town && r.chance(0.7)) at(year + r.int(15, 60), y => backform(f, town, y));
        else at(year + r.int(5, 70), y => { if (!current(f)) coin(f, y, 'renamed'); });
      }
    }
  }
  function settleOn(f, year, r) {
    // Big things are named at once, small ones when somebody needs to. Towns wait to be founded.
    if (f.kind === 'town') {
      const wait = f.place < 10 ? r.int(20, 160) : f.place < 30 ? r.int(100, 900) : r.int(300, 2300);
      const y = Math.min(year + wait, -r.int(380, 900)); f.founded = Math.max(y, year + 10);
      at(f.founded, t => { if (!current(f)) coin(f, t, 'founded'); });
    } else if (f.kind === 'land') at(year + 40, y => { if (!current(f)) coin(f, y, 'named'); });
    else at(year + Math.round(r.range(4, 60) + (1 - f.size) * r.range(0, 240)), y => { if (!current(f)) coin(f, y, 'named'); });
  }
  function borrow(f, name, now, before, year, r) {
    const { lang, dialect } = now;
    const had = name.form;
    push(name, year, 'borrow', adapt(had, dialect), { lang, from: before.lang });
    // What follows takes a while, and the name may have moved on by then.
    const still = () => current(f) === name && state[f.parish].lang === lang, q = r.fork('after');
    if (r.chance(0.5)) at(year + r.int(5, 40), y => { const h = still() && mishear(name, state[f.parish].dialect, q); if (h) push(name, y, 'mishear', h.form, { lang, concept: h.concept }); });
    if (r.chance(LABELS[f.kind])) at(year + r.int(41, 90), y => { if (still() && y < surveyYear && name.morphs.filter(m => m.label).length < 3) addLabel(f, name, y, state[f.parish]); });
  }
  function backform(f, town, year) {
    const st = state[f.parish], tn = current(town); if (current(f) || !st || !tn) return;
    const whole = core(tn), ref = tn.morphs.find(m => m.ref === f.id);
    let bit = whole.filter(t => t.m === ref?.m); if (bit.length < 3 || !bit.some(t => isV(t.s))) bit = whole.slice(0, Math.max(3, Math.ceil(whole.length * 0.6)));
    if (!bit.some(t => isV(t.s))) return void coin(f, year, 'renamed');
    const form = tidy(bit.map(t => tok(t.s, t.st, 0)), st.lang);
    const name = { feature: f.id, coined: year, lang: st.lang, morphs: [{ m: 0, lang: st.lang, year, backform: town.id, refName: town.names.length - 1, role: 'spec', first: form, said: cap(spell(core(tn), st.lang.spelling)) }], events: [], form };
    push(name, year, 'backform', form, { lang: st.lang, town: town.id }); f.names.push(name);
    addLabel(f, name, year + 1, st);
  }

  // Sound laws break out in one place and travel.
  function innovate(lang, year) {
    const homes = parishes.filter(p => state[p.id]?.lang === lang); if (!homes.length) return;
    const r = rng.fork(`law${lang.index}@${year}`);
    const origin = r.weighted(homes, p => 0.2 + (features.find(f => f.site === p.id)?.size || 0) + p.links.filter(l => state[l.to]?.lang === lang).length * 0.08);
    const names = homes.flatMap(p => p.features.map(i => current(features[i])).filter(Boolean)).slice(0, 40).map(n => n.form);
    const law = nextLaw(r, state[origin.id].dialect, lang.taste, year, r.shuffle(names)); if (!law) return;
    const { dist } = spread(origin.id, l => l.cost, q => state[q]?.lang === lang);
    const order = [...dist].sort((a, b) => a[1] - b[1]);
    const reach = r.weighted([[1, 0.36], [r.range(0.4, 0.7), 0.4], [r.range(0.14, 0.32), 0.24]], x => x[1])[0];
    const count = Math.max(2, Math.round(order.length * reach)), pace = r.range(0.5, 1.4);
    const inn = { id: innovations.length, law, lang, year, origin: origin.id, reached: new Map(), whole: reach === 1 };
    innovations.push(inn);
    for (const [p, d] of order.slice(0, count)) at(year + d * pace, y => adopt(p, inn, y));
  }
  function adopt(p, inn, year) {
    const st = state[p]; if (!st || st.lang !== inn.lang || inn.reached.has(p)) return;
    inn.reached.set(p, year);
    st.dialect = st.dialect.with(inn.law, inn.year);
    parishes[p].log.push({ year, lang: st.lang, dialect: st.dialect });
    for (const id of parishes[p].features) {
      const name = current(features[id]); if (!name) continue;
      const next = apply(inn.law.rules, name.form, st.lang);
      if (next !== name.form && plain(next) !== plain(name.form)) push(name, year, 'law', next, { law: inn.law, inn: inn.id, lang: st.lang });
    }
  }
  langs.forEach((L, i) => { let y = L.arrives + rng.int(20, 120); while (y < -20) { const Y = y; at(Y, () => innovate(L, Y)); y += rng.int(55, 150); } });

  const surveyYear = -rng.int(230, 380);

  // The slow housekeeping of everyday speech.
  for (let y = Math.ceil(start / 50) * 50; y < -60; y += 50) at(y + 3, year => {
    const r = rng.fork('tidy' + year);
    for (const f of features) {
      const name = current(f), st = state[f.parish]; if (!name || !st || year - name.coined < 100) continue;
      const labels = name.morphs.filter(m => m.label).length, gap = name.form.some(t => t.s === ' ');
      const size = name.form.length, beats = name.form.filter(t => isV(t.s)).length;
      if (gap && r.chance(0.055)) { fuse(name, year, st, r); continue; }
      if (!gap && labels < 3 && year < surveyYear && f.kind !== 'town' && r.chance(0.035 * LABELS[f.kind] * 2) && !transparent(name, st.dialect)) { addLabel(f, name, year, st); continue; }
      if (!gap && (beats > 2 && size > 6 || size > 8) && r.chance(beats > 3 ? 0.3 : 0.13)) { wear(name, year, st, r); continue; }
      if (f.kind === 'town' && year > -1500 && year < -760 && r.chance(0.005)) { name.ended = { year, lang: st.lang }; at(year + 1, z => coin(f, z, 'renamed')); }
    }
  });
  function fuse(name, year, st, r) {
    const i = name.form.findIndex(t => t.s === ' '); if (i < 0) return;
    if (name.form.length > 13) return;
    const a = name.form.slice(0, i), b = name.form.slice(i + 1).filter(t => t.s !== ' ');
    // the label loses its beat to the name it is leaning on
    const labelFirst = name.morphs[a[0].m].label && !name.morphs[b[0]?.m]?.label;
    const calm = l => l.map(t => ({ ...t, st: 0 }));
    push(name, year, 'fuse', tidy(labelFirst ? [...calm(a), ...b] : [...a, ...calm(b)], st.lang), { lang: st.lang });
  }
  function wear(name, year, st, r) {
    const f = name.form, spots = f.map((t, i) => i).filter(i => i > 0 && i < f.length - 1 && isV(f[i].s) && !f[i].st);
    if (!spots.length) return;
    const i = r.pick(spots), cut = new Set([i]); if (isC(f[i + 1].s) && r.chance(0.6)) cut.add(i + 1);
    const g = tidy(f.filter((_, k) => !cut.has(k)), st.lang);
    if (g.length >= 4 && plain(g) !== plain(f)) push(name, year, 'wear', g, { lang: st.lang });
  }

  // Nothing worth a name goes without one for ever.
  at(-740, year => { for (const f of features) if (!current(f)) coin(f, year, f.names.length ? 'renamed' : 'named'); });

  // Two towns with one name need telling apart.
  const parting = -rng.int(520, 680);
  at(parting, year => {
    const towns = features.filter(f => f.kind === 'town' && current(f)).sort((a, b) => a.place - b.place), r = rng.fork('twins');
    for (let i = 0; i < towns.length; i++) for (let j = i + 1; j < towns.length; j++) {
      const a = current(towns[i]), b = current(towns[j]);
      if (b.twin || formDist(core(a).map(t => t.s), core(b).map(t => t.s)) > 0.04) continue;
      const st = state[towns[j].parish], pair = r.pick([['big', 'little'], ['old', 'new'], ['upper', 'nether']]);
      const up = towns[i].alt > towns[j].alt; b.twin = towns[i].id;
      const word = pair[0] === 'upper' ? (up ? 'nether' : 'upper') : pair[1];
      const form = st.dialect.say(word), m = b.morphs.length;
      b.morphs.push({ m, lang: st.lang, year, concept: word, role: 'affix', affix: true, label: true, first: copy(form) });
      const w = form.map(t => tok(t.s, t.st, m)), gapT = tok(' ', 0, m);
      push(b, year, 'twin', st.lang.order === 'last' ? [...w, gapT, ...b.form] : [...b.form, gapT, ...w], { lang: st.lang, concept: word, twin: towns[i].id });
    }
  });

  // One day somebody writes it all down, and spelling stops moving while speech goes on.
  let surveyor = null;
  at(surveyYear, year => {
    const n = langs.map(L => state.filter(s => s?.lang === L).length); surveyor = langs[n.indexOf(Math.max(...n))];
    const r = rng.fork('survey'), best = parishes.find(p => state[p.id]?.lang === surveyor), sd = state[best.id];
    for (const f of features) {
      const name = current(f); if (!name) continue;
      const st = state[f.parish], home = st.lang === surveyor;
      if (f.kind !== 'town' && f.kind !== 'land' && !name.form.some(t => t.s === ' ') && r.chance(0.22 + (LABELS[f.kind] - 0.4) * 0.5) && !transparent(name, sd.dialect)) addLabel(f, name, year, { lang: surveyor, dialect: home ? st.dialect : sd.dialect }, 'surveylabel');
      // The surveyors' own towns are spelled as their grandparents' charters had them.
      let from = name.form;
      if (home) { const back = year - r.int(60, 240); const e = [...name.events].reverse().find(v => v.year <= back); const last = name.events[name.events.length - 1]; if (e && !name.events.some(v => v.year > back && v.type !== 'law' && v.type !== 'wear')) from = e.form; }
      const ls = letters(from, surveyor.spelling);
      push(name, year, 'survey', name.form, { lang: surveyor });
      name.official = { year, from, letters: ls, text: ls.map(l => l.text).join(''), by: surveyor };
    }
  });

  for (let y = start; y <= today; y++) { const l = agenda.get(y); if (l) for (let i = 0; i < l.length; i++) l[i](y); }

  const alive = langs.filter(L => state.some(s => s?.lang === L));
  return { ...world, langs, waves, innovations, start, surveyYear, surveyor, parting, alive, state, current };
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

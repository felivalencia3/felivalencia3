// Turns a simulated history into something a person can read.

import { gloss } from './language.js';
import { spell } from './spell.js';
import { ipa, isV, formDist, plain } from './phon.js';
import { ROCKS } from './terrain.js';

export const KIND = { river: 'river', hill: 'hill', upland: 'upland', lake: 'lake', bay: 'bay', head: 'headland', isle: 'island', town: 'town', land: 'island' };
const COLOURS = new Set(['black', 'white', 'red', 'green', 'grey', 'blue', 'brown', 'bright']);

export const ago = (y, round = 10) => { const n = Math.max(0, Math.round(-y / round) * round); return n === 0 ? 'today' : `${n.toLocaleString('en-GB')} years ago`; };
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', the ') + ' and the ' + a[a.length - 1];
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const num = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] || String(n);

/** What two words mean as far as a map reader is concerned: is this just "hill" again? */
export function sameThing(concept, kind) {
  const g = {
    river: { river: 1, stream: 1, water: 1 }, hill: { hill: 1, mountain: 1, ridge: 1, head: 1, upland: 1 }, upland: { upland: 1, moor: 1, mountain: 1, hill: 1, ridge: 1 },
    lake: { lake: 1, pool: 1, water: 1 }, bay: { bay: 1, harbour: 1 }, head: { head: 1, nose: 1 }, isle: { island: 1, rock: 1 }, land: { island: 1 }, town: { farm: 1, town: 1, fort: 1, hall: 1 },
  }[kind];
  return !!g?.[concept];
}
export const echoes = (name, kind) => name.morphs.filter(m => m.concept && sameThing(m.concept, kind)).length;

// ---- the state of things in a given year ------------------------------------------------
export function nameAt(f, year) {
  for (let i = f.names.length - 1; i >= 0; i--) { const n = f.names[i]; if (n.coined <= year && !(n.ended && n.ended.year <= year)) return n; }
  return null;
}
export function eventAt(name, year) {
  let e = null; for (const v of name.events) if (v.year <= year) e = v; else break;
  return e;
}
export function writtenAt(name, year) {
  if (name.official && year >= name.official.year) return name.official.text;
  const e = eventAt(name, year); return e ? spell(e.form, e.lang.spelling) : '';
}

// ---- meanings ------------------------------------------------------------------------------
const POSS = { stranger: 'strangers’', king: 'king’s', god: 'god’s' };
function base(name, world, depth = 0) {
  const [spec] = name.morphs.filter(m => m.role === 'spec' && !m.label), [gen] = name.morphs.filter(m => m.role === 'gen' && !m.label);
  const g = gen ? gloss(gen.concept) : null;
  if (!spec) return g;
  if (spec.backform !== undefined) return `river of ${spec.said}`;
  if (spec.person !== undefined) return g ? `${spec.said}’s ${g}` : spec.said;
  if (spec.god !== undefined) return g ? `${spec.said}’s ${g}` : `${spec.said}, a god`;
  if (spec.ref !== undefined) {
    const f = world.features[spec.ref], n = f.names[spec.refName], inner = depth > 1 ? spec.said : base(n, world, depth + 1);
    const the = /^the |’s |, a god$/.test(inner) ? inner.replace(/, a god$/, '') : `the ${inner}`;
    if (g === 'mouth') return `mouth of ${the}`;
    if (g === 'ford' || g === 'bridge') return `${g} on ${the}`;
    if (g === 'head') return `head of ${the}`;
    return `${g} by ${the}`;
  }
  if (spec.concept === 'three' && g) return `three ${{ wood: 'woods', ridge: 'ridges', marsh: 'marshes', valley: 'valleys' }[g] || g + 's'}`;
  const s = POSS[spec.concept] || gloss(spec.concept).replace(' tree', '');
  return g ? `${s} ${g}` : `the ${s} one`;
}
/** "hill hill hill", or "red water", or "mouth of the red water" */
export function meaning(name, world, year = 0) {
  let out = base(name, world).replace(/, a god$/, '');
  for (const m of name.morphs) if (m.label && m.year <= year) out = m.affix ? `${gloss(m.concept)} ${out}` : `${out} ${gloss(m.concept)}`;
  return out;
}
export const titled = s => s.split(' ').map((w, i) => i && ['of', 'the', 'on', 'by', 'a'].includes(w) ? w : cap(w)).join(' ');

const HOW = { river: 'runs over', hill: 'is made of', upland: 'is made of', lake: 'lies in', bay: 'is cut into', head: 'is made of', isle: 'is made of', land: 'is mostly', town: 'stands on' };
export const ground = f => `It ${HOW[f.kind]} ${ROCKS[f.rock].name}.`;

export function facts(f, world) {
  const km = world.land.kmPerUnit;
  switch (f.kind) {
    case 'river': return `A river, ${Math.round(f.len * km)} km long`;
    case 'hill': return `A ${f.height > world.land.peak * 0.6 ? 'mountain' : 'hill'}, ${f.height} m`;
    case 'lake': return `A lake, ${Math.round(f.alt)} m above the sea`;
    case 'upland': return 'High ground';
    case 'bay': return 'A bay';
    case 'head': return 'A headland';
    case 'isle': return `An island of ${Math.max(1, Math.round(f.area * 0.866 * km * km))} km²`;
    case 'land': return `The island, ${Math.round(world.masses[world.mainId].length * 0.866 * km * km / 10) * 10} km²`;
    default: return f.coastal ? 'A town on the coast' : f.river !== undefined ? 'A town on a river' : 'A town';
  }
}

// ---- the story of one name --------------------------------------------------------------------
/** A few plain sentences. Pieces are strings or { word, lang } for foreign words to be set apart. */
export function tell(f, world) {
  const name = f.names[f.names.length - 1], S = [], say = (...p) => S.push(p);
  const W = (form, lang) => ({ word: spell(form, lang.spelling), lang });
  const coin = name.events[0], spec = name.morphs.find(m => m.role === 'spec' && !m.label);
  const lost = f.names.slice(0, -1);
  if (lost.length) {
    const l = lost[lost.length - 1], e = l.events[l.events.length - 1];
    const same = l.ended.lang === e.lang;
    say(lost.length > 1 ? `At least ${num(lost.length)} earlier names are lost. The last was ` : 'It had an earlier name, ', { word: l.official?.text || spell(e.form, e.lang.spelling), lang: e.lang }, `, “${meaning(l, world)}”, ` + (same ? 'which its own people gave up.' : `which went when the ${l.ended.lang.name} came.`));
  }
  if (coin.type === 'backform') {
    const t = world.features[coin.town];
    say(`The old name of the river was forgotten, but the town of `, { word: t.names[name.morphs[0].refName].official?.text || name.morphs[0].said, lang: name.lang }, ` still had it inside. So the ${name.lang.name} named the river after the town, which was named after the river.`);
  } else {
    const why = spec?.concept && COLOURS.has(spec.concept) ? ` ${ground(f)}` : spec?.person !== undefined ? ` Nothing else is known of ${spec.said}.` : spec?.concept === 'stranger' ? strangers(f, name, world) : '';
    say(`The ${name.lang.name} named it about ${ago(name.coined, 50)}: `, W(coin.form, name.lang), `, “${base(name, world)}”.${why}`);
  }
  let since = null;
  const talk = name.events.slice(1).filter(e => e.type !== 'law' && e.type !== 'wear' && e.type !== 'survey');
  let took = 0;
  for (let i = 0; i < talk.length; i++) {
    const e = talk[i];
    if (e.type === 'borrow') {
      const run = [e]; while (talk[i + 1]?.type === 'borrow') run.push(talk[++i]);
      if (run.length > 1) say(`The ${list(run.map(r => r.lang.name))} each took the name over ${took ? 'in turn' : 'without the meaning'}, as `, ...run.flatMap((r, j) => [j ? ', then ' : '', W(r.form, r.lang)]), '.');
      else say(took ? `Then it passed to the ${e.lang.name}, as ` : `The ${e.lang.name} took the name over without the meaning, as `, W(e.form, e.lang), '.');
      took++;
    }
    else if (e.type === 'mishear') say(`They heard their own word for “${gloss(e.concept)}” in it, and bent it to fit: `, W(e.form, e.lang), '.');
    else if (e.type === 'label' || e.type === 'surveylabel') {
      const again = echoesBefore(name, f.kind, e);
      const word = name.morphs.find(m => m.label && m.year === e.year && m.concept === e.concept);
      const fresh = name.events.some(v => v.type === 'borrow' && v.lang === e.lang && e.year - v.year < 130);
      say(e.type === 'surveylabel' ? `The mapmakers added ` : fresh ? `They added ` : `Once it no longer sounded like ${KIND[f.kind] === 'upland' ? 'high ground' : (/^[aeiou]/.test(KIND[f.kind]) ? 'an ' : 'a ') + KIND[f.kind]}, the ${e.lang.name} added `, W(word.first, e.lang), `, “${gloss(e.concept)}”${again ? `, which it already said${again > 1 ? ` ${again === 2 ? 'twice' : num(again) + ' times'}` : ''}` : ''}.`);
    } else if (e.type === 'fuse') since = e;
    else if (e.type === 'twin') say(`There was another `, { word: titleOf(world.features[e.twin], world), lang: e.lang }, `, so this one became “${gloss(e.concept)}”.`);
  }
  if (since) say('Said often enough, the words ran together into one.');
  const first = coin.form.filter(t => t.s !== ' ').length, ids = new Set(name.form.map(t => t.id)), kept = coin.form.filter(t => ids.has(t.id)).length;
  if (first - kept >= 3) say(`Of the ${num(first)} sounds it began with, ${num(kept)} ${kept === 1 ? 'is' : 'are'} left.`);
  const gap = silence(name);
  if (gap > 0.24) say(`It is spelled as it was said in the mapmakers’ day. People now say `, { ipa: ipa(name.form) }, '.');
  return S;
}
const echoesBefore = (name, kind, e) => { const i = name.morphs.findIndex(m => m.label && m.year === e.year && m.concept === e.concept); return name.morphs.slice(0, i).filter(m => m.concept && sameThing(m.concept, kind)).length; };
const titleOf = (f, world) => { const n = world.current(f); return n?.official?.text || ''; };
function strangers(f, name, world) {
  const p = world.parishes[f.parish], near = p.links.map(l => world.parishes[l.to]).map(q => [...q.log].reverse().find(x => x.year <= name.coined)?.lang).filter(L => L && L !== name.lang);
  if (!near.length) return '';
  const L = near[0], alive = world.state.some(s => s?.lang === L);
  return ` The strangers were the ${L.name}, who were there first${alive ? '.' : ' and are now gone.'}`;
}
/** How far speech has moved from spelling. */
export const silence = name => name.official ? formDist(name.official.from.map(t => t.s), name.form.map(t => t.s)) : 0;

// ---- the best things on the island -----------------------------------------------------------------
export function finds(world) {
  const list = [], F = world.features.filter(f => world.current(f)?.official), N = f => world.current(f), T = f => N(f).official.text;
  const top = (arr, score) => arr.map(x => [x, score(x)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const used = new Set(), take = (arr) => arr.find(x => !used.has((x.id ?? x[0].id)));
  const add = (id, title, fs, text) => { fs.forEach(f => used.add(f.id)); list.push({ id, title, features: fs.map(f => f.id), text }); };
  const pretty = f => { const t = T(f); return 1.2 - Math.abs(t.length - 10) / 20; };

  { // hill hill hill
    const f = take(top(F.filter(f => f.kind !== 'land'), f => { const e = echoes(N(f), f.kind); return e < 2 ? 0 : e * 3 - (N(f).morphs.length - e) * 1.6 + pretty(f) + (f.kind === 'hill' ? 0.8 : 0) + (new Set(N(f).morphs.map(m => m.lang)).size) * 0.7; }));
    if (f) { const m = meaning(N(f), world), l = new Set(N(f).morphs.map(x => x.lang.name)).size; add('echo', 'Says it again', [f], [{ f }, ` means “${m}”${l > 1 ? `, in ${num(l)} languages` : ''}.`]); }
  }
  { // one word, two fates
    const pairs = [];
    const key = f => { const m = N(f).morphs.filter(x => !x.label); return m.every(x => x.concept) ? N(f).lang.index + ':' + m.map(x => x.concept).join('+') : null; };
    const by = {}; for (const f of F) { const k = key(f); if (k && f.kind !== 'town') (by[k] ||= []).push(f); }
    const strip = f => N(f).form.filter(t => !N(f).morphs[t.m].label && t.s !== ' ').map(t => t.s);
    for (const g of Object.values(by)) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const d = formDist(strip(g[i]), strip(g[j])); if (d > 0.22) pairs.push([g[i], g[j], d + (g[i].kind === g[j].kind ? 0.5 : 0) + 0.2 * pretty(g[i])]); }
    const p = pairs.filter(p => !used.has(p[0].id) && !used.has(p[1].id)).sort((a, b) => b[2] - a[2])[0];
    if (p) add('twins', 'The same name twice', [p[0], p[1]], [{ f: p[0] }, ' and ', { f: p[1] }, ` began as one word, `, W(N(p[0]).events[0].form, N(p[0]).lang), `, “${base(N(p[0]), world)}”.`]);
  }
  { // misheard
    const f = take(top(F, f => { const e = N(f).events.find(e => e.type === 'mishear'); if (!e) return 0; const m = N(f).morphs.filter(m => !m.label).map(m => m.concept); return m.includes(e.concept) ? 0 : 1 + pretty(f) + (['wolf', 'raven', 'king', 'seal', 'boar', 'eagle', 'horse', 'fire', 'moon', 'goat', 'salt', 'snow', 'god', 'otter', 'gull'].includes(e.concept) ? 1.4 : 0) + e.form.length * 0.08; }));
    if (f) { const e = N(f).events.find(e => e.type === 'mishear'); add('misheard', 'Misheard', [f], [`The ${e.lang.name} heard “${gloss(e.concept)}” in `, { f }, `. It means “${base(N(f), world)}”.`]); }
  }
  { // spelling and speech
    const f = take(top(F, f => { const s = silence(N(f)); return s < 0.24 ? 0 : s * 3 + pretty(f) * 0.6; }));
    if (f) add('silent', 'Not said as written', [f], [{ f }, ' is pronounced ', { ipa: ipa(N(f).form) }, '.']);
  }
  { // river named after the town named after the river
    const f = take(top(F, f => N(f).events[0].type === 'backform' ? 1 + pretty(f) : 0));
    if (f) add('backwards', 'Named backwards', [f, world.features[N(f).events[0].town]], [{ f }, ' is named after ', { f: world.features[N(f).events[0].town] }, ', which is named after the river.']);
  }
  { // worn away
    const f = take(top(F, f => { const a = N(f).events[0].form.length, ids = new Set(N(f).form.map(t => t.id)), b = N(f).events[0].form.filter(t => ids.has(t.id)).length; return a < 6 ? 0 : (a - b) / a + (a - b) * 0.12 + (N(f).form.length < 5 ? 0.5 : 0); }));
    if (f) { const e = N(f).events[0]; add('worn', 'Worn down', [f], [{ f }, ' was once ', W(e.form, N(f).lang), `, “${base(N(f), world)}”.`]); }
  }
  { // cousins: one ancient word reached the island in two languages
    const seen = [];
    for (const A of world.langs) for (const B of world.langs) if (B.cousinOf === A) for (const f of F) for (const m of N(f).morphs) if (m.lang === A && m.concept && A.ancestral[m.concept] === B.ancestral[m.concept])
      for (const g of F) if (g !== f) for (const n of N(g).morphs) if (n.lang === B && n.concept === m.concept) { const d = formDist(m.first.map(t => t.s), n.first.map(t => t.s)); if (d > 0.18 && d < 0.62) seen.push([f, g, m, n, d + 0.2 * (pretty(f) + pretty(g)) + (m.role === 'gen' ? 0 : 0.2)]); }
    const c = seen.filter(c => !used.has(c[0].id) && !used.has(c[1].id)).sort((a, b) => b[4] - a[4])[0];
    if (c) add('cousins', 'Long-lost cousins', [c[0], c[1]], ['The ', W(c[2].first, c[2].lang), ' in ', { f: c[0] }, ' and the ', W(c[3].first, c[3].lang), ' in ', { f: c[1] }, ` were one word for “${gloss(c[2].concept)}”, before the ${c[2].lang.name} and the ${c[3].lang.name} parted.`]);
  }
  { // strangers
    const f = take(top(F, f => N(f).morphs.some(m => m.concept === 'stranger') ? 1 + pretty(f) : 0));
    if (f) add('strangers', 'Who counts as foreign', [f], [{ f }, ` means “${base(N(f), world)}”.${strangers(f, N(f), world)}`]);
  }
  { // the oldest
    const f = take(top(F, f => -N(f).coined / 1000 + new Set(N(f).events.map(e => e.lang)).size * 0.6 + pretty(f) * 0.4));
    if (f) { const l = new Set(N(f).events.map(e => e.lang)).size; add('oldest', 'Oldest still in use', [f], [{ f }, ` is ${(Math.round(-N(f).coined / 50) * 50).toLocaleString('en-GB')} years old${l > 1 ? ` and has been through ${num(l)} languages` : ''}.`]); }
  }
  { // buried names
    const f = take(top(F, f => f.names.length > 2 ? f.names.length + f.size : 0));
    if (f) add('buried', 'Renamed and renamed', [f], [{ f }, ` has had ${num(f.names.length)} names. The first was `, W(f.names[0].events[f.names[0].events.length - 1].form, f.names[0].events[f.names[0].events.length - 1].lang), `, “${meaning(f.names[0], world)}”.`]);
  }
  return list;
  function W(form, lang) { return { word: spell(form, lang.spelling), lang }; }
}
export const flat = (parts, world) => parts.map(p => typeof p === 'string' ? p : p.f ? world.current(p.f).official?.text : p.ipa ? `/${p.ipa}/` : p.word).join('');

/** What happened at one event, in a few words. */
export function headline(e, name, f) {
  switch (e.type) {
    case 'coin': return e.why === 'renamed' ? `Named afresh in ${e.lang.name}` : `Named in ${e.lang.name}`;
    case 'backform': return 'Named after its own town';
    case 'borrow': return `Taken into ${e.lang.name}`;
    case 'mishear': return `Heard as “${gloss(e.concept)}”`;
    case 'label': return `“${cap(gloss(e.concept))}” added`;
    case 'surveylabel': return `“${cap(gloss(e.concept))}” added on the map`;
    case 'fuse': return 'Two words become one';
    case 'wear': return 'Worn short';
    case 'twin': return `“${cap(gloss(e.concept))}” added, to tell it from another`;
    case 'survey': return `Put on the map by ${e.lang.name} surveyors`;
    case 'law': return cap(e.law.name);
  }
  return '';
}
export { base, isV, plain };

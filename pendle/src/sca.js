// Sound changes, written the way historical linguists write them.
//
//     {p t k} > {b d g} / V _ V          softened between vowels
//     k > tʃ / _ I ! s _                 except after s
//     0 > e / # _ s C                    0 means nothing: this one inserts
//     V $r > ...                         see below for the rest
//
// Capital letters are the classes in phon.js. 'V is a stressed vowel, ^V an unstressed
// one, V: a long one, V. a short one. X? is optional, X* any number, ... anything.
// On the right-hand side $1 $2 repeat what was matched, @voice @long @front and so on
// apply a regular shift, @next copies the following sound. Several rules may be joined
// with ;  Each is applied left to right, so a change can feed or block itself.

import { CLASS, OPS, SEG, isV, tok, tidy } from './phon.js';

function item(text) {
  let t = text, quant = '';
  if (t === '...') return { any: true, quant: '*', test: x => x.s !== ' ' };
  if (t === '#') return { edge: true };
  if (t.length > 1 && (t.endsWith('?') || t.endsWith('*'))) { quant = t.at(-1); t = t.slice(0, -1); }
  let st = null, len = null;
  if (t[0] === "'") { st = 1; t = t.slice(1); } else if (t[0] === '^') { st = 0; t = t.slice(1); }
  if (t.length > 1 && t.endsWith(':')) { len = true; t = t.slice(0, -1); } else if (t.length > 1 && t.endsWith('.')) { len = false; t = t.slice(0, -1); }
  const list = t[0] === '{' ? t.slice(1, -1).split('|') : null;
  const one = u => CLASS[u] || (SEG[u] ? s => s === u : null);
  const tests = (list || [t]).map(u => { const f = one(u); if (!f) throw new Error(`unknown symbol "${u}" in a rule`); return f; });
  return {
    list, quant,
    test: x => x.s !== ' ' && (st === null || !!x.st === !!st) && (len === null || !!SEG[x.s].long === len) && tests.some(f => f(x.s)),
  };
}
// Spaces inside braces are part of one item.
const words = str => (str.match(/['^]?\{[^}]*\}[:.]?[?*]?|\S+/g) || []).map(w => w.replace(/\s+/g, m => w.includes('{') ? '|' : m).replace('{|', '{').replace('|}', '}'));

function parseEnv(str) {
  const parts = str.trim().split('_');
  if (parts.length !== 2) throw new Error(`a rule's setting needs one "_": ${str}`);
  return { left: words(parts[0]).map(item).reverse(), right: words(parts[1]).map(item) };
}

export function compile(text) {
  return text.split(';').map(part => {
    let [body, bang] = part.split('!');
    let [change, env] = body.split(' / ');
    const [lhs, rhs] = change.split('>').map(s => s.trim());
    const target = lhs === '0' ? [] : words(lhs).map(item);
    const result = rhs === '0' ? [] : words(rhs).map(w => {
      if (w[0] === '$') return { ref: +w[1] - 1, op: w.includes('@') ? OPS[w.split('@')[1]] : null };
      if (w === '@next') return { next: true };
      if (w === '@prev') return { prev: true };
      if (w[0] === '@') { if (!OPS[w.slice(1)]) throw new Error('unknown shift ' + w); return { op: OPS[w.slice(1)] }; }
      if (w[0] === '{') return { list: w.slice(1, -1).split('|') };
      if (!SEG[w]) throw new Error(`unknown sound "${w}" in ${part}`);
      return { s: w };
    });
    return { target, result, envs: env ? env.split(' | ').map(parseEnv) : [], not: bang ? bang.split(' | ').map(parseEnv) : [], text: part.trim() };
  });
}

// Matches a list of items walking in one direction from pos; true if all fit.
function along(items, k, list, pos, dir) {
  if (k === items.length) return true;
  const it = items[k], t = list[pos], end = pos < 0 || pos >= list.length || t.s === ' ';
  if (it.edge) return end && along(items, k + 1, list, pos, dir);
  const fits = !end && it.test(t);
  if (it.quant === '?') return fits && along(items, k + 1, list, pos + dir, dir) || along(items, k + 1, list, pos, dir);
  if (it.quant === '*') return fits && along(items, k, list, pos + dir, dir) || along(items, k + 1, list, pos, dir);
  return fits && along(items, k + 1, list, pos + dir, dir);
}

function applyOne(rule, form) {
  const out = [], n = form.length, w = rule.target.length;
  let hit = false;
  for (let i = 0; i <= n;) {
    if (i === n && w > 0) break;
    let ok = i + w <= n;
    for (let k = 0; ok && k < w; k++) ok = rule.target[k].test(form[i + k]);
    const env = e => along(e.left, 0, out, out.length - 1, -1) && along(e.right, 0, form, i + w, 1);
    if (ok && rule.envs.length) ok = rule.envs.some(env);
    if (ok && rule.not.length) ok = !rule.not.some(env);
    if (!ok) { if (i < n) out.push(form[i]); i++; continue; }
    const got = form.slice(i, i + w);
    const made = rule.result.map((r, k) => {
      const src = got[r.ref ?? Math.min(k, w - 1)] || form[Math.min(i, n - 1)];
      let s;
      if (r.s) s = r.s;
      else if (r.list) { const idx = rule.target[Math.min(k, w - 1)].list.indexOf(src.s); s = r.list[idx]; }
      else if (r.next) s = form[i + w].s;
      else if (r.prev) s = out[out.length - 1].s;
      else if (r.ref !== undefined) s = r.op ? r.op(src.s) : src.s;
      else s = r.op(src.s);
      return { s, src };
    });
    if (made.length !== w || made.some((x, k) => x.s !== got[k].s)) hit = true;
    const used = new Set();
    const stressed = got.some(t => t.st);
    let placed = false;
    const put = made.map(({ s, src }) => {
      const again = w === 0 || used.has(src.id); used.add(src.id);
      const st = isV(s) && stressed && !placed ? (placed = true, 1) : 0;
      return again ? tok(s, st, src.m) : { ...src, s, st };
    });
    out.push(...put);
    if (w === 0) { if (i < n) out.push(form[i]); i++; } else i += w;
  }
  return hit ? out : form;
}

/** Applies a compiled rule. Returns the same array if nothing changed. */
export function apply(rules, form, lang) {
  let f = form;
  for (const r of rules) f = applyOne(r, f);
  return f === form ? form : tidy(f, lang);
}

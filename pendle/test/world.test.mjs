import test from 'node:test';
import assert from 'node:assert/strict';
import { raiseNow } from '../src/terrain.js';
import { survey } from '../src/features.js';
import { live } from '../src/history.js';
import { apply } from '../src/sca.js';
import { tidy, plain, isV } from '../src/phon.js';
import { finds, flat, tell, meaning, nameAt } from '../src/story.js';

const make = seed => live(survey(raiseNow(seed)));
const worlds = Object.fromEntries(['40', '3'].map(s => [s, make(s)]));

for (const [seed, w] of Object.entries(worlds)) {
  const { land } = w, named = w.features.filter(f => w.current(f));

  test(`sheet ${seed}: every drop of rain reaches the sea`, () => {
    const { rec, sea, mesh, area } = land;
    for (let k = 0; k < mesh.n; k++) {
      if (sea[k]) continue; let j = k, n = 0;
      while (!sea[j]) { const r = rec[j]; assert.ok(r !== j, `water stands still at ${j}`); assert.ok(sea[r] || area[r] > area[j], 'a river shrinks downstream'); j = r; assert.ok(++n < mesh.n, 'water goes in circles'); }
    }
  });

  test(`sheet ${seed}: river length grows with basin area as Hack found in 1957`, () => {
    // L ~ A^h with h near 0.57 on real ground, from about 0.45 to 0.7
    const { rec, sea, mesh, area, order } = land, len = new Float64Array(mesh.n), xs = [], ys = [];
    for (let i = order.length - 1; i >= 0; i--) { const k = order[i]; if (sea[k]) continue; const r = rec[k]; len[r] = Math.max(len[r], len[k] + Math.hypot(mesh.x[k] - mesh.x[r], mesh.y[k] - mesh.y[r])); }
    for (let k = 0; k < mesh.n; k++) if (!sea[k] && area[k] > 60) { xs.push(Math.log(area[k])); ys.push(Math.log(len[k])); }
    const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
    const h = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
    assert.ok(h > 0.45 && h < 0.72, `Hack exponent ${h.toFixed(2)}`);
  });

  test(`sheet ${seed}: every place has a name on the map, and a story`, () => {
    for (const f of w.features) {
      const n = w.current(f); assert.ok(n?.official?.text, `${f.kind} ${f.id} has no name`);
      assert.ok(n.official.text.length < 40); assert.ok(meaning(n, w).length > 2); assert.ok(flat(tell(f, w).flat(), w).length > 30);
      assert.ok(n.form.some(t => isV(t.s)), 'a name needs a vowel');
    }
    assert.ok(finds(w).length >= 7);
  });

  test(`sheet ${seed}: a name's history adds up`, () => {
    let laws = 0;
    for (const f of named) for (const n of f.names) {
      let last = -Infinity; for (const e of n.events) { assert.ok(e.year >= last, 'events out of order'); last = e.year; }
      assert.equal(plain(n.events.at(-1).form), plain(n.form));
      for (let i = 1; i < n.events.length; i++) {
        const e = n.events[i], prev = n.events[i - 1]; if (e.type !== 'law') continue; laws++;
        const again = tidy(apply(e.law.rules, prev.form, e.lang), e.lang);
        assert.equal(plain(e.form), plain(again), `${e.law.id} on ${plain(prev.form)}`);
        assert.notEqual(plain(e.form), plain(prev.form), 'a law that changed nothing is not news');
      }
    }
    assert.ok(laws > 300, `only ${laws} sound changes`);
  });

  test(`sheet ${seed}: threads only ever end; none comes back`, () => {
    for (const f of named) for (const n of f.names) {
      const gone = new Set(); let was = new Set();
      for (const e of n.events) { const now = new Set(e.form.map(t => t.id)); assert.equal(now.size, e.form.length, 'two sounds share a thread'); for (const id of now) assert.ok(!gone.has(id), 'a lost sound returned'); for (const id of was) if (!now.has(id)) gone.add(id); was = now; }
    }
  });

  test(`sheet ${seed}: nobody is anywhere before they land`, () => {
    for (const p of w.parishes) for (const e of p.log) assert.ok(e.year >= e.lang.arrives);
    for (const f of named) { assert.equal(nameAt(f, w.start - 100), null); assert.equal(nameAt(f, 0), w.current(f)); }
  });
}

test('the same sheet number always gives the same island', () => {
  const again = make('3'), names = w => w.features.map(f => w.current(f).official.text).join();
  assert.equal(names(again), names(worlds['3'])); assert.notEqual(names(worlds['3']), names(worlds['40']));
});

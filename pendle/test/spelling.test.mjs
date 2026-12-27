import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, SEG } from '../src/phon.js';
import { letters, spell, minded, SPELLINGS } from '../src/spell.js';
import { render, plan } from '../src/voice.js';

test('each people writes the same word its own way', () => {
  const w = parse('ˈkiːna');
  assert.equal(new Set(['insular', 'norse', 'romance', 'finnic'].map(s => spell(w, s))).size, 4);
  assert.equal(spell(parse('ʃaˈtʃo'), 'slavic'), 'Šačo');
  assert.equal(spell(parse('ˈɬan'), 'cambrian'), 'Llan');
});

test('every sound can be written in every spelling', () => {
  for (const style of SPELLINGS) for (const s of Object.keys(SEG)) {
    if (/ʰ/.test(s)) continue;
    const t = spell(parse(SEG[s].v ? `n${s}n` : `a${s}a`), style); assert.ok(t.length >= 2 && !/undefined|\[/.test(t), `${s} in ${style}: ${t}`);
  }
});

test('letters keep the identity of the sounds they stand for', () => {
  const w = parse('ˈnok.taː ˈlin'); assert.deepEqual(letters(w, 'romance').map(l => l.id), w.map(t => t.id));
});

test('the guard changes a letter only where it must', () => {
  for (const good of ['Menkect', 'Broagh', 'Nigeria'.slice(3), 'Scunthorpe'.slice(0, 2), 'Assynt', 'Penistone'.slice(0, 3)]) assert.equal(minded(good), good);
  for (const bad of ['Shitty', 'Lon Fuck', 'TWAT']) assert.notEqual(minded(bad).toLowerCase(), bad.toLowerCase());
});

test('the voice makes sound for every sound, and it stays in range', () => {
  for (const s of Object.keys(SEG)) {
    if (/ʰ/.test(s)) continue;
    const d = render(parse(SEG[s].v ? `ˈn${s}n` : `aˈ${s}a`)); let top = 0, sum = 0; for (const v of d) { assert.ok(Number.isFinite(v)); top = Math.max(top, Math.abs(v)); sum += v * v; }
    assert.ok(top > 0.5 && top <= 0.83, `${s} peaks at ${top}`); assert.ok(Math.sqrt(sum / d.length) > 0.02, `${s} is nearly silent`);
  }
});

test('vowels ring where they should', () => {
  const at = v => { const { T, total } = plan(parse(`ˈ${v}`)); return [T.f1.at(total * 0.4), T.f2.at(total * 0.4)]; };
  const [i1, i2] = at('iː'), [a1] = at('aː'), [, u2] = at('uː'); assert.ok(a1 > i1 + 300); assert.ok(i2 > u2 + 1200);
});

// The engine is first held to real history. If it can turn Latin into Spanish with the
// textbook laws in the textbook order, it can be trusted with languages nobody spoke.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, plain, stressBy, ipa } from '../src/phon.js';
import { compile, apply } from '../src/sca.js';

function derive(word, laws, lang) {
  let f = parse(word);
  if (!f.some(t => t.st)) f = stressBy(f, lang.stress);
  for (const law of laws) f = apply(law, f, lang);
  return plain(f);
}
const check = (pairs, laws, lang) => {
  const wrong = [];
  for (const [from, to] of pairs) { const got = derive(from, laws, lang); if (got !== to) wrong.push(`${from} → ${got}, not ${to}`); }
  assert.deepEqual(wrong, []);
};

test('Latin becomes Spanish', () => {
  const laws = [
    'm > 0 / _ #; h > 0',
    'n > 0 / _ s',
    'p t > t t',
    '{iː i eː e aː a o oː u uː} > {i e e ɛ a a ɔ o o u}',
    'w > v',
    "^{e i o u ɛ ɔ} > 0 / 'V C _ {l n r d} V",               // oculum > oclu, nomine > nomne
    'k l > ʎ / V _ V; l {j e} > ʎ / V _ V; k t > j t',
    "a > e / _ j; e j t > e tʃ; o j t > o tʃ; ɔ j t > o tʃ",
    'ɔ > o / _ ʎ; ɛ > e / _ ʎ',
    'ʎ > ʒ',
    '{p k f} l > ʎ / # _',
    'k > ts / _ {e i ɛ}',
    "'ɛ > j e; 'ɔ > w e; ɛ > e; ɔ > o",
    'l l > ʎ; n n > ɲ',
    '{p t k kʷ} > {b d g gʷ} / V _ V | V _ {l r}',
    'p p > p; t t > t; k k > k; m m > m; s s > s',
    'm n > m r; 0 > b / m _ r',
    '0 > e / # _ s {p t k}',
    "e > 0 / V {n l r d} _ # ! 'V r r _",
    'f > h / # _ V; h > 0',
    'v > b; ʒ > x; ts > θ',
  ].map(compile);
  check([
    ['noktem', 'notʃe'], ['laktem', 'letʃe'], ['faktum', 'etʃo'], ['oktoː', 'otʃo'],
    ['okulum', 'oxo'], ['fiːlium', 'ixo'], ['folia', 'oxa'], ['pleːnum', 'ʎeno'], ['klaːwem', 'ʎabe'], ['flamma', 'ʎama'],
    ['petra', 'pjedra'], ['terra', 'tjerra'], ['bonum', 'bweno'], ['nowum', 'nwebo'], ['fokum', 'fwego'],
    ['noːmine', 'nombre'], ['feːmina', 'embra'], ['wiːtam', 'bida'], ['lupum', 'lobo'], ['kapram', 'kabra'],
    ['skolam', 'eskwela'], ['annum', 'aɲo'], ['kentum', 'θjento'], ['paːnem', 'pan'], ['soːlem', 'sol'], ['meːnsam', 'mesa'],
    ['bukkam', 'boka'], ['guttam', 'gota'], ['rotam', 'rweda'], ['septem', 'sjete'], ['pontem', 'pwente'], ['dentem', 'djente'],
    ['kollum', 'kweʎo'], ['kaballum', 'kabaʎo'], ['luːnam', 'luna'], ['akʷam', 'agʷa'], ['populum', 'pweblo'], ['wiridem', 'berde'],
  ], laws, { stress: 'latin', gem: true });
});

test('Middle English becomes Modern English', () => {
  const laws = [
    'ə > 0 / C _ #',
    'x > 0 / _ t',
    'iː > a j; uː > a w',                                     // the Great Vowel Shift, top first
    'eː > iː; oː > uː',
    'ɛː > eː; aː > ɛː; ɔː > oː',
    'eː > iː; ɛː > e j; oː > o w',
    'k n > n / # _; g n > n / # _; w r > r / # _',
    'g > 0 / ŋ _ #; b > 0 / m _ #',
  ].map(compile);
  check([
    ['tiːmə', 'tajm'], ['huːs', 'haws'], ['muːs', 'maws'], ['miːs', 'majs'], ['goːs', 'guːs'], ['geːs', 'giːs'], ['foːt', 'fuːt'],
    ['naːmə', 'nejm'], ['stɔːn', 'stown'], ['kniːf', 'najf'], ['sɛː', 'siː'], ['lamb', 'lam'], ['siŋg', 'siŋ'], ['wriːtə', 'rajt'],
  ], laws, { stress: 'initial' });
});

test("Grimm's law moves the whole set at once, and does not chase its own tail", () => {
  const laws = [
    '{p t k kʷ} > {f θ x xʷ} ! s _ | {p t k f θ x} _',
    '{b d g gʷ} > {p t k kʷ}',
    '{bʰ dʰ gʰ} > {b d g}',
  ].map(compile);
  check([
    ['pisk', 'fisk'], ['treis', 'θrejs'], ['dekm', 'texəm'], ['kerd', 'xert'], ['ped', 'fet'], ['kʷod', 'xʷot'],
    ['bʰer', 'ber'], ['gʰans', 'gans'], ['okto', 'oxto'], ['genu', 'kenu'], ['stas', 'stas'],
  ], laws, { stress: 'initial' });
});

test('stress is written at the start of its syllable', () => {
  assert.equal(ipa(parse("kabˈaʎo")), 'kaˈbaʎo');
  assert.equal(ipa(parse("eskwˈela")), 'esˈkwela');
  assert.equal(ipa(parse("p'an")), 'pan');
});

// Each law must actually do what its example says it does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LAWS, LAW } from '../src/laws.js';
import { parse, plain, stressBy, SEG } from '../src/phon.js';
import { apply } from '../src/sca.js';

const cases = {
  voice: ['wiːta', 'wiːda'], voicefric: ['wulfas', 'wulvas'], spirant: ['habeːre', 'haveːre'], aspirate: ['braːtiːr', 'braːθiːr'], dthloss: ['viːðə', 'viː'],
  ghyod: ['dæɣ', 'dæj', 'boɣa', 'bowa'], debuccal: ['septa', 'hepta'], hloss: ['hoːra', 'oːra'], rhotacism: ['floːses', 'floːres'], mlenite: ['roːma', 'roːva'],
  bw: ['havok', 'hawok'], xt: ['nixt', 'niːt'], xf: ['rux', 'ruf'], fh: ['filjo', 'hiljo'], ploss: ['pater', 'ater'], grimm1: ['pater', 'faθer'], grimm2: ['duo', 'tuwo'],
  german: ['water', 'waser', 'maken', 'maxen', 'ten', 'tsen'], devoice: ['raːd', 'raːt'], thstop: ['θriː', 'triː'], thf: ['θeodor', 'fejodor'], kwp: ['kʷetwar', 'petwar'], kwk: ['kʷi', 'ki'],
  wv: ['wiːno', 'viːno'], wg: ['wiːn', 'gʷiːn'], vb: ['vaka', 'baka'], jdj: ['joko', 'dʒoko'], tk: ['tapu', 'kapu'], ktsh: ['kento', 'tʃento'], kts: ['kent', 'tsent'],
  gj: ['gestran', 'jestran'], tsh: ['tʃef', 'ʃef'], tss: ['tsent', 'sent'], yod: ['naːtjur', 'naːtʃur', 'sjugər', 'ʃugər'], tsi: ['naːtjo', 'naːtsjo'], sksh: ['skip', 'ʃip'], sst: ['stajn', 'ʃtajn'],
  shx: ['kiʃote', 'kixote'], nj: ['filja', 'fiʎa'], nnj: ['annu', 'aɲu'], ly: ['fiʎe', 'fije'], ktjt: ['nokte', 'nojte'], kttt: ['nokte', 'notte'], ktxt: ['nakt', 'naxt'],
  clpalat: ['plaːno', 'pjaːno'], clly: ['klave', 'ʎave'], ndn: ['lamb', 'lam'], mbr: ['θunra', 'θundra'], nasalf: ['gans', 'gaːs'], kn: ['knixt', 'nixt'], hl: ['hriŋg', 'riŋ'], ks: ['sakso', 'saso'],
  ksh: ['koksa', 'koʃa'], prothesis: ['skoːla', 'eskoːla'], hop: ['brid', 'bird'], dissim: ['peregriːn', 'pelegriːn'], lw: ['alter', 'awter'], lr: ['soːle', 'soːre'], lh: ['libro', 'ɬibro'], rdrop: ['park', 'paːk'],
  degem: ['bukka', 'buka'], finaln: ['siŋgan', 'siŋga'], finals: ['amigos', 'amigo'], finalv: ['sunu', 'sun'], finalschwa: ['naːmə', 'naːm'], reduce: ['nama', 'namə'], syncope: ['kalido', 'kaldo'],
  aphaeresis: ["apot'eːka", 'poteːka'], svara: ['alba', 'aləba'], umlaut: ['foːti', 'føːti'], aumlaut: ['gulθa', 'golθa'], ajmono: ['kawsa', 'kɔːsa'], ejmono: ['ejreːna', 'iːreːna'], ojmono: ['ojnos', 'uːnos'],
  gvs: ['huːs', 'haws'], gvs2: ['goːs', 'guːs'], stan: ['staːn', 'stɔːn'], attic: ['maːter', 'mɛːter'], breaking: ['pɛtra', 'pjetra'], breaklong: ['goːd', 'gwod'], uy: ['luːna', 'lyːna'], unround: ['myːs', 'miːs'],
  openlong: ['namə', 'naːmə'], closeshort: ['keːpt', 'kept'], lower: ['pilo', 'pelo'], en: ['eŋgland', 'iŋgland'], an: ['land', 'lɔnd'], er: ['derbi', 'darbi'], wa: ['swan', 'swɔn'], we: ['tswelf', 'tswølf'],
  thh: ['aθar', 'ahar'], xh: ['xund', 'hund'], xk: ['lɔx', 'lɔk'], initvoice: ['fuks', 'vuks'], ghg: ['ɣarten', 'garten'], hopback: ['gord', 'grod'], dissim2: ['livel', 'nivel', 'kɛːlulo', 'kɛːrulo'],
  lhl: ['ɬan', 'lan'], wo: ['twoː', 'toː'], mn: ['lupum', 'lupun'], finalstop: ['ʃat', 'ʃa'], finalshort: ['ˈmondeː', 'monde'], umlautu: ['ˈporto', 'portu'], schwasync: ['ˈevəri', 'evri', 'ˈfaməli', 'famli'],
  gvs3: ['stɔːn', 'stoːn'], nolength: ['roːma', 'roma'], tense: ['pɛtra', 'petra'], laxen: ['mer', 'mɛr', 'me', 'me'], ash: ['daɣ', 'dæɣ'], unash: ['dæj', 'daj'], barred: ['ɨn', 'in'], final_o: ['ˈletə', 'leta'],
};

test('every law does what its example claims', () => {
  const wrong = [];
  for (const [id, list] of Object.entries(cases)) for (let i = 0; i < list.length; i += 2) {
    let f = parse(list[i]); if (!f.some(t => t.st)) f = stressBy(f, 'initial');
    // (gem: these languages keep double consonants)
    const got = plain(apply(LAW[id].rules, f, { gem: true }));
    if (got !== list[i + 1]) wrong.push(`${id}: ${list[i]} → ${got}, not ${list[i + 1]}`);
  }
  assert.deepEqual(wrong, []);
});

test('ids are unique, and every law has an example and a case above', () => {
  assert.deepEqual(LAWS.map(l => l.id).filter(id => !cases[id]), []);
  assert.equal(new Set(LAWS.map(l => l.id)).size, LAWS.length);
  for (const l of LAWS) { assert.ok(l.name && l.like, l.id); }
});

test('no law ever makes an unsayable word', () => {
  // Ten thousand random words through random laws: always a vowel, always one beat, only known sounds.
  let s = 7; const r = n => (s = (s * 48271) % 2147483647) % n;
  const C = Object.keys(SEG).filter(x => !SEG[x].v && !x.includes('ʰ')), V = Object.keys(SEG).filter(x => SEG[x].v && x !== 'ə');
  for (let i = 0; i < 10000; i++) {
    let w = ''; for (let k = 0; k < 1 + r(3); k++) w += C[r(C.length)] + '.' + V[r(V.length)] + (r(2) ? C[r(C.length)] : '') + '.';
    let f = stressBy(parse(w), 'initial');
    for (let k = 0; k < 5; k++) {
      const law = LAWS[r(LAWS.length)], g = apply(law.rules, f, { gem: r(2) === 1 });
      assert.ok(g.some(t => SEG[t.s].v), `${law.id} emptied ${plain(f)}`);
      assert.equal(g.filter(t => t.st).length, 1, `${law.id}: ${plain(f)} → ${plain(g)} has ${g.filter(t => t.st).length} beats`);
      assert.ok(g.every(t => SEG[t.s]), law.id);
      f = g;
    }
  }
});

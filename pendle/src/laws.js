// Sound changes that real languages have undergone, each with a real case of it.
// `w` is how readily a language picks it up. `cut` marks the ones that shorten words,
// `grow` the ones that lengthen them, so that no language wears away to nothing.
//
// In the examples, *asterisks* mark words, as in a dictionary.

import { compile } from './sca.js';

const L = (id, law, name, like, w = 1, extra = {}) => ({ id, law, name, like, w, ...extra });

export const LAWS = [
  // ---- consonants soften --------------------------------------------------------
  L('voice', '{p t k kʷ} > {b d g gʷ} / V _ V | V _ {l r j w}', 'p, t, k soften to b, d, g between vowels', 'Latin *vita* became Spanish *vida*', 3),
  L('voicefric', '{f θ s x} > {v ð z ɣ} / V {l r n}? _ V', 'f, th, s begin to buzz between vowels', 'why one *wolf* makes many *wolves*', 1.6),
  L('spirant', '{b d g gʷ} > {v ð ɣ w} / V _ V | V _ {l r j}', 'b, d, g loosen to v, th, gh between vowels', 'Latin *habere* became Italian *avere*', 3),
  L('aspirate', '{p t k} > {f θ x} / V _ V | V _ {l r j}', 'p, t, k loosen to f, th, ch between vowels', 'how Celtic *brātīr* “brother” became Irish *bráthair*', 1.6),
  L('dthloss', 'ð > 0 / V _ V | V _ #', 'soft th falls silent', 'Latin *vita* thinned to *vide*, then to French *vie*', 1.8, { cut: 1 }),
  L('ghyod', 'ɣ > j / E _ | _ E; ɣ > w / U _ | a _ | _ U; ɣ > 0', 'gh melts into y or w', 'Old English *dæg* became *day*, and *boga* became *bow*', 2.4),
  L('debuccal', 's > h / # _ V | V _ V', 's fades to h', 'Latin *septem* “seven” beside Greek *hepta*', 0.9),
  L('hloss', 'h > 0', 'h falls silent', 'Latin *hora* became Italian *ora*', 1.8, { cut: 1 }),
  L('rhotacism', '{s z} > r / V _ V', 's turns to r between vowels', 'Latin *flos* “flower”, but *flores* “flowers”', 0.9),
  L('mlenite', 'm > v / V _ V', 'm loosens to v between vowels', 'Latin *Roma* became Welsh *Rhufain*', 0.9),
  L('bw', 'v > w / V _ V | V _ C', 'v slackens to w', 'Old English *hafoc* became *hawk*', 0.8),
  L('thh', 'θ > h ! _ {r l}', 'th fades to h', 'the th of Irish *athair* “father” is now only a breath', 0.7),
  L('xh', 'x > h / # _ | V _ V; xʷ > h / # _', 'ch weakens to h', 'the h of *hound* was once the ch of *loch*', 1.4),
  L('xt', 'V. x > $1@long / _ t; x > 0 / _ t', 'ch is lost before t, and the vowel stretches', 'the silent gh of *night*', 1.4, { cut: 1 }),
  L('xf', 'x > f / U _ #', 'final ch turns to f', '*rough* and *laugh*, which once ended like *loch*', 0.6),
  L('xk', 'x > k', 'ch hardens to k', 'what *loch* becomes in English mouths', 0.4),
  L('fh', 'f > h / # _ V', 'f thins to h at the start of a word', 'Latin *filius* became Spanish *hijo*', 0.6),
  L('ploss', 'p > 0 / # _ V | V _ V', 'p disappears', 'Latin *pater* beside Irish *athair*', 0.6, { cut: 1 }),

  // ---- consonants harden or shift -------------------------------------------------
  L('grimm1', '{p t k kʷ} > {f θ x xʷ} ! s _ | {p t k f θ x s} _', 'p, t, k become f, th, ch', 'Latin *pater* beside English *father*', 0.7),
  L('grimm2', '{b d g gʷ} > {p t k kʷ} ! N _', 'b, d, g harden to p, t, k', 'Latin *duo* beside English *two*', 0.6),
  L('german', '{p t k} > {f s x} / V _ V | V _ #; t > ts / # _ V', 'p, t, k grow hoarse after a vowel', 'English *water*, *make*, *ten* beside German *Wasser*, *machen*, *zehn*', 0.6),
  L('devoice', '{b d g gʷ v ð z ʒ ɣ dʒ dz} > {p t k kʷ f θ s ʃ x tʃ ts} / _ #', 'the ends of words lose their buzz', 'German *Rad* “wheel”, said just like *Rat*', 1.7),
  L('initvoice', '{f s θ} > {v z ð} / # _ V', 'f and s buzz at the start of a word', 'the *vixen* that belongs to a *fox*', 0.5),
  L('thstop', 'θ > t; ð > d', 'th hardens to t and d', 'English *three* beside Swedish *tre*', 1.5),
  L('thf', 'θ > f; ð > v / V _', 'th becomes f', 'Greek *Theodoros* became Russian *Fyodor*', 0.5),
  L('kwp', 'kʷ > p; gʷ > b', 'qu becomes p', 'Latin *quattuor* “four” beside Welsh *pedwar*', 1.3),
  L('kwk', 'kʷ > k; gʷ > g; xʷ > x', 'qu loses its u', 'Latin *qui*, said with a w, became French *qui*, said without', 1),
  L('wv', 'w > v / # _ V | V _ V', 'w tightens to v', 'the v of *vino* was a w in Latin', 1.6),
  L('wg', 'w > gʷ / # _ V', 'w at the start of a word gains a g', 'Latin *vinum* became Welsh *gwin*', 0.8),
  L('vb', 'v > b / # _ | N _', 'v closes to b', 'Spanish *vaca* “cow”, said with a b', 0.6),
  L('jdj', 'j > dʒ / # _ V', 'y hardens to j', 'Latin *iocus* became Italian *gioco*, and English *joke*', 0.9),
  L('ghg', 'ɣ > g; ð > d', 'gh and soft th close up again', 'why German *Garten* begins with a hard g and Dutch *gracht* does not', 0.7),
  L('tk', 't > k / # _ V | V _ V', 't slips back to k', 'Tongan *tapu* is Hawaiian *kapu*', 0.12),

  // ---- the front of the mouth pulls ------------------------------------------------
  L('ktsh', 'k > tʃ / _ I ! s _; g > dʒ / _ I', 'k becomes ch before e and i', 'Latin *centum*, said with a k, became Italian *cento*', 2.2),
  L('kts', 'k > ts / _ I ! s _; g > dz / _ I', 'k becomes ts before e and i', 'Latin *centum* on its way to French *cent*', 0.9),
  L('gj', 'g > j / _ I | E _ #', 'g melts to y beside e and i', 'German *gestern* beside English *yesterday*', 1.3),
  L('tsh', 'tʃ > ʃ; dʒ > ʒ', 'ch softens to sh', 'English borrowed *chief* before French did this, and *chef* after', 1),
  L('tss', 'ts > s; dz > z', 'ts simplifies to s', 'the c of French *cent*', 1.3),
  L('yod', 't j > tʃ; d j > dʒ; s j > ʃ; z j > ʒ; k j > tʃ', 'ty and sy blur into ch and sh', '*nature* and *sugar*', 2),
  L('tsi', 't > ts / _ {i iː j}', 't hisses before i', 'Latin *natio*, once said with a plain t', 0.7),
  L('sksh', 's k > ʃ / # _ | _ I | _ #', 'sk becomes sh', 'Norse *skip* beside English *ship*', 1.4),
  L('sst', 's > ʃ / # _ C', 's thickens to sh before a consonant', 'German *Stein* beside English *stone*', 0.6),
  L('shx', 'ʃ > x; ʒ > ɣ', 'sh slides back to ch', '*Quixote* became *Quijote*', 0.4),
  L('nj', 'n j > ɲ; l j > ʎ', 'ny and ly become single sounds', 'Latin *filia* became Italian *figlia*', 1.3),
  L('nnj', 'n n > ɲ; l l > ʎ', 'double n and l turn liquid', 'Latin *annus* became Spanish *año*', 1.1),
  L('ly', 'ʎ > j; ɲ > n / _ #', 'ly wears down to y', 'Latin *filia*, by way of *filya*, became French *fille*', 1.2),

  // ---- clusters come apart -----------------------------------------------------------
  L('ktjt', '{k g x} > j / V _ {t d}', 'k melts to y before t', 'Latin *noctem* became French *nuit*', 0.8),
  L('kttt', '{k p g b} > @next / V _ {t d s}', 'kt evens out to tt', 'Latin *noctem* became Italian *notte*', 1),
  L('ktxt', '{k p} > {x f} / V _ {t s}', 'kt loosens to cht', 'the root of Latin *noctem* became German *Nacht*', 0.8),
  L('clpalat', 'l > j / # {p b k g f} _ V', 'l turns to y after a consonant', 'Latin *planus* became Italian *piano*', 0.7),
  L('clly', '{p k f} l > ʎ / # _', 'pl and kl become ly', 'Latin *clavis* “key” became Spanish *llave*', 0.4),
  L('ndn', 'm b > m m; n d > n n; ŋ g > ŋ', 'mb, nd, ng lose their second half', 'the b of *lamb* that nobody says', 1.4, { cut: 1 }),
  L('mbr', '0 > b / m _ {r l}; 0 > d / n _ r; 0 > t / s _ r', 'a stop slips in between m and r', 'Old English *thunor* became *thunder*', 1.1, { grow: 1 }),
  L('nasalf', 'V. N > $1@long / _ {f θ s ʃ x}; V: N > $1 / _ {f θ s ʃ x}', 'n is lost before f, th and s', 'German *Gans* beside English *goose*', 0.9, { cut: 1 }),
  L('kn', '{k g h x} > 0 / # _ n', 'kn drops its k', '*knight* and *gnaw*', 1, { cut: 1 }),
  L('hl', 'h > 0 / # _ {l r n}; w > 0 / # _ {r l}', 'hl and wr drop their first sound', 'Old English *hring* became *ring*', 1.2, { cut: 1 }),
  L('ks', '{k p} > 0 / _ s; k > 0 / _ ts', 'ks simplifies to s', 'Latin *saxum* “rock” became Italian *sasso*', 1, { cut: 1 }),
  L('ksh', 'k s > ʃ; x s > ʃ', 'ks becomes sh', 'Latin *coxa* is still written so in Portuguese, but said *cosha*', 0.6),
  L('prothesis', '0 > e / # _ {s ʃ} {p t k kʷ m n l}', 'a vowel steps in before s and a consonant', 'Latin *schola* became Spanish *escuela*', 0.8, { grow: 1 }),
  L('hop', 'r V > $2 r / C _ {s n d t}', 'r changes places with its vowel', 'Old English *brid* became *bird*', 0.7),
  L('hopback', 'V r > r $1 / {b p t d k g f} _ {n d t s} ! # _', 'a vowel changes places with r', 'the *grade* of *Belgrade*, “town”, was once *gord*', 0.35),
  L('dissim', 'r > l / _ V ... r', 'two r’s in a word keep apart', 'Latin *peregrinus* became *pilgrim*', 0.7),
  L('dissim2', 'l > r / V _ V ... l; l > n / # _ V ... l', 'two l’s in a word keep apart', 'Latin *libella* gave English *level*, but French *niveau*', 0.5),
  L('lw', 'l > w / V _ C | {a o ɔ aː} _ #', 'l darkens to w', 'Latin *alter* became French *autre*', 1),
  L('lr', 'l > r / V _ V', 'l flickers to r', 'Latin *solem* “sun” became Romanian *soare*', 0.5),
  L('lh', 'l > ɬ / # _ V; l l > ɬ', 'l turns breathy', 'Latin *liber* became Welsh *llyfr*', 0.4),
  L('lhl', 'ɬ > l', 'breathy l becomes plain', 'what English visitors do to *Llandudno*', 0.8),
  L('rdrop', 'V. r > $1@long / _ C ! _ {j w}; r > 0 / V _ C ! _ {j w}', 'r fades before a consonant, and the vowel stretches', '*park*, as said in London or Boston', 0.7, { cut: 1 }),
  L('degem', 'p p > p; t t > t; k k > k; b b > b; d d > d; g g > g; f f > f; s s > s; m m > m; n n > n; l l > l; θ θ > θ; x x > x', 'double consonants become single', 'Latin *bucca* became Spanish *boca*', 1.2),
  L('wo', 'w > 0 / C _ {u uː o oː}; j > 0 / C _ {i iː}', 'w is swallowed before o', 'the silent w of *two*', 0.9, { cut: 1 }),

  // ---- the ends of words ---------------------------------------------------------------
  L('mn', 'm > n / _ #', 'final m becomes n', 'the *-m* of Latin endings is *-n* in Greek', 0.7),
  L('finaln', 'n > 0 / ^V _ #', 'final n is dropped', 'Old English *singan* became *sing*', 1, { cut: 1 }),
  L('finals', '{s z} > 0 / ^V _ #', 'final s is dropped', 'the plural s that French writes and does not say', 1.3, { cut: 1 }),
  L('finalstop', '{t d k g} > 0 / V _ #', 'final t, d, k fall silent', 'French *chat*, which rhymes with *ma*', 0.6, { cut: 1 }),
  L('finalv', '^V. > 0 / V C _ # | V C C _ #', 'the last short vowel falls off', 'Old English *sunu* became *son*', 2, { cut: 1 }),
  L('finalschwa', 'ə > 0 / C _ #', 'the last murmur falls off', 'Chaucer’s *name* had two beats', 2.6, { cut: 1 }),
  L('finalshort', '^V: > @short', 'long vowels shorten away from the beat', 'the *-day* of *Monday*, for those who say *Mundy*', 1.6),
  L('reduce', '^V. > ə ! # _ | _ {j w}', 'vowels off the beat blur to a murmur', 'both a’s of *banana* that you don’t lean on', 1.8),
  L('umlautu', '^o > u; ^e > i', 'o and e close up off the beat', 'Portuguese *-o*, said as u', 0.8),
  L('syncope', '^V. > 0 / V C _ C V | V {r l n m s} C _ C V', 'short vowels drop out of the middle', 'Latin *calidus* became Italian *caldo*', 1.7, { cut: 1 }),
  L('schwasync', 'ə > 0 / V C _ C V | V {r l n m s} C _ {r l n m} V', 'the murmur in the middle drops out', '*every* and *family*, said in two beats', 1.6, { cut: 1 }),
  L('aphaeresis', '^V. > 0 / # _ C V', 'an unleaned-on first vowel is lost', 'Latin *apotheca* became Italian *bottega*', 0.8, { cut: 1 }),
  L('svara', "0 > ə / 'V {l r} _ {k x m v f p ɣ g b}", 'a murmur creeps in after l and r', 'Irish *Alba* “Scotland”, said *Alaba*', 0.7, { grow: 1 }),

  // ---- vowels move -----------------------------------------------------------------------
  L('umlaut', "'{a o u aː oː uː ɔ ɔː} > @front / _ C C? {i iː j}", 'an i in the next beat pulls the vowel forward', 'one *foot*, two *feet*', 1.8),
  L('aumlaut', "'u > o / _ C C? {a aː o ə}; 'i > e / _ C C? {a aː o}", 'an a in the next beat pulls the vowel down', 'Gothic *gulth* beside English *gold*', 0.9),
  L('ajmono', 'a j > ɛː ! _ V; a w > ɔː ! _ V', 'ai and au even out into single vowels', 'Latin *causa* became Italian *cosa*', 1.6),
  L('ejmono', 'e j > iː ! _ V; o w > uː ! _ V', 'ei and ou narrow to i and u', 'the ei of ancient Greek *eirene*, now said *irini*', 1.3),
  L('ojmono', 'o j > uː ! _ V; u j > iː ! _ V; e w > uː ! _ V', 'oi narrows to u', 'old Latin *oinos* became *unus* “one”', 0.8),
  L('gvs', 'iː > a j ! _ V; uː > a w ! _ V', 'long i and u break open', 'Old English *hūs* became *house*', 1.2),
  L('gvs2', 'eː > iː; oː > uː; øː > yː', 'long e and o rise', 'Old English *gōs* became *goose*', 1.4),
  L('gvs3', 'ɛː > eː; ɔː > oː; æː > ɛː', 'long open vowels rise', 'why *stone* has the vowel it has', 1.3),
  L('stan', 'aː > ɔː', 'long a rounds', 'Old English *stān* became *stone*', 1.2),
  L('attic', 'aː > ɛː', 'long a moves forward', 'Doric *mātēr* “mother” beside Attic *mētēr*', 0.8),
  L('breaking', "'ɛ > j e ! _ {j w} | {j w} _; 'ɔ > w e ! _ {j w} | {j w} _", 'e and o crack in two under the beat', 'Latin *petra* became Spanish *piedra*', 1),
  L('breaklong', "'eː > j e ! {j w} _; 'oː > w o ! {j w} _", 'long e and o crack in two', 'German *gut* was once *guot*', 0.7),
  L('uy', 'u > y ! _ w | w _; uː > yː ! w _', 'u moves forward', 'Latin *luna* became French *lune*', 0.7),
  L('unround', '{y yː ø øː} > {i iː e eː}', 'rounded front vowels lose their pout', 'Old English *mȳs* became *mice*', 1.8),
  L('openlong', "'V. > @long / _ C V ! _ {j w}", 'vowels stretch before a single consonant', 'Old English *nama* became *name*', 1.2),
  L('closeshort', 'V: > @short / _ C C', 'long vowels shorten before two consonants', '*keep*, but *kept*', 1.6),
  L('nolength', 'V: > @short', 'long and short vowels fall together', 'Latin told the two apart; none of its daughters kept it up', 0.8),
  L('lower', '{i u} > {e o} ! _ {j w ŋ} | {j w} _', 'short i and u fall to e and o', 'Latin *pilus* became Spanish *pelo*', 1.1),
  L('tense', '{ɛ ɔ} > {e o}', 'open e and o close up', 'Spanish keeps one e where Italian keeps two', 1),
  L('laxen', "'{e o} > {ɛ ɔ} / _ C C | _ C #", 'e and o open up in closed syllables', 'French *mer*, against *mes*', 0.7),
  L('en', '{e ɛ} > i / _ N C | _ ŋ', 'e rises before n', 'how *England* is said', 0.9),
  L('an', 'a > ɔ / _ N C | _ N #', 'a rounds before n', 'Old English *land*, also written *lond*', 0.8),
  L('ash', 'a > æ ! _ {l r w j} | w _', 'a moves forward', 'Old English *dæg* beside German *Tag*', 0.7),
  L('unash', '{æ æː} > {a aː}', 'a moves back again', 'Old English *dæg* on its way to *day*', 1.2),
  L('er', '{e ɛ} > a / _ r C', 'e opens before r', '*Derby*, said *Darby*', 0.9),
  L('wa', 'a > ɔ / w _ ! _ {k g x ŋ}', 'a rounds after w', '*swan* and *water*', 0.8),
  L('we', '{e i} > {ø y} / w _ | _ l P', 'w rounds the e beside it', 'German *zwelf* “twelve” became *zwölf*', 0.4),
  L('barred', 'ɨ > i', 'the blurred i sharpens', 'the *u* of Welsh, as said in the south', 1),
  L('final_o', '^ə > a / _ #', 'the last murmur opens to a', 'the end of *letter*, as said in east London', 0.35),
];

for (const l of LAWS) {
  l.rules = compile(l.law);
  l.show = l.law.split(';').map(s => s.trim()
    .replace(/ > /g, ' → ').replace(/(^| )0(?= |$)/g, '$1∅').replace(/ \/ /, ' / ').replace(/ ! /, ', not ').replace(/ \| /g, ' or ')
    .replace(/\^/g, 'unstressed ').replace(/'(?=[{A-Zɛɔaeou])/g, 'stressed ').replace(/\$1@long/g, 'long $1').replace(/@next/g, 'the next sound')
    .replace(/@long/g, 'long').replace(/@short/g, 'short').replace(/@front/g, 'fronted')).join(';  ');
}
export const LAW = Object.fromEntries(LAWS.map(l => [l.id, l]));

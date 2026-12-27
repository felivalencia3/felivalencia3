// Prints an island's place-name dictionary.   node tools/gazetteer.mjs [seed] [--all]
import { raiseNow } from '../src/terrain.js';
import { survey } from '../src/features.js';
import { live } from '../src/history.js';
import { tell, meaning, facts, finds, flat, headline, ago, echoes } from '../src/story.js';
import { spell } from '../src/spell.js';
import { ipa } from '../src/phon.js';

const args = process.argv.slice(2), seed = args.find(a => !a.startsWith('-')) ?? '1', all = args.includes('--all');
const w = live(survey(raiseNow(seed)));
const isle = w.features.find(f => f.kind === 'land');
console.log(`\n${w.current(isle).official.text.toUpperCase()}   seed ${seed}\n`);
for (const L of w.langs) console.log(`  ${L.name.padEnd(14)} landed ${ago(L.arrives)}${L.cousinOf ? `, cousins of the ${L.cousinOf.name}` : ''}; now spoken in ${w.state.filter(s => s?.lang === L).length} of ${w.parishes.length} districts`);
console.log();
for (const f of finds(w)) console.log(`  ${f.title}: ${flat(f.text, w)}`);
console.log();
const list = w.features.filter(f => w.current(f)?.official).sort((a, b) => w.current(a).official.text.localeCompare(w.current(b).official.text));
for (const f of all ? list : list.filter((_, i) => i % 9 === 0)) {
  const n = w.current(f);
  console.log(`${n.official.text}  /${ipa(n.form)}/  “${meaning(n, w)}”`);
  console.log(`    ${facts(f, w)}. ${tell(f, w).map(p => flat(p, w)).join(' ')}`);
  if (args.includes('--steps')) for (const e of n.events) console.log(`      ${ago(e.year).padStart(16)}  ${spell(e.form, e.lang.spelling).padEnd(20)} ${('/' + ipa(e.form) + '/').padEnd(22)} ${headline(e, n, f)}`);
}

// Folds the page, its styles and its modules into one file that opens anywhere, even from disk.
//   node tools/build.mjs [out.html]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), out = resolve(process.argv[2] || join(root, 'pendle.html'));
const order = [], seen = new Set(), open = new Set();

function visit(file) {
  if (seen.has(file)) return; if (open.has(file)) throw new Error(`circular import through ${file}`);
  open.add(file); const src = readFileSync(join(root, 'src', file), 'utf8'), wanted = [];
  let body = src.replace(/^import\s*\{([^}]*)\}\s*from\s*'\.\/([\w.-]+)';[ \t]*$/gm, (_, names, from) => {
    visit(from); wanted.push(from);
    return `const {${names.replace(/\s+as\s+/g, ': ')}} = __pendle['${from}'];`;
  });
  if (/^\s*import\s/m.test(body)) throw new Error(`an import in ${file} is in a form this tool does not know`);
  const names = [];
  body = body.replace(/^export\s*\{([^}]*)\};?[ \t]*$/gm, (_, list) => { for (const n of list.split(',').map(x => x.trim()).filter(Boolean)) { const [a, b] = n.split(/\s+as\s+/); names.push(b ? `${b}: ${a}` : a); } return ''; });
  body = body.replace(/^export\s+((?:const|let|class|function\*?)\s+([\w$]+))/gm, (_, whole, n) => { names.push(n); return whole; });
  if (/^\s*export\s/m.test(body)) throw new Error(`an export in ${file} is in a form this tool does not know`);
  order.push(`// ---- ${file}\n__pendle['${file}'] = (() => {\n${body.trim()}\nreturn { ${[...new Set(names)].join(', ')} };\n})();`);
  open.delete(file); seen.add(file);
}
visit('main.js');

const script = `(() => {\n'use strict';\nconst __pendle = Object.create(null);\n${order.join('\n\n')}\n})();`.replace(/<\/(script)/gi, '<\\/$1');
const css = readFileSync(join(root, 'style.css'), 'utf8').trim();
const swap = (html, find, put) => { if (!html.includes(find)) throw new Error(`index.html has no ${find}`); return html.replace(find, () => put); };
let html = readFileSync(join(root, 'index.html'), 'utf8');
html = swap(html, '<link rel="stylesheet" href="style.css">', `<style>\n${css}\n</style>`);
html = swap(html, '<script type="module" src="src/main.js"></script>', `<script>\n${script}\n</script>`);
mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, html);
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB, ${order.length} modules`);

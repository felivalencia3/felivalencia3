// A tiny static server, because browsers will not load modules from file://
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +process.env.PORT || 4173;
const type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
http.createServer((q, r) => {
  const f = path.join(root, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, ''));
  const file = f.endsWith(path.sep) ? path.join(f, 'index.html') : f;
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { r.writeHead(404); return r.end('not found'); }
  r.writeHead(200, { 'content-type': (type[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }); fs.createReadStream(file).pipe(r);
}).listen(port, '127.0.0.1', () => console.log(`Pendle: http://localhost:${port}/`));

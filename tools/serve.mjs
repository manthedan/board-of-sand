// node tools/serve.mjs [port]: serves site/ and tools/dev.html
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
/** also(q, r): somebody else who may answer first, and says so by returning true (tools/lamps.mjs). */
export const serve = (port, also) => new Promise(ok => {
  const s = http.createServer((q, r) => {
    if (also?.(q, r)) return;
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
  }).listen(port, '127.0.0.1', () => ok(s));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(+process.argv[2] || 8123); console.log('http://127.0.0.1:' + s.address().port + '/site/'); }

// Writes into site/sw.js what the site is made of, so that a visitor's device knows what to fetch and what it already has.
// node tools/seal.mjs          after every change to site/, before a deploy (tools/deploy.mjs does it)
// node tools/seal.mjs check    is the list still true?
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
/** Not needed to play: the page for lost addresses, the licence, and the pictures that are for others to fetch. */
const OUT = [/^404\.html$/, /^sw\.js$/, /^_/, /^fonts\/OFL/, /^share\/(?!icon-48)/, /^\./];
const sealed = (sw, list) => sw.replace(/const FILES = \{[^}]*\};/, () => `const FILES = {\n${list.join(',\n')}\n};`).replace(/const SEAL = '\w*'/, () => `const SEAL = '${crypto.createHash('sha256').update(list.join()).digest('hex').slice(0, 10)}'`);
export function seal(write, site = SITE) {
  const sw = path.join(site, 'sw.js'), files = fs.readdirSync(site, { recursive: true, withFileTypes: true }).filter(d => d.isFile()).map(d => path.relative(site, path.join(d.parentPath, d.name)).split(path.sep).join('/')).filter(f => !OUT.some(r => r.test(f))).sort();
  const list = files.map(f => `  ${JSON.stringify(f === 'index.html' ? '' : f)}: '${crypto.createHash('sha256').update(fs.readFileSync(path.join(site, f))).digest('hex').slice(0, 16)}'`), was = fs.readFileSync(sw, 'utf8'), now = sealed(was, list);
  if (write && now !== was) fs.writeFileSync(sw, now); return { n: files.length, bytes: files.reduce((a, f) => a + fs.statSync(path.join(site, f)).size, 0), same: now === was };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const check = process.argv[2] === 'check', { n, bytes, same } = seal(!check); console.log(n, 'files,', (bytes / 1e6).toFixed(2), 'MB,', same ? 'the list was true' : check ? 'the list is NOT true: node tools/seal.mjs' : 'the list is written anew'); process.exit(check && !same ? 1 : 0); }

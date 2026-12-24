// Has anything been named twice? A field with the name of a method hides it, and of two methods with one name the later replaces the earlier: without a word, until somebody calls it.
// node tools/names.mjs [site path] [?flat]
import { open } from './browser.mjs'; import fs from 'node:fs'; import path from 'node:path'; const [site = '/site/index.html', query = ''] = process.argv.slice(2);
const { p, close, errors } = await open({ url: site + query + '#mixed-6-c0', w: 1100, h: 800, wait: 4500 });
for (const go of [() => sand.engine.climb(), () => sand.enter('cube', '7'), () => sand.enter('maze', '7'), () => sand.enter('chess', '7'), () => { sand.enter('mixed', '6'); }, () => sand.engine.dive('c2')]) { await p.evaluate(go); await p.waitForTimeout(1600); }
const out = await p.evaluate(() => {
  const seen = new Set(), bad = new Set(), q = [sand]; let things = 0;
  for (let i = 0; i < q.length && i < 2e5; i++) { const o = q[i]; let P = Object.getPrototypeOf(o); const own = !P || P === Object.prototype || P === Array.prototype || P === Map.prototype || P === Set.prototype;
    if (!own && !ArrayBuffer.isView(o) && !(o instanceof Node)) { things++; for (; P && P !== Object.prototype; P = Object.getPrototypeOf(P)) for (const k of Object.getOwnPropertyNames(P)) { const d = Object.getOwnPropertyDescriptor(P, k), f = Object.getOwnPropertyDescriptor(o, k); if (k !== 'constructor' && typeof d.value === 'function' && f && typeof f.value !== 'function') bad.add(`${o.constructor.name}.${k}`); } }
    const kids = o instanceof Map ? [...o.values()] : Object.values(Object.getOwnPropertyDescriptors(o)).map(d => d.value); if (ArrayBuffer.isView(o)) continue;
    for (const v of kids) if (v && typeof v === 'object' && !seen.has(v) && !(v instanceof Node) && v !== window) { seen.add(v); q.push(v); } }
  return { things, bad: [...bad] };
});
// in the source: whatever stands at the first step of a class or a list of functions, by its name
const twice = [], root = path.join(import.meta.dirname, '..', path.dirname(site), 'js'); let named = 0;
for (const f of fs.readdirSync(root, { recursive: true }).filter(f => f.endsWith('.js') && !f.startsWith('vendor'))) { let block = null, names; fs.readFileSync(path.join(root, f), 'utf8').split('\n').forEach((l, i) => {
  if (/^\S.*\{\s*$/.test(l)) { block = l; names = new Map(); } else if (/^\}/.test(l)) block = null;
  const m = block && /^(class|export (default )?class|export default \{|(export )?const \w+ = \{|\w+\.\w+ = \{|return \{)/.test(block) && /^  (?:static |async )*(get |set |\*)?([\w$]+)\s*(\(|:|=[^=>])/.exec(l); if (!m || /^(if|for|while|return|const|let)$/.test(m[2])) return; named++;
  const k = (m[1] === 'get ' || m[1] === 'set ' ? m[1] : '') + m[2]; if (names.has(k)) twice.push(`${f}:${i + 1} ${k} (first at ${names.get(k)})`); names.set(k, i + 1); }); }
console.log(`${named} names in the source; ${twice.length ? 'twice: ' + twice.join(', ') : 'none twice'}`);
console.log(`${out.things} things looked at; ${out.bad.length ? 'hidden methods: ' + out.bad.join(', ') : 'no method is hidden'}`, errors[0] || ''); await close(); process.exit(out.bad.length || twice.length || errors.length ? 1 : 0);

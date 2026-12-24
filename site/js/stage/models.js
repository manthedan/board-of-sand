// Every sculpted piece. sculpt(pool) registers them; the boards are cut again when it is done.
import { sculptA } from './models-a.js';
import { sculptB } from './models-b.js';
import { sculptC } from './models-c.js';
export async function sculpt(pool) {
  let bad = null;
  await Promise.all([import('./baked-a.js'), import('./baked-b.js'), import('./baked-c.js')]);      // without these there are boards with no pieces on them: let it fail
  for (const f of [sculptA, sculptB, sculptC]) { try { await f(pool); } catch (e) { bad ??= e; } await new Promise(ok => setTimeout(ok)); }
  if (bad) throw bad;
}

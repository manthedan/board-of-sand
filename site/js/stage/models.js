// Every sculpted piece. sculpt(pool) registers them; the boards are cut again when it is done.
import { sculptA } from './models-a.js';
import { sculptB } from './models-b.js';
import { sculptC } from './models-c.js';
import { sculpt as d } from './models-d.js';
import { sculpt as e } from './models-e.js';
import { sculpt as f } from './models-f.js';
import { sculpt as g } from './models-g.js';
import { sculpt as h } from './models-h.js';
import { sculpt as i } from './models-i.js';
import { sculpt as j } from './models-j.js';
import { sculpt as k } from './models-k.js';
import { sculpt as l } from './models-l.js';
import { sculpt as m } from './models-m.js';
import { sculpt as n } from './models-n.js';
import { sculpt as o } from './models-o.js';
import { sculpt as p } from './models-p.js';
import { sculpt as q } from './models-q.js';
import { sculpt as r } from './models-r.js';
import { sculpt as s } from './models-s.js';
export async function sculpt(pool) {
  let bad = null;
  await Promise.all([import('./baked-a.js'), import('./baked-b.js'), import('./baked-c.js')]);      // without these there are boards with no pieces on them: let it fail
  for (const make of [sculptA, sculptB, sculptC, d, e, f, g, h, i, j, k, l, m, n, o, p, q, r, s]) { try { await make(pool); } catch (e) { bad ??= e; } await new Promise(ok => setTimeout(ok)); }
  if (bad) throw bad;
}

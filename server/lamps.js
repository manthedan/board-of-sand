// The lamps of strangers: a small server for a labyrinth that everybody shares. NOT IN USE: nothing here is deployed, and the page does not ask for it until index.html says where it is (<meta name="lamps">).
// It is written for Cloudflare Pages (a Function beside the page, with a D1 database called LAMPS) and is tried out with tools/lamps.mjs, which gives it a database in memory. To put it into service: see SPEC.md.
//
//   GET  /lamps?at=6,6-c1,…    how many lamps burn on these boards: {"6-c1":3}. Boards without one are left out
//   GET  /lamps?day=d261224    how the others fared: {"home":12,"1":4,"3":9}, the numbers being the floors where the dark came
//   POST /lamps {"at":["6-c1"]}  one lamp more on each    POST /lamps {"day":"d261224","end":"home" or a floor}
//
// It keeps two tables of numbers. No name, no address, no cookie, no time: there is nothing in it that says who somebody was, so there is also nothing that stops anybody from lighting two lamps.
const FEW = 12, ADDR = /^\d{1,6}(-[a-z][a-z0-9]{0,5}){0,60}$/, DAY = /^d\d{6}$/, MANY = 80, LONG = 160, OFTEN = 40;
const json = (o, status = 200, keep = 'no-store') => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': keep, 'x-content-type-options': 'nosniff' } });
const good = a => typeof a === 'string' && a.length <= LONG && ADDR.test(a);
/** How often somebody has written in this minute, as far as this one machine knows. Kept in memory only, and forgotten with the minute. */
const lately = new Map(); let minute = 0;
function tooOften(who, now = Date.now()) { const m = now / 60000 | 0; if (m !== minute) { minute = m; lately.clear(); } const n = (lately.get(who) || 0) + 1; if (lately.size < 5000) lately.set(who, n); return n > OFTEN; }
/** Has this day begun anywhere on earth, and is it not long over? */
const near = (day, now = Date.now()) => { const t = Date.UTC(2000 + +day.slice(1, 3), +day.slice(3, 5) - 1, +day.slice(5, 7)); return t <= now + 14 * 36e5 && t > now - 400 * 864e5; };

export async function onRequestGet({ request, env }) {
  if (!env.LAMPS) return json({ error: 'no lamps here' }, 503); const q = new URL(request.url).searchParams, day = q.get('day');
  if (day !== null) { if (!DAY.test(day)) return json({ error: 'no such day' }, 400); const { results } = await env.LAMPS.prepare('SELECT floor, n FROM days WHERE day = ?').bind(day).all(); return json(Object.fromEntries(results.map(r => [r.floor ? r.floor : 'home', r.n])), 200, 'public, max-age=30'); }
  const at = [...new Set((q.get('at') || '').split(','))].filter(good).slice(0, MANY); if (!at.length) return json({ error: 'no such board' }, 400);
  const { results } = await env.LAMPS.prepare(`SELECT at, n FROM lamps WHERE at IN (${at.map(() => '?').join(',')})`).bind(...at).all(); return json(Object.fromEntries(results.map(r => [r.at, r.n])), 200, 'public, max-age=30');
}
export async function onRequestPost({ request, env }) {
  if (!env.LAMPS) return json({ error: 'no lamps here' }, 503);
  if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: 'not from here' }, 403);      // only the page itself lights lamps
  if (tooOften(request.headers.get('cf-connecting-ip') || '')) return json({ error: 'slowly' }, 429);
  let b; try { const t = await request.text(); if (t.length > 1400) throw 0; b = JSON.parse(t); } catch { return json({ error: 'what?' }, 400); }
  if (Array.isArray(b?.at) && b.at.length && b.at.length <= FEW && b.at.every(good)) { const add = env.LAMPS.prepare('INSERT INTO lamps (at, n) VALUES (?, 1) ON CONFLICT (at) DO UPDATE SET n = n + 1'); await env.LAMPS.batch([...new Set(b.at)].map(a => add.bind(a))); return json({}); }
  const floor = b?.end === 'home' ? 0 : b?.end; if (typeof b?.day === 'string' && DAY.test(b.day) && near(b.day) && Number.isInteger(floor) && floor >= 0 && floor <= 9) { await env.LAMPS.prepare('INSERT INTO days (day, floor, n) VALUES (?, ?, 1) ON CONFLICT (day, floor) DO UPDATE SET n = n + 1').bind(b.day, floor).run(); return json({}); }
  return json({ error: 'what?' }, 400);
}

// Opens the labyrinth without a network. The list below is written by tools/seal.mjs: every file of the site with the first letters of its SHA-256, and a seal over the whole of it.
// A new list is a new worker. It fetches what has changed while the old one goes on serving the old files, and it takes over when the page is next opened: never half of one and half of the other.
const FILES = {
  "board-of-sand.webmanifest": 'cd0c42bef909255a',
  "css/style.css": '56b98416fd51f68a',
  "fonts/piazzolla-italic.woff2": 'a649826fa43a25cf',
  "fonts/piazzolla.woff2": '68a923967d95c2be',
  "": 'b2425f05bc4e4581',
  "js/audio.js": '98cbab715e027e79',
  "js/day.js": 'f51404061d1ba142',
  "js/descent.js": '52f3d3edb260b656',
  "js/engine.js": '06aca17939bbb8b0',
  "js/games/2048.js": '77149ed0d0079507',
  "js/games/babel.js": '6ba7f0ac594ece7c',
  "js/games/backgammon.js": '6ba7f0ac594ece7c',
  "js/games/beams.js": '6ba7f0ac594ece7c',
  "js/games/billiards.js": '6ba7f0ac594ece7c',
  "js/games/boxes.js": '6ba7f0ac594ece7c',
  "js/games/bricks.js": 'f2ae04440952a30d',
  "js/games/bridges.js": '1d82a567aba846ac',
  "js/games/canals.js": 'c924dd81e392b640',
  "js/games/caravan.js": '6ba7f0ac594ece7c',
  "js/games/chess.js": 'a23ff87af0d6a693',
  "js/games/crossing.js": '6ba7f0ac594ece7c',
  "js/games/cube.js": '9ee9624461743dbc',
  "js/games/draughts.js": '6ba7f0ac594ece7c',
  "js/games/fifteen.js": '709cfffbce66b168',
  "js/games/fleet.js": '6ba7f0ac594ece7c',
  "js/games/four.js": 'bcec6be107b83cda',
  "js/games/gems.js": 'b215b3a8c445ded4',
  "js/games/go.js": '6ba7f0ac594ece7c',
  "js/games/hanoi.js": '774aaedb1331496d',
  "js/games/hex.js": 'ace1256036e8b40e',
  "js/games/index.js": 'bdf360c6766f1e07',
  "js/games/kin.js": 'dd0d4775baa44369',
  "js/games/lights.js": '1374d803689ae354',
  "js/games/locusts.js": '6ba7f0ac594ece7c',
  "js/games/lyre.js": '6ba7f0ac594ece7c',
  "js/games/mahjong.js": 'fa057a89e61a6080',
  "js/games/mancala.js": '6f8c557015b51b99',
  "js/games/maze.js": '01b8eb40e4975fb8',
  "js/games/mines.js": '532e670a89ff3530',
  "js/games/month.js": 'ad636bf2be4dc991',
  "js/games/morris.js": '0fc84769b1e84e34',
  "js/games/nonogram.js": 'ca044f8054226228',
  "js/games/palace.js": '6ba7f0ac594ece7c',
  "js/games/patience.js": '195e7373f7b9ab4c',
  "js/games/pegs.js": 'c7765f6c671d5ba5',
  "js/games/pinball.js": '6ba7f0ac594ece7c',
  "js/games/rally.js": '6ba7f0ac594ece7c',
  "js/games/reversi.js": '1f3491007bf3aaf3',
  "js/games/siege.js": '6ba7f0ac594ece7c',
  "js/games/snake.js": '98f54b071aaa9653',
  "js/games/sokoban.js": '4c29713fd929a5d6',
  "js/games/stars.js": '6ba7f0ac594ece7c',
  "js/games/sudoku.js": '3df0aa97f28f77d3',
  "js/games/tafl.js": '6ba7f0ac594ece7c',
  "js/games/tetris.js": '863e27f3824bf174',
  "js/games/tictactoe.js": 'f37784ab34141296',
  "js/games/towers.js": 'ef717664e97ab5a7',
  "js/games/ur.js": '376d9d1e82a55051',
  "js/games/vessels.js": '6ba7f0ac594ece7c',
  "js/games/well.js": 'cdfc0e933ce36d58',
  "js/games/word.js": '4c877ea344d9b2ae',
  "js/games/words.js": '797c0e2c440b2fc5',
  "js/games/ziggurat.js": '6ba7f0ac594ece7c',
  "js/lamps.js": 'ffef8e724e06e4f5',
  "js/lib.js": '3f7daff9efcddf94',
  "js/main.js": '9918155fb33ebb30',
  "js/map.js": '00462c19775386f3',
  "js/mirror.js": '0bdf399ddbc0c647',
  "js/omens.js": 'd1512e2730b6c1ba',
  "js/signs.js": 'fc3f323586ab183b',
  "js/stage/aleph-boards.js": '0d149a6b8c0c01ce',
  "js/stage/aleph-hand.js": '286416c235b6e0cc',
  "js/stage/aleph-light.js": '3e018a3b92b594d2',
  "js/stage/aleph-words.js": 'cefb6fafb85055e0',
  "js/stage/aleph.js": '90eaf6afe74dfa5c',
  "js/stage/baked-a.js": '08f695db348e37ce',
  "js/stage/baked-b.js": 'e68432fc07994581',
  "js/stage/baked-c.js": '2aa98ed76c0a83cc',
  "js/stage/burden.js": '0755dbe1385c8774',
  "js/stage/carve.js": 'c755cd26456ee0d9',
  "js/stage/cube3.js": 'd94015cc83d7a892',
  "js/stage/dust.js": '6f9fe9123cfd552a',
  "js/stage/glyphs.js": '6e29c09c073dbe0f',
  "js/stage/light.js": 'd271e58e315aa07f',
  "js/stage/maze3.js": 'ab9b8703330c7deb',
  "js/stage/models-a.js": 'bb14c8eeac4cd567',
  "js/stage/models-b.js": '1d61a4ee4fb5564d',
  "js/stage/models-c.js": '99fbbc8a1defa585',
  "js/stage/models-d.js": '4e14d59e996bb0b1',
  "js/stage/models-e.js": '04bb357855e9ab1b',
  "js/stage/models-f.js": 'f77cfdbb99ae9baf',
  "js/stage/models-g.js": '97cf3939f7df6a50',
  "js/stage/models-h.js": '414578ce86fa7fdf',
  "js/stage/models-i.js": 'c61f16be7e26b898',
  "js/stage/models-j.js": 'bf764d48fc762ac7',
  "js/stage/models-k.js": 'd9095c6bab8623ed',
  "js/stage/models-l.js": 'a78dcd74dc27daa8',
  "js/stage/models-m.js": '595e20722e18a790',
  "js/stage/models-n.js": 'dee36fe85110c545',
  "js/stage/models-o.js": 'eaadae4e5c3944ec',
  "js/stage/models-p.js": '178f820df7f53adb',
  "js/stage/models-q.js": '48b0cd57abfec6b8',
  "js/stage/models-r.js": '626d5fca3b4afeb0',
  "js/stage/models-s.js": '7b4e1966b0e901be',
  "js/stage/models.js": '56d583b28b803722',
  "js/stage/painter.js": '56656a66dbfbab46',
  "js/stage/place.js": 'cfaaad461613aea7',
  "js/stage/pool.js": 'bfde9f2ed1eda0b6',
  "js/stage/post.js": 'cdfec3b299e69ff6',
  "js/stage/sand-grains.js": '0bf6ac25245d96f8',
  "js/stage/sand-motes.js": 'f4cce3f5ae31a26e',
  "js/stage/sand-shade.js": '70376f0f2751ff9c',
  "js/stage/sand-title.js": 'fd25fe2cf7ab52de',
  "js/stage/sand.js": '923a7c9b6de3e28b',
  "js/stage/stage.js": '4fb24011f0805897',
  "js/stage/stone.js": 'a487fc2150826a55',
  "js/stage/window.js": '5afad09926507923',
  "js/vendor/three.core.min.js": '61ba0df005b05991',
  "js/vendor/three.module.min.js": 'e2b5ee6bccd38fd6',
  "js/world.js": '831e2a36124a03c5',
  "share/icon-48.png": 'cea2ae2408af39fd'
};
const SEAL = 'ae8c33e4b6';
const CACHE = 'board-of-sand', at = f => new URL(f, registration.scope).href, key = f => at(f) + '?' + FILES[f];
const digest = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
/** A page that comes from here asks for its files under the name of its version, ~seal/js/main.js. Safari keeps the scripts it has seen in this window, whatever it is told, and under one name for two versions it would go on with the old ones among the new. */
const named = html => html.replace(/((?:href|src)=")((?:js|css|fonts)\/)/g, `$1~${SEAL}/$2`).replace(/"\.\/js\//g, `"./~${SEAL}/js/`);
const AGAIN = '<!DOCTYPE html><style>html { background: #17120f }</style><script>setTimeout(() => location.reload(), 30)</script>';      // a Refresh header would do nothing here: at an address with a # in it, coming again to the same one is staying where you are

oninstall = e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE), todo = []; for (const f in FILES) if (!await cache.match(key(f))) todo.push(f);
  const take = async () => {
    for (let f; (f = todo.shift()) !== undefined;) {
      const r = await fetch(at(f), { cache: 'no-cache' }), b = await r.arrayBuffer(); if (!r.ok || r.redirected || await digest(b) !== FILES[f]) throw new Error('not what was sealed: ' + f);      // the site is changing just now: another time
      await cache.put(key(f), new Response(b, { headers: { 'content-type': r.headers.get('content-type') || '' } }));
    }
  };
  await Promise.all([take(), take(), take(), take()]);
})());
onactivate = e => e.waitUntil((async () => { const cache = await caches.open(CACHE), mine = new Set(Object.keys(FILES).map(key)); for (const r of await cache.keys()) if (!mine.has(r.url)) await cache.delete(r); })());
onmessage = e => { if (e.data === 'now') skipWaiting(); };

onfetch = e => {
  const { request: q } = e, u = new URL(q.url), scope = registration.scope; if (q.method !== 'GET' || !u.href.startsWith(scope)) return;
  const f = (u.origin + u.pathname).slice(scope.length).replace(/^~\w+\//, '').replace(/^index\.html$/, ''); if (!Object.hasOwn(FILES, f)) return;
  e.respondWith((async () => {
    // the page is being opened, a newer worker is ready, and no more than one window of ours is open: let it take over, and come again
    if (q.mode === 'navigate' && registration.waiting && (await clients.matchAll({ type: 'window' })).length < 2) { registration.waiting.postMessage('now'); return new Response(AGAIN, { headers: { 'content-type': 'text/html' } }); }
    const r = await (await caches.open(CACHE)).match(key(f)); if (!r) return f ? fetch(at(f)) : fetch(q);      // the device has cleared it away
    return f ? r : new Response(named(await r.text()), { headers: { 'content-type': 'text/html; charset=utf-8' } });
  })());
};

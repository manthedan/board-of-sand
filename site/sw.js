// Opens the labyrinth without a network. The list below is written by tools/seal.mjs: every file of the site with the first letters of its SHA-256, and a seal over the whole of it.
// A new list is a new worker. It fetches what has changed while the old one goes on serving the old files, and it takes over when the page is next opened: never half of one and half of the other.
const FILES = {
  "board-of-sand.webmanifest": 'cd0c42bef909255a',
  "css/style.css": '1e2bba3abda9bda1',
  "fonts/piazzolla-italic.woff2": 'a649826fa43a25cf',
  "fonts/piazzolla.woff2": '68a923967d95c2be',
  "": '767d50931a426e48',
  "js/audio.js": '98cbab715e027e79',
  "js/day.js": 'f51404061d1ba142',
  "js/descent.js": 'b5000552445c31de',
  "js/engine.js": '5ee512c39f7c6495',
  "js/games/2048.js": '77149ed0d0079507',
  "js/games/babel.js": 'd6a981c8443e24cb',
  "js/games/backgammon.js": '42fd48889dc47880',
  "js/games/beams.js": '5cc102e890c11118',
  "js/games/billiards.js": 'f50e5d6f147f5a47',
  "js/games/boxes.js": '8d4dbcab59401e08',
  "js/games/bricks.js": 'b9db03360f4f289c',
  "js/games/bridges.js": '1d82a567aba846ac',
  "js/games/canals.js": 'c924dd81e392b640',
  "js/games/caravan.js": '07fa794e48464a6b',
  "js/games/chess.js": 'a23ff87af0d6a693',
  "js/games/crossing.js": '7a7f86fbf6b700b3',
  "js/games/cube.js": '9ee9624461743dbc',
  "js/games/draughts.js": '262740b192eb9bdc',
  "js/games/fifteen.js": '768dc57948fa5214',
  "js/games/fleet.js": '4552b42545c5eaa1',
  "js/games/four.js": 'bcec6be107b83cda',
  "js/games/gems.js": '2704fffa12d0dd65',
  "js/games/go.js": 'f4e7965116de8b4b',
  "js/games/hanoi.js": '774aaedb1331496d',
  "js/games/hex.js": '78564dd8084b5e32',
  "js/games/index.js": 'bdf360c6766f1e07',
  "js/games/kin.js": '53a26529f862b052',
  "js/games/lights.js": 'f74a83bb4f2d3081',
  "js/games/locusts.js": '391f9ad92a01894e',
  "js/games/lyre.js": '228c22c5681f7b67',
  "js/games/mahjong.js": 'fa057a89e61a6080',
  "js/games/mancala.js": '6f8c557015b51b99',
  "js/games/maze.js": '01b8eb40e4975fb8',
  "js/games/mines.js": '532e670a89ff3530',
  "js/games/month.js": '7aa161343eb78ed1',
  "js/games/morris.js": 'a64cb8f0365289d8',
  "js/games/nonogram.js": 'ca044f8054226228',
  "js/games/palace.js": '5f405aec0f0de8ba',
  "js/games/patience.js": 'effca95aed078db1',
  "js/games/pegs.js": 'c7765f6c671d5ba5',
  "js/games/pinball.js": 'c160299c7469b5af',
  "js/games/rally.js": 'a38eca5f602d0d11',
  "js/games/reversi.js": '849ad2a71a6eb287',
  "js/games/siege.js": 'fafbeeed1b342761',
  "js/games/snake.js": '6090f9c9ae3b4062',
  "js/games/sokoban.js": '4c29713fd929a5d6',
  "js/games/stars.js": 'fa5ca098c8e8200f',
  "js/games/sudoku.js": '093f9eabb72eb5c4',
  "js/games/tafl.js": 'f0556b56cf2fd419',
  "js/games/tetris.js": '66bade39eb1da4a8',
  "js/games/tictactoe.js": 'f37784ab34141296',
  "js/games/towers.js": 'c4226e21d9b9567d',
  "js/games/ur.js": 'dce27f61e498f64e',
  "js/games/vessels.js": 'f1773fd6df162053',
  "js/games/well.js": 'cdfc0e933ce36d58',
  "js/games/word.js": '10ac05cd88e6474f',
  "js/games/words.js": '797c0e2c440b2fc5',
  "js/games/ziggurat.js": 'f673b80845d146fb',
  "js/lamps.js": 'ffef8e724e06e4f5',
  "js/lib.js": '3f7daff9efcddf94',
  "js/main.js": '782b99e96be395e9',
  "js/map.js": '00462c19775386f3',
  "js/mirror.js": '0bdf399ddbc0c647',
  "js/omens.js": 'd1512e2730b6c1ba',
  "js/pace.js": '66a9994a124b94ef',
  "js/signs.js": 'fc3f323586ab183b',
  "js/stage/aleph-boards.js": '64c36e888efd09d6',
  "js/stage/aleph-hand.js": '286416c235b6e0cc',
  "js/stage/aleph-light.js": '3e018a3b92b594d2',
  "js/stage/aleph-words.js": '2904331eab37e4ad',
  "js/stage/aleph.js": '3febfb751cf918d7',
  "js/stage/baked-a.js": '08f695db348e37ce',
  "js/stage/baked-b.js": 'e68432fc07994581',
  "js/stage/baked-c.js": '2aa98ed76c0a83cc',
  "js/stage/burden.js": '0755dbe1385c8774',
  "js/stage/carve.js": 'c755cd26456ee0d9',
  "js/stage/cube3.js": '0d10e77ba2c94bfc',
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
  "js/stage/models-j.js": 'a695eca035ab138d',
  "js/stage/models-k.js": 'bab9290d72ce778c',
  "js/stage/models-l.js": 'fa6694acd1cd25bc',
  "js/stage/models-m.js": '7596649a9ca6b4bf',
  "js/stage/models-n.js": '5a1f5e25256ccd37',
  "js/stage/models-o.js": '0239930bbacd27fe',
  "js/stage/models-p.js": 'afe057ce06260c99',
  "js/stage/models-q.js": '6209d3cc38ad9e0f',
  "js/stage/models-r.js": 'aace85b66eac50ec',
  "js/stage/models-s.js": '3fecabb6220a4ece',
  "js/stage/models.js": '56d583b28b803722',
  "js/stage/painter.js": '56656a66dbfbab46',
  "js/stage/place.js": 'cfaaad461613aea7',
  "js/stage/pool.js": '3d9cf0630325bdf0',
  "js/stage/post.js": 'cdfec3b299e69ff6',
  "js/stage/sand-grains.js": '0bf6ac25245d96f8',
  "js/stage/sand-motes.js": 'f4cce3f5ae31a26e',
  "js/stage/sand-shade.js": '70376f0f2751ff9c',
  "js/stage/sand-title.js": 'fd25fe2cf7ab52de',
  "js/stage/sand.js": '923a7c9b6de3e28b',
  "js/stage/stage.js": 'b3cc2d70a5e9767c',
  "js/stage/stone.js": 'f8d98c35d19469f0',
  "js/stage/window.js": '5afad09926507923',
  "js/vendor/three.core.min.js": '61ba0df005b05991',
  "js/vendor/three.module.min.js": 'e2b5ee6bccd38fd6',
  "js/world.js": 'd1095160f4565627',
  "share/icon-48.png": 'cea2ae2408af39fd'
};
const SEAL = '4f61b48453';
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

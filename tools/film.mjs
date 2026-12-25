// A film of the game, made by the game: every frame is drawn on a held clock, however long it takes, and the sounds it asked for are rendered afterwards to the same clock.
// node tools/film.mjs [fall] [out=shots/film/fall.mp4] [w=1920] [h=1080] [fps=60] [dpr=2] [from=0] [to=99] [keep]      a quick look: w=960 h=540 dpr=1 fps=6; keep leaves one picture a second beside it
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync, spawn } from 'node:child_process'; import { open } from './browser.mjs'; import { BARE } from './promo.mjs';
const args = process.argv.slice(2), o = Object.fromEntries(args.filter(a => a.includes('=')).map(a => a.split('='))), which = args.find(a => !a.includes('=') && a !== 'keep') || 'fall', num = (k, d) => (o[k] === undefined ? d : +o[k]);
const W = num('w', 1920), H = num('h', 1080), FPS = num('fps', 60), DPR = num('dpr', 2), out = o.out || `shots/film/${which}.mp4`, dir = `shots/film/${which}-${W}x${H}`, tall = H > W;

/** What happens, and when (seconds). play: the board makes a move of its own. fall: to a board, in so many seconds, all the way at one pace. dive: through the glass bead, into the Aleph. */
const FILMS = {
  fall: { from: '15', warm: ['15', '14', '13', '12', '11', '10', '9', '8', '7', '6'], secs: 33.4, cues: [[.25, 'play'], [.95, 'play'], [1.55, 'fall', '6', 13], [15.0, 'dive'], [27.9, 'title']],
    words: [[2.6, 6.2, 'Every cell of every board<br>is another board.'], [8.6, 12.6, 'Win one, and it becomes a move<br>on the board around it.'], [29.6, 99, 'board-of-sand.pages.dev', 'end']] },
};
const F = FILMS[which], CSS = `${BARE.replace(', #title', '')} #title { background: none !important; } #title > :not(h2) { display: none !important; }
  #title:not([hidden]) { display: flex !important; flex-direction: column; align-items: center; justify-content: ${tall ? 'flex-start' : 'center'}; padding: ${tall ? '24vh 0 0' : '0 0 8vh'} !important; text-align: center; } #title h2 { font-size: ${tall ? '19vw' : '11.5vw'}; }
  #film p { position: fixed; left: 0; right: 0; top: ${tall ? 74 : 76}vh; text-align: center; font: 650 ${tall ? '6vw' : '3.4vw'}/1.16 var(--face); letter-spacing: -.008em; color: #fff4de; text-shadow: 0 0 .08em rgb(10 6 4 / .9), 0 .02em .35em rgb(10 6 4 / .95), 0 0 .9em rgb(10 6 4 / .9), 0 0 1.8em rgb(10 6 4 / .8); z-index: 6; opacity: 0; } #film p.end { top: ${tall ? 56 : 75}vh; font-size: ${tall ? '5vw' : '2.4vw'}; color: #f3c56b; }`;
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const { p, errors, close } = await open({ url: '/site/index.html#mixed-' + F.from, w: W, h: H, dpr: DPR, wait: 2500 }); await p.addStyleTag({ content: CSS });
await p.evaluate(async ({ F, tall }) => {
  const e = sand.engine, { Sound } = await import('/site/js/audio.js'), beat = ms => new Promise(ok => setTimeout(ok, ms)); window.asked = []; window.T = -1;
  for (const m of ['play', 'travel', 'moving']) Sound.prototype[m] = function (...a) { if (T >= 0) asked.push([T, m, ...a]); };
  const box = document.createElement('div'); box.id = 'film'; box.append(...F.words.map(([, , t, c]) => { const x = document.createElement('p'); x.innerHTML = t; if (c) x.className = c; return x; })); document.body.append(box);
  const frame = () => { const d = e.dpr, s = Math.min(innerHeight * .93, innerWidth * (tall ? 1.02 : .9)); e.frame = { cx: innerWidth / 2 * d, cy: innerHeight * (tall ? .47 : .5) * d, size: s * d }; }; frame(); addEventListener('resize', frame);
  // every board on the way has been seen once, and the portraits inside the glass are painted, before the clock starts
  for (const a of F.warm) { e.goTo(a); e.touch(1500); await beat(1300); } for (let i = 0; i < 160 && !(e.aleph.boards.ready > 18 && !e.aleph.boards.job && !e.aleph.boards.next()); i++) { e.touch(300); await beat(250); }
  e.goTo(F.from); e.touch(2000); await beat(2500); e.hint = null; e.hover = e.cursor = null; sand.mem.begun = true;
  // the game smears a fall over 1/42 s, for the hand; a film camera at 60 pictures a second is open for about half of each
  const L = e.lens, smear = L.flight; L.flight = st => { const v = st.vel; st.vel = v * .45; const r = smear.call(L, st); st.vel = v; return r && Math.min(1, Math.abs(v)); };
  e.real = e.step; window.hold = e.now; window.zero = null; e.step = () => {}; const D = { play: () => { const c = e.cam.place.core, a = c.game.auto(c.s, e.ctx(c, true).rng); if (a) e.play(a); }, dive: () => { const c = e.cam.place.core; e.dive([...e.layout(c, c.v.tint).keys()].find(i => sand.world.loopAt(c, i))); },
    // at one pace from board to board, with a slow start and a soft landing
    fall: (to, secs) => { e.travel(to); const f = e.flight; f.dur = secs * 1000; const a = .16, b = .13, v = 1 / (1 - a / 2 - b / 2); f.ease = x => (x < a ? v * x * x / (2 * a) : x > 1 - b ? 1 - v * (1 - x) ** 2 / (2 * b) : v * (x - a / 2)); asked.push([T, 'travel', 1, secs * 1000, f.L]); }, title: () => { document.body.classList.add('opening'); const t = document.getElementById('title'); t.hidden = false; t.classList.toggle('sand', !!e.sand?.write?.(t.querySelector('h2'), () => t.classList.remove('sand'))); } };
  const cues = F.cues.map(c => [...c]), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  window.to = t => { // seconds
    zero ??= hold; const end = zero + t * 1000; do { hold = Math.min(end, hold + 1000 / 60); T = (hold - zero) / 1000; while (cues.length && cues[0][0] <= T) { const [, k, ...a] = cues.shift(); D[k](...a); } e.dirty = true; e.touch(100); e.real(hold); } while (hold < end - .01);
    F.words.forEach(([a, b], i) => { box.children[i].style.opacity = ss(a, a + .7, t) * (1 - ss(b - .7, b, t)); }); const l = e.cam; return `${l.place.core.addr} ${l.place.core.type} ${l.slot || ''} ${l.t.toFixed(2)}`;
  };
}, { F, tall });
const N = Math.round(Math.min(F.secs, num('to', 99)) * FPS), first = Math.round(num('from', 0) * FPS), t0 = Date.now(), silent = `${dir}/silent.mkv`, shot = i => `${dir}/${(i / FPS).toFixed(2)}.jpg`;
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', `scale=${W}:${H}:flags=lanczos:in_range=full:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '8', silent], { stdio: ['pipe', 'inherit', 'inherit'] }), wrote = new Promise(ok => ff.on('close', ok));
for (let i = 0; i < N; i++) {
  const at = await p.evaluate(t => to(t), i / FPS); if (i < first) continue; const jpg = await p.screenshot({ type: 'jpeg', quality: 95, animations: 'allow' }); if (!ff.stdin.write(jpg)) await new Promise(ok => ff.stdin.once('drain', ok));
  if (i % FPS === 0) { fs.writeFileSync(shot(i), jpg); console.log((i / FPS).toFixed(1), 's', at, Math.round((Date.now() - t0) / 1000), 's of work'); }
}
ff.stdin.end(); await wrote;
const asked = (await p.evaluate(() => window.asked)).filter(a => a[0] < N / FPS); fs.writeFileSync(`${dir}/sound.json`, JSON.stringify(asked)); console.log([...new Set(errors)].slice(0, 5).join('\n') || 'no errors', asked.length, 'sounds asked for'); await close();

/* ---------- the sound, to the same clock ---------- */
const SR = 48000, secs = N / FPS + .5; { const { p, close } = await open({ url: '/site/js/lib.js' });
  const b64 = await p.evaluate(async ({ asked, secs, SR }) => {
    const { Sound } = await import('/site/js/audio.js'), c = new OfflineAudioContext(2, secs * SR, SR), s = new Sound(c), at = new Map(); for (const [t, m, ...a] of asked) { const q = Math.max(1, Math.round(t * SR / 128)) * 128 / SR; at.has(q) ? at.get(q).push([m, a]) : at.set(q, [[m, a]]); }
    for (const [t, l] of at) c.suspend(t).then(() => { for (const [m, a] of l) try { s[m](...a); } catch (e) { console.error(m + e); } c.resume(); }); const b = await c.startRendering(), x = new Float32Array(b.length * 2); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) x[i * 2 + k] = d[i]; }
    const url = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(new Blob([x.buffer])); }); return url.slice(url.indexOf(',') + 1);
  }, { asked, secs, SR }); fs.writeFileSync(`${dir}/sound.f32`, Buffer.from(b64, 'base64')); await close(); }
fs.mkdirSync(path.dirname(out), { recursive: true }); const len = N / FPS - first / FPS;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', silent, '-ss', String(first / FPS), '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', `${dir}/sound.f32`, '-vf', `fade=t=in:st=0:d=0.5,fade=t=out:st=${Math.max(0, len - .7).toFixed(2)}:d=0.7`, '-af', `loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:d=0.3,afade=t=out:st=${Math.max(0, len - 1.2).toFixed(2)}:d=1.2`,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', String(num('crf', 18)), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', len.toFixed(3), '-movflags', '+faststart', out], { stdio: 'inherit' });
console.log(out, (fs.statSync(out).size / 1e6).toFixed(1), 'MB'); if (!args.includes('keep')) fs.rmSync(dir, { recursive: true, force: true });

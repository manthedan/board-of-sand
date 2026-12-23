// The page as an artifact's viewer frames it: sandboxed, with a strict content policy. node tools/frame.mjs [opaque]
import { open } from './browser.mjs'; const opaque = process.argv[2] === 'opaque';
const { p, errors, close, base } = await open({ url: '/tools/dev.html', wait: 100 }); errors.length = 0;
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline' " + base + " blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com " + base + "; font-src https://fonts.gstatic.com data:; img-src 'self' data: blob:; media-src data: blob:; connect-src 'self' " + base;
await p.route('**/site/**', async r => { const a = await r.fetch(); await r.fulfill({ response: a, headers: { ...a.headers(), 'content-security-policy': CSP, 'access-control-allow-origin': '*' } }); });
await p.route('**/wrap', r => r.fulfill({ contentType: 'text/html', body: `<!DOCTYPE html><style>*{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style><iframe sandbox="allow-scripts${opaque ? '' : ' allow-same-origin'}" src="/site/index.html"></iframe>` }));
await p.goto(base + '/wrap'); await p.waitForTimeout(6000); await p.mouse.click(1010, 500); await p.screenshot({ path: 'shots/frame0.png' });
await p.waitForTimeout(3000); await p.screenshot({ path: `shots/frame${opaque ? 2 : 1}.png` }); const f = p.frames()[1];
console.log(opaque ? 'opaque' : 'same origin', await f.evaluate(() => ({ dark: document.body.className, tick: window.sand?.engine.tick, models: window.sand?.engine.pool.models.size, at: window.sand?.engine.cam.place.core.type }))); console.log([...new Set(errors)].join('\n') || 'no errors'); await close();

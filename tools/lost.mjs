// Take the graphics card away and give it back.
import { open } from './browser.mjs'; const { p, errors, close } = await open({ url: '/site/index.html#mixed-6', wait: 4500 });
await p.evaluate(async () => { const x = window.__x = sand.engine.r3.getContext().getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise(r => setTimeout(r, 1500)); }); await p.screenshot({ path: 'shots/lost0.png' });
await p.evaluate(async () => { __x.restoreContext(); await new Promise(r => setTimeout(r, 4000)); }).catch(e => console.log('reloaded?', String(e).slice(0, 80))); await p.waitForTimeout(5000); await p.screenshot({ path: 'shots/lost1.png' });
console.log([...new Set(errors)].slice(0, 8).join('\n').slice(0, 2500) || 'no errors'); await close();

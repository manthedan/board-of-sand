// open({url, w, h, dpr, touch, init, cpu, stranger, by}): a page on the real GPU (or cpu:true for the light headless shell). At the address of a board it opens as for somebody who has played before; stranger:true is somebody with a link from a friend. by: 'firefox' or 'webkit', or BY=webkit in the environment
import { chromium, firefox, webkit } from 'playwright-core'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { serve } from './serve.mjs';
const base = path.join(os.homedir(), '.cache/ms-playwright'), dir = k => path.join(base, fs.readdirSync(base).find(d => d.startsWith(k)));
/** The engines of the other browsers: Firefox, and WebKit, which is what every browser on an iPhone runs on. They draw on the processor here, so they are slow, and say nothing of speed. Firefox has 3D only with a screen: xvfb-run -a node ...
 *  To install one without throwing out the browsers of other projects: PLAYWRIGHT_SKIP_BROWSER_GC=1 tools/node_modules/.bin/playwright-core install webkit */
export const launch = by => (process.env.PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS = '1', by === 'firefox' ? firefox.launch({ headless: !process.env.DISPLAY, firefoxUserPrefs: { 'webgl.force-enabled': true } }) : webkit.launch());
export async function open({ url = '/site/', w = 1440, h = 900, dpr = 1, touch = false, init, cpu = false, wait = 700, stranger = false, by = process.env.BY || 'chromium', also } = {}) {
  const s = await serve(0, also), port = s.address().port;
  const b = by !== 'chromium' ? await launch(by) : await chromium.launch(cpu ? { executablePath: dir('chromium_headless_shell') + '/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox'] }
    : { executablePath: dir('chromium-') + '/chrome-linux64/chrome', headless: false, args: ['--headless=new', '--no-sandbox', '--ignore-gpu-blocklist', '--enable-gpu', '--use-gl=angle', '--use-angle=gl-egl'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, ...(by === 'firefox' ? {} : { isMobile: touch }) });
  const p = await c.newPage(); const errors = [];
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/preloaded using link preload/.test(m.text())) errors.push(m.text().slice(0, 1500)); }); p.on('pageerror', e => errors.push(String(e.stack || e)));
  if (init) await p.addInitScript(init); if (!stranger) await p.addInitScript(() => { try { if (location.hash && !localStorage.getItem('board-of-sand-1')) localStorage.setItem('board-of-sand-1', '{"begun":true}'); } catch {} });
  await p.goto(`http://127.0.0.1:${port}${url}`); await p.waitForTimeout(wait);
  return { p, errors, base: `http://127.0.0.1:${port}`, close: async () => { await b.close(); s.close(); } };
}

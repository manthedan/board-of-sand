// open({url, w, h, dpr, touch, init, cpu}): a page on the real GPU (or cpu:true for the light headless shell)
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { serve } from './serve.mjs';
const base = path.join(os.homedir(), '.cache/ms-playwright'), dir = k => path.join(base, fs.readdirSync(base).find(d => d.startsWith(k)));
export async function open({ url = '/site/', w = 1440, h = 900, dpr = 1, touch = false, init, cpu = false, wait = 700 } = {}) {
  const s = await serve(0), port = s.address().port;
  const b = await chromium.launch(cpu ? { executablePath: dir('chromium_headless_shell') + '/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox'] }
    : { executablePath: dir('chromium-') + '/chrome-linux64/chrome', headless: false, args: ['--headless=new', '--no-sandbox', '--ignore-gpu-blocklist', '--enable-gpu', '--use-gl=angle', '--use-angle=gl-egl'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch });
  const p = await c.newPage(); const errors = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 1500)); }); p.on('pageerror', e => errors.push(String(e.stack || e)));
  if (init) await p.addInitScript(init);
  await p.goto(`http://127.0.0.1:${port}${url}`); await p.waitForTimeout(wait);
  return { p, errors, base: `http://127.0.0.1:${port}`, close: async () => { await b.close(); s.close(); } };
}

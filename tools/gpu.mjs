import { chromium } from 'playwright-core'; import os from 'node:os'; import fs from 'node:fs';
const A = os.homedir() + '/.agent-browser/browsers/chrome-148.0.7778.97/chrome', P = os.homedir() + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
for (const exe of [A, P]) for (const args of [['--ozone-platform=headless', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--enable-unsafe-swiftshader'], ['--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan'], ['--use-gl=angle', '--use-angle=gl-egl']]) {
  if (!fs.existsSync(exe)) { console.log('missing', exe); continue; }
  const t = Date.now(); let b;
  try {
    b = await chromium.launch({ executablePath: exe, headless: false, args: ['--headless=new', '--no-sandbox', '--ignore-gpu-blocklist', '--enable-gpu', ...args], timeout: 30000 });
    const p = await b.newPage(); await p.goto('about:blank');
    console.log(exe.includes('agent') ? 'agent' : 'pw', args.join(' '), '=>', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return 'no webgl2'; const e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); }), Date.now() - t, 'ms');
  } catch (e) { console.log(args.join(' '), 'failed', String(e).slice(0, 200)); }
  await b?.close().catch(() => {});
}

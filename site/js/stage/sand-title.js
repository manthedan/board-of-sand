// The words of a heading, read off the page glyph by glyph and turned into places for grains: where, how high on the
// heap of its letter, and how much lamplight falls there. A step at a time: it takes longer than a frame.
import { sheet } from '../lib.js';
export function* readHeading(el, dpr, W, H, side, out) {
  const cs = getComputedStyle(el), box = el.getBoundingClientRect(), k = Math.min(2, Math.max(1, dpr)), pad = 12, w = Math.ceil((box.width + pad * 2) * k), h = Math.ceil((box.height + pad * 2 + 40) * k);
  const c = sheet(w, h), g = c.getContext('2d', { willReadFrequently: true }), x0 = box.left - pad, y0 = box.top - pad - 20;
  g.scale(k, k); g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; const up = g.measureText('H').fontBoundingBoxAscent, R = document.createRange(), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) for (let i = 0; i < n.length; i++) { const ch = n.data[i]; if (!ch.trim()) continue; R.setStart(n, i); R.setEnd(n, i + 1); const r = R.getBoundingClientRect(); g.fillText(ch, r.left - x0, r.top - y0 + up); }
  yield; const a = g.getImageData(0, 0, w, h).data, d = new Float32Array(w * h), big = 1e4, S2 = Math.SQRT2; let l = w, r = 0, t = h, b = 0; const spots = [];
  for (let i = 0; i < w * h; i++) d[i] = a[i * 4 + 3] > 110 ? big : 0;
  yield; for (let y = 1; y < h - 1; y++) { if (!(y & 31)) yield; for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], d[i - 1] + 1, d[i - w] + 1, d[i - w - 1] + S2, d[i - w + 1] + S2); } }
  for (let y = h - 2; y > 0; y--) { if (!(y & 31)) yield; for (let x = w - 2; x > 0; x--) { const i = y * w + x; if (d[i]) { d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1, d[i + w + 1] + S2, d[i + w - 1] + S2); spots.push(i); l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } } }
  if (!spots.length) return null; const N = side * side, em = parseFloat(cs.fontSize) * k, round = em * .10, dome = q => { const u = Math.min(1, q / round); return Math.sqrt(1 - (1 - u) * (1 - u)); };
  // walk the spots with a stride that shares no factor with their number, so that every spot gets its share of grains
  let s = Math.floor(spots.length * .618) | 1; const gcd = (p, q) => q ? gcd(q, p % q) : p; while (gcd(spots.length, s) > 1) s += 2;
  for (let i = 0, j = 0; i < N; i++, j = (j + s) % spots.length) {
    if (!(i & 2047)) yield;
    const o = spots[j], x = o % w, y = (o / w) | 0, hx = dome(d[o + 1]) - dome(d[o - 1]), hy = dome(d[o + w]) - dome(d[o - w]), nz = 1 / Math.hypot(hx * round * .5, hy * round * .5, 1), up_ = dome(d[o]);
    const light = Math.max(0, (-hx * -.52 + -hy * -.60) * round * .5 * nz + .60 * nz), px = (x + Math.random()) / k + x0, py = (y + Math.random()) / k + y0;
    out[i * 4] = (px - W / 2) / H; out[i * 4 + 1] = (H / 2 - py) / H; out[i * 4 + 2] = up_ * .008; out[i * 4 + 3] = Math.min(1.5, .07 + 1.45 * light ** 1.7) * (.45 + .55 * up_);
  }
  return { x: (l / k + x0 - W / 2) / H, y: (H / 2 - (t + b) / 2 / k - y0) / H, w: (r - l) / k / H, h: (b - t) / k / H, area: spots.length / k / k };
}

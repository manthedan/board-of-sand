// Signs: one small picture for each game, and one for each gift of the well. Drawn with the same shapes as the boards, so they can be cut in stone too.
// Every sign fills a square of 1000. ink: the colour of its lines; gap: what shows through between them.
import { disc, ring, line, poly, rosette, text } from './lib.js';
import { GAMES } from './games/index.js';

const TAU = Math.PI * 2, box = (g, x, y, w, h, c, r = 18) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const loop = (g, pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); };
const arc = (g, x, y, r, a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
const oval = (g, x, y, rx, ry, c, turn = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fill(); };

/** What is drawn next lies on what was drawn before. */
const over = g => { if (g.zh) g.at(g.zh[0], g.zh[1] + 8); };

const GAME = {
  ur(g, c, gap) { rosette(g, 500, 500, 360, c, gap); },
  tictactoe(g, c) { for (const k of [385, 615]) { line(g, [[k, 170], [k, 830]], 62, c); line(g, [[170, k], [830, k]], 62, c); } },
  maze(g, c) { line(g, [[500, 860], [170, 860], [170, 150], [840, 150], [840, 860], [660, 860], [660, 320], [345, 320], [345, 690], [500, 690], [500, 490]], 64, c); },
  chess(g, c) { box(g, 250, 760, 500, 92, c, 22); poly(g, [[330, 770], [670, 770], [585, 470], [415, 470]], c); box(g, 345, 420, 310, 62, c, 28); disc(g, 500, 300, 138, c); },
  mancala(g, c) { for (const y of [385, 615]) for (const x of [335, 500, 665]) ring(g, x, y, 60, 44, c); for (const x of [165, 835]) line(g, [[x, 385], [x, 615]], 88, c); },
  pegs(g, c) { for (let i = 0; i < 25; i++) { const x = i % 5, y = i / 5 | 0; if ((x % 4 || y % 4) && i !== 12) disc(g, 200 + x * 150, 200 + y * 150, 54, c); } ring(g, 500, 500, 44, 20, c); },
  fifteen(g, c) { for (let i = 0; i < 8; i++) box(g, 178 + (i % 3) * 222, 178 + (i / 3 | 0) * 222, 200, 200, c, 26); },
  hanoi(g, c) { line(g, [[500, 180], [500, 760]], 58, c); [[300, 400, 200], [420, 540, 290], [540, 680, 370]].forEach(([, y, w]) => box(g, 500 - w, y, 2 * w, 112, c, 50)); },
  reversi(g, c, gap) { ring(g, 500, 500, 320, 52, c); g.fillStyle = c; g.beginPath(); g.arc(500, 500, 322, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fill(); },
  four(g, c) { for (let i = 0; i < 4; i++) disc(g, 215 + i * 190, 785 - i * 190, 92, c); },
  cube(g, c) { const p = [[500, 140], [812, 320], [812, 680], [500, 860], [188, 680], [188, 320]]; loop(g, p, 58, c); for (const q of [p[1], p[3], p[5]]) line(g, [[500, 500], q], 58, c); },
  snake(g, c) { line(g, [[190, 790], [190, 620], [620, 620], [620, 790], [810, 790], [810, 400], [330, 400], [330, 230], [600, 230]], 100, c); disc(g, 640, 230, 88, c); },
  sokoban(g, c) { loop(g, [[190, 190], [810, 190], [810, 810], [190, 810]], 74, c); line(g, [[215, 785], [785, 215]], 74, c); line(g, [[215, 215], [400, 400]], 74, c); line(g, [[600, 600], [785, 785]], 74, c); },
  mines(g, c) { for (let i = 0; i < 8; i++) { const a = i * TAU / 8; line(g, [[500, 500], [500 + Math.cos(a) * 360, 500 + Math.sin(a) * 360]], 62, c); } disc(g, 500, 500, 230, c); },
  tetris(g, c) { for (const [x, y] of [[0, 0], [1, 0], [2, 0], [1, 1]]) box(g, 155 + x * 234, 270 + y * 234, 218, 218, c, 22); },
  nonogram(g, c) { for (const [x, y] of [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1], [2, 3], [3, 2], [3, 3], [2, 2]]) box(g, 290 + x * 145, 290 + y * 145, 132, 132, c, 12); for (let i = 0; i < 4; i++) { box(g, 150, 320 + i * 145, 92, 62, c, 20); box(g, 325 + i * 145, 150, 62, 92, c, 20); } },
  lights(g, c) { disc(g, 500, 500, 150, c); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ring(g, 500 + x * 295, 500 + y * 295, 78, 46, c); },
  2048(g, c) { text(g, '2048', 500, 500, 400, c, { max: 780 }); },
  deep(g, c) { for (const r of [370, 262, 154]) ring(g, 500, 500, r, 44, c); disc(g, 500, 500, 62, c); },
};
const GIFT = {
  oil(g, c, gap) { poly(g, [[440, 330], [560, 330], [740, 640], [700, 800], [300, 800], [260, 640]], c); box(g, 430, 190, 140, 150, c, 20); box(g, 390, 165, 220, 58, c, 26); over(g); g.fillStyle = gap; g.beginPath(); g.moveTo(500, 460); g.quadraticCurveTo(610, 610, 500, 700); g.quadraticCurveTo(390, 610, 500, 460); g.fill(); },
  reeds(g, c, gap) { for (const [x, t] of [[-1, -170], [0, 0], [1, 170]]) { line(g, [[500 + x * 50, 830], [500 + x * 60, 560], [500 + t, 210]], 54, c); oval(g, 500 + t * 1.02, 270, 46, 120, c, t / 640); } line(g, [[400, 640], [600, 640]], 62, c); },
  wine(g, c, gap) { oval(g, 500, 590, 220, 250, c); box(g, 425, 240, 150, 150, c, 10); box(g, 370, 200, 260, 66, c, 28); arc(g, 330, 400, 90, 1.7, 4.4, 42, c); arc(g, 670, 400, 90, -1.3, 1.4, 42, c); over(g); line(g, [[340, 580], [660, 580]], 34, gap, 'butt'); },
  sand(g, c) { for (const [y, w] of [[350, 200], [510, 300], [670, 360]]) { g.strokeStyle = c; g.lineWidth = 62; g.lineCap = 'round'; g.beginPath(); g.moveTo(500 - w, y); g.quadraticCurveTo(500 - w / 2, y - 120, 500, y); g.quadraticCurveTo(500 + w / 2, y + 120, 500 + w, y); g.stroke(); } },
  bread(g, c, gap) { oval(g, 500, 530, 350, 235, c, -.12); over(g); for (const x of [-150, 0, 150]) line(g, [[500 + x - 50, 640 - x * .1], [500 + x + 50, 430 - x * .1]], 40, gap); },
  knife(g, c, gap) { poly(g, [[190, 640], [300, 540], [780, 190], [820, 300], [420, 720], [300, 750]], c); line(g, [[330, 660], [190, 810]], 100, c); },
  beads(g, c, gap) { for (let i = 0; i < 9; i++) { const a = -2.2 + i * .55; disc(g, 500 + Math.cos(a + Math.PI / 2 + .02) * 270, 440 + Math.sin(a + Math.PI / 2 + .02) * 270, i === 4 ? 96 : 66, c); } line(g, [[330, 210], [430, 150]], 34, c); line(g, [[670, 210], [570, 150]], 34, c); },
  shell(g, c) { g.strokeStyle = c; g.lineWidth = 76; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 70; i++) { const a = i / 70 * TAU * 2.35 + .6, r = 34 + 300 * (i / 70) ** 1.25; i ? g.lineTo(500 + Math.cos(a) * r, 500 + Math.sin(a) * r) : g.moveTo(500 + Math.cos(a) * r, 500 + Math.sin(a) * r); } g.stroke(); },
  scales(g, c) { line(g, [[500, 200], [500, 800]], 54, c); line(g, [[190, 300], [810, 300]], 54, c); line(g, [[340, 810], [660, 810]], 60, c); for (const x of [215, 785]) { line(g, [[x, 300], [x - 105, 560]], 26, c); line(g, [[x, 300], [x + 105, 560]], 26, c); g.fillStyle = c; g.beginPath(); g.arc(x, 555, 135, 0, Math.PI); g.closePath(); g.fill(); } },
  honey(g, c, gap) { for (const [x, y] of [[500, 325], [345, 590], [655, 590]]) loop(g, Array.from({ length: 6 }, (_, i) => [x + 150 * Math.sin(i * TAU / 6), y - 150 * Math.cos(i * TAU / 6)]), 50, c); disc(g, 345, 590, 86, c); },
  thread(g, c, gap) { disc(g, 470, 500, 290, c); over(g); for (const k of [-120, 0, 120]) line(g, [[470 + k - 130, 500 + k * .4 - 190 + Math.abs(k) * .5], [470 + k + 130, 500 + k * .4 + 190 - Math.abs(k) * .5]], 26, gap); g.strokeStyle = c; g.lineWidth = 44; g.lineCap = 'round'; g.beginPath(); g.moveTo(640, 720); g.quadraticCurveTo(760, 850, 850, 760); g.stroke(); },
};
/** Those that came later bring their own. */
export const sign = (g, id, ink, gap) => (GAME[id] ? GAME[id](g, ink, gap) : GAMES[id]?.sign?.(g, ink, gap));
export const token = (g, id, ink, gap) => GIFT[id](g, ink, gap);
/** A gift as it lies in a cell: a disc of shell with its picture cut into it. z: in stone, the height it lies at. */
export function medal(g, id, z = 0) {
  const on = (a, h) => g.carve && g.at(z + a, h), clay = '#c9bda6';
  on(0, 100); disc(g, 500, 500, 452, INK); on(0, 150); disc(g, 500, 500, 420, PALE); on(150, 22); ring(g, 500, 500, 392, 26, clay); g.save(); g.translate(500, 500); g.scale(.72, .72); g.translate(-500, -500); on(150, 40); token(g, id, INK, PALE); g.restore(); if (g.carve) { g.at(); g.top = z + 200; }
}
const INK = '#17120f', PALE = '#ece4d3';

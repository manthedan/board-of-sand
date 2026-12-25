// Puts site/ on the net: node tools/deploy.mjs            the site itself, from main
//                         node tools/deploy.mjs preview    this branch, at <branch>.board-of-sand.pages.dev. Anybody with that address can open it
// A push deploys nothing. The list for visiting without a network has to be true, and what goes out has to be committed; afterwards the page is looked at where it is served.
import { execFileSync, spawnSync } from 'node:child_process'; import path from 'node:path'; import { seal } from './seal.mjs';
const cwd = path.join(import.meta.dirname, '..'), git = (...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim(), stop = why => { console.error(why); process.exit(1); };
const branch = git('branch', '--show-current'), preview = process.argv[2] === 'preview';
if (!seal(false).same) stop('The list in site/sw.js is not true. Run node tools/seal.mjs and commit it.');
if (git('status', '--porcelain')) stop('Something is not committed yet.');
if (preview === (branch === 'main')) stop(preview ? 'A preview is made of a branch, and this is main.' : `This is ${branch}. The site is served from main; for a look at a branch, say preview.`);
if (spawnSync('npx', ['-y', 'wrangler', 'pages', 'deploy', '--branch', branch], { cwd, stdio: 'inherit' }).status) stop('It was not deployed.');
process.exit(spawnSync('node', ['tools/live.mjs', preview ? `https://${branch.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.board-of-sand.pages.dev/` : 'https://board-of-sand.pages.dev/'], { cwd, stdio: 'inherit' }).status);

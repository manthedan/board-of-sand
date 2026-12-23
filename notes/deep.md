# The deep board: what we are building now, and the rules for everyone who helps

The Board of Sand is an endless labyrinth of 18 board games inside each other's cells, carved in stone, in three.js
(`SPEC.md`: the games; `STAGE.md`: the 3D; read both before you touch anything). A council of three looked at it
(`notes/council/*.md`) and all said the same: it is gorgeous, but its floors do not need each other yet, so the infinity
is scenery after five minutes. We are now making **depth the way you think**, not only what you look at. The person we make
it for asked for "AAAAA, Industrial Light and Magic, Weta studios" and "blowing minds, growing hearts like gazing into the
Aleph", loved the result, and has now said: "Go for it! Go as far as it takes, then further". Awe and beauty first; taste
over quantity; nothing cute, no badges, points, timers or banners; never explain a wonder.

## Already there (branch `deep`)
- `world.loaded(core, slot)`: would a win inside this cell finish that board? Tried on a copy, remembered.
- `engine.fuse(place)`: which boards around a place would fall one after another if it were won now.
- `engine.shut(core)`, `engine.wound(core)`: the cell to go into when a board cannot be finished from its own floor / is lost.
- `world.give(core, slot, ctx)`: a win inside a cell: a move, or on a lost board the way back.
- `world.isNear(n)`, `world.isSealed(addr)`: how the floors are laid out. The first lamps (floor 6) have three loaded boards around them.
- SPEC.md, "Between floors": `sealed`, `shut`, `wound`, `revive`, and their tests in `tools/test.mjs`.
- The lead is building now, in `engine.js`, `world.js`, `main.js`, `stage/stage.js`, `audio.js`, `index.html`, `style.css`: the words for all
  this, embers on loaded boards, looking through the stone before you fall, lost boards as doors, and a world in which falling is the move
  (`stage/mirror`). Everyone else is on something of their own.

## Memory of what really happened: `mem.deeds` (written by main.js, may be missing or partly missing)
`{ chain: 5, back: { game: 'chess', cell: 'the enemy queen', by: 'maze' }, key: { game: 'fifteen', cell: 'the 14', by: 'ur' }, mirror: 2 }`: the most boards that ever fell in one
go; the last lost board brought back, through which cell, by winning which game inside it; the last board that could only be opened from inside;
how often the board inside itself was solved.

## House rules
- You are in your own git worktree. Commit there, in small clear commits, on the branch you are on. Never push, merge, rebase or touch other branches or worktrees. No network services, no new
  dependencies, nothing personal about the user anywhere.
- `tools/node_modules` is not in git: `ln -s /home/ddbb/.t3/scratch/2026-12-23-i-m-thinking-about-fractal-4768e298/tools/node_modules tools/node_modules` (ignored by git; do not commit it).
- Only touch the files named in your task. If you need a hook elsewhere, make the smallest possible edit, and list it in your report so that it can be merged by hand.
- Look at your own pictures with your image reader, at full size, critically, like an art director at Weta, for at least five rounds. A thing that merely works is not done.
- Everything also works with `prefers-reduced-motion`, on a phone (`stage.low`, 390x844 with touch), with `?flat` (2D fallback: it may be plainer, never broken), and
  at 60 frames per second: `node tools/flights.mjs phone` and `node tools/perf.mjs` before and after, if you touch anything that is drawn.
- Words shown to people: plain, warm, short, true. Sentence case. No em dashes, no exclamation marks.
- Code: like the files around you, dense but readable, comments say why. No Math.random or Date in games.
- One browser at a time, closed by the script that opened it. Never kill a process you did not start. Leave no server running.
- Report at the end, short: what a player now sees and feels, what you committed, hooks outside your files, what you checked and how (numbers), what you are not happy with. Say plainly what does not work.

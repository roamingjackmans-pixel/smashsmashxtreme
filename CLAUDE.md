# CLAUDE.md — Ski Snowboard Xtreme

Arcade snowboard/ski racer in the spirit of early-2000s console boarding games (see README.md). Vite + TypeScript +
Three.js, no framework. Accounts, cloud saves and the online room relay are Shoallhell's server (game id `sx`,
`C:\dev\Shoallhell\server\index.js`). Hosted at `https://josephjackman.com/games/SkiSnowboardXtreme/` via the `ready`
branch (games repo `deploy/library.json`). Card clip recipe: `C:\dev\GamesSite\deploy\previews\recipes\SkiSnowboardXtreme.mjs`.

## Rules that are easy to break
- Everything original: never use EA/SSX names, characters, tracks, music or anything from the SSX Tricky disc image
  the owner keeps in this folder for reference (it is git-ignored; never extract or publish from it).
- Physics are in track space (`s` metres down the course, `x` metres right, world `y`): ground height is a formula
  (`Track.groundY`), there is no mesh collision. The snow mesh in `render/world.ts` must be built from the same formula
  (past the fence it adds looks-only relief from `render/terrain.ts`; anything placed off the course stands on `terrainY`).
- Rider stats must stay lopsided (owner's request: "very different"); `tests/sim.test.ts` prints bot results per
  rider and course; keep every course finishable by bots and top speeds sane (~100-130 km/h cruising).
- Online (`src/net/sync.ts`, the Dungeon Joe way): every game simulates every rider; each rider's owner (the player,
  or the host for bots) sends its state 20x a second stamped with the host clock (ping/pong), and the others replay
  their copy forward from it and ease the difference away. Whoever simulates a victim decides hits on it; the host
  relays guest states at once and decides results. `tests/netsync.test.ts` checks it under lag. Room size is
  Shoallhell's limit (4 people).

## Commands
```powershell
npm run dev                      # :5192 (launch configs "sx-server" on :3042 and "sx-dev")
npm run typecheck; npm test
npm run build
```

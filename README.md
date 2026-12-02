# makefun-best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/yuyan5319-crypto/makefun-best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/yuyan5319-crypto/makefun-best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Sunset Circuit**

A top-down arcade racer you can play in any desktop browser — no build
step, no network, no assets to download. Pick one of three original
circuits, line up against three AI rivals, and be first across the
chequered flag after 3 laps.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and
open http://localhost:8080). Click a track card, then **START RACE**.

- **↑ / W** — accelerate
- **↓ / S** — brake, then reverse
- **← → / A D** — steer
- **Space** — handbrake drift (the tail steps out; useful in the hairpins)
- **P** — pause · **R** — restart the race · **M** — mute · **T** — title screen

## The race

- **3 laps, 4 cars.** You are the gold car; Mira (blue), Juno (pink) and
  Kip (green) race the same line and will bump you if you cut them off.
- **Lap counting is honest:** a lap only counts after you pass the
  halfway checkpoint, so cutting the infield never steals a lap.
- **Off the asphalt you crawl.** Grass drags the car down and the
  speedometer shows it, so the racing line matters.
- **Corners reward braking early.** The AI reads the bend ahead and
  slows for it; so should you. Rubber-banding keeps the field close for
  the whole race instead of spreading out after lap one.
- **The HUD stays off the road:** lap and position top-left, race clock
  and best lap top-centre, speedometer bottom-right, and a live minimap
  bottom-left with every car on it.

## The circuits

| Track | Place | Character |
| --- | --- | --- |
| Sunset Oval | Marigold Bay | Fast and forgiving, one kink on the back straight |
| Harbor Hairpins | Port Callisto | Slow in, fast out — the hairpins punish late braking |
| Canyon Esses | Red Mesa | A rhythm section of esses, then one long desert straight |

Each track has its own ground, scenery and par lap time. Cars are told
apart by colour and by nose shape (wedge, round, square).

## Sound

Engine hum, countdown beeps, checkpoint chimes, scrapes and a finish
fanfare are all synthesised live with WebAudio — there are no audio
files in this repository.

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `config.js` (tuning), `tracks.js` (the three circuits), `track.js`
  (spline geometry), `car.js` (physics + drawing), `ai.js` (rival
  drivers), `world.js` (race state, laps, timing), `render.js` (canvas
  drawing + HUD + screens), `input.js`, `audio.js`, `shots.js`
  (screenshot scenes), `main.js` (bootstrap + loop).
- `screenshots/` — 1-start, 2-play, 3-race and 4-finish, real renders of
  this game staged by `?shot=start|play|end` (see `shots.json`).
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`.
- `serve.ts` — a tiny static server for local playtesting.

## License

MIT — see `LICENSE`.

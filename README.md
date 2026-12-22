# Harborlight Grand Prix — seaside kart festival

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/iglurbae/makefun-kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/iglurbae/makefun-kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An 8-kart festival race around a sunny harbour, in plain canvas JavaScript —
no libraries, no network, no build step. Open `game/index.html` (or run
`node serve.ts`) and race. Entry for the
[make.fun kart racer bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

You start 6th of 8 on the grid, behind Marina, Captain Ryo, Pippa, Old Salty
and Ziggy, with Noor and Barnaby on your tail. Three laps later somebody
stands on the podium under the confetti — the whole field is named, coloured
and live in the standings panel the entire race.

## The racing

- **3 tracks** — Harborlight Loop (sunny harbour festival, lighthouse and
  ferris wheel), Sunset Dunes (golden-hour beach), Neon Pier Nights
  (boardwalk under the lights). Pick with 1/2/3 on the title screen.
- **8 racers, 3 laps** — 7 AI rivals with their own skill, aggression, racing
  lines, banana-dodging and a gentle rubber band that keeps the pack a pack.
- **Drift boost** — hold Shift while steering through a curve; fill the drift
  bar and release for a mini-turbo, smoke pouring off the rear tyres.
- **4 items** from floating item boxes — Turbo, Banana peel, 7-second Shield,
  homing Rocket. The draw is weighted by position: leaders get bananas, the
  back of the pack gets rockets.
- **Boost pads** (teal chevrons), off-road slowdown on sand and grass,
  barrier bounce, kart-to-kart bumping, spin-outs with shield blocks.
- **Full HUD** — live position (1st–8th), lap counter with progress dots,
  race clock and best lap, 8-name standings with held items, track minimap
  with all 8 karts, speedometer in km/h, drift-charge bar, item slot,
  countdown lights, FINAL LAP banner and event toasts.
- **The scene** — pseudo-3D road with hills and fog, sea with moving waves
  and sailboats, hot-air balloons, clouds, market stalls, palms, beach
  umbrellas, bunting, grandstand crowd, lighthouse, ferris wheel.
- **Procedural sound** — WebAudio engine that tracks your speed, drift hiss,
  item arpeggios, countdown beeps, lap chimes and a podium fanfare. M mutes.
- **Controls** — ←→/AD steer, ↑/W accelerate, ↓/S brake, Shift drift,
  Space/E item, P pause, H help, M mute; on-screen buttons on touch devices.
- **Deterministic** — seeded RNG throughout; `?seed=N` replays the same race,
  `?shot=cover|drift|items|podium` stages the screenshot scenes.

## Layout

- `game/src/config.js` — every tuning number, the 8 racers, item table, 3 track definitions
- `game/src/track.js` — segment road builder: curves, hills, scenery, item rows, minimap
- `game/src/race.js` — pure simulation: physics, AI, items, laps, positions (node-tested)
- `game/src/sprites.js` — all art drawn with canvas paths at boot, no image files
- `game/src/render.js` — pseudo-3D projection, sky/sea, HUD, title, podium, help
- `game/src/audio.js` / `input.js` / `main.js` — WebAudio, keyboard+touch, screen flow
- `test/race.test.mjs` — headless tests (`node --test test/`): full 3-lap races,
  drift mini-turbo, rocket/banana/shield, off-road cap, item weighting, determinism
- `main.ts` — hands `game/` + `screenshots/` to `/output` with the dossier
- `serve.ts` — tiny static server for local play (`node serve.ts`)

MIT licensed. Original names, art, sounds and tracks.

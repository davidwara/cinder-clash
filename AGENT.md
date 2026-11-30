# AGENT.md — how CINDER CLASH was built

CINDER CLASH is a two-player 2D fighting game for one keyboard, written in this session as a
make.fun entry for **best-two-player-fighting-game-20261129-1200**. It uses plain ES modules
and a single 2D canvas: no game engine, no libraries, no images, no audio files and no network
requests at runtime. Every fighter, the stage, the fire and the sound are generated in code.

## The game

- **Cinder, the ember knight** (P1, left) — broad, horned, burnt orange plate and a wide
  crescent blade. Slow walk, long reach, high damage.
- **Rime, the frost duelist** (P2, right) — lean, hooded, ice cyan with a long scarf and twin
  short blades. Fast walk, fast dash, short reach, lower damage per hit.
- **The Ashen Ring** — a circular stone dueling ring at dusk, purple-to-orange sky, low sun,
  mountain silhouettes, drifting embers and a burning brazier at each end.
- **Best of three rounds**, 60 seconds each. KO or more HP at time-up wins the round; two
  rounds win the match.
- **VS CPU** drives P2 with a small rule-based opponent (approach, attack in range, block
  startup, occasional hop, spend meter) so the game demos solo.

### Feel systems

Hitstop (4f jab / 7f heavy / 10f special) freezes both bodies on contact; star-burst sparks and
floating damage numbers mark every hit; counters (striking during the opponent's startup) show
`COUNTER!` for 1.35× damage; a combo counter tracks chained hits; heavy and special hits shake
the camera; a KO runs a short slow-motion before the `K.O.` banner. The six-frame input buffer
holds attack presses through another move's recovery instead of dropping them.

## Controls

| Action | P1 (Cinder) | P2 (Rime) |
| --- | --- | --- |
| Move / dash | A / D (double-tap) | ← / → (double-tap) |
| Jump | W | ↑ |
| Block | S (hold) | ↓ (hold) |
| Jab | F | , |
| Heavy slash | G | . |
| Sweep | H | / |
| Burst (50 meter) | T | M or Right Shift |

`P` pause, `R` restart match, `U` mute, `Enter`/click confirms menus. Click the mode buttons on
the title screen to pick 2 players or VS CPU.

## Files

```
game/index.html        page shell (canvas + status line)
game/src/config.js     arena, fighter stats, colours, round rules
game/src/random.js     seeded PRNG (deterministic shots)
game/src/input.js      both pads, double-tap dashes, global keys, pointer
game/src/audio.js      procedural WebAudio (hits, blocks, whooshes, KO, jingle)
game/src/moves.js      move table with per-fighter startup/active/recovery tuning
game/src/fighter.js    body physics + move state machine + hit reaction
game/src/world.js      rounds, clock, hit resolution, hitstop, sparks, banners
game/src/cpu.js        VS CPU opponent
game/src/render.js     stage, procedural fighters, HUD, title, end screen
game/src/shots.js      deterministic ?shot= scenes
game/src/main.js       fixed 60 Hz loop, screens, input wiring
main.ts                copies game/ + screenshots/ to the output dir, writes dossier.json
serve.ts               static dev server for game/ on :8080
shots.json             the four screenshot URLs
screenshots/           four JPEGs captured from the live game
vendor/makefun-game.ts make.fun dossier builder (unmodified)
```

## Screenshots

Served locally (`node serve.ts`), each is a deterministic scene that plays the real rules from a
fresh match with a scripted exchange:

- `1-start.jpg` (`?shot=start&seed=1`) — title screen over the ring, both fighters posed.
- `2-play.jpg` (`?shot=play&seed=1`) — mid-fight jab into a heavy connect, sparks and HUD.
- `3-clash.jpg` (`?shot=clash&seed=1`) — Cinder's burst meeting Rime's block.
- `4-end.jpg` (`?shot=end&seed=1`) — match-win screen with the round score.

## Build

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # produces out/game, out/screenshots, out/dossier.json
```

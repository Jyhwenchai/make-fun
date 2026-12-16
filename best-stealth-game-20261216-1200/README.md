# Velvet Shadow

Steal one gem from each of three museum halls and slip through the exit unseen. Coins are optional. A run with zero detections earns rank S.

## Play

Run `node serve.ts` with Node.js 22.18 or later and open [the game](http://127.0.0.1:8080/) in desktop Chrome. Any static server rooted at `game/` works. All art is drawn in Canvas and all music and effects are synthesized in Web Audio after the first interaction.

| Input | Action |
| --- | --- |
| Enter or click | Start or continue |
| WASD or arrow keys | Move |
| Hold Shift | Sneak silently and halve the alert rate |
| Aim with mouse, click or press Q | Toss a stone. Guards investigate the impact for three seconds |
| E | Extinguish a nearby lamp to shorten sight lines |
| H | Open or close the guide |
| Esc or P | Pause or resume |
| R | Restart the floor with confirmation, or replay from the scorecard |
| M | Toggle sound |

Walls and crates block sight. If a guard sees you, slip behind cover and wait for the alert meter to fall. At 100% you retry the floor with elapsed time and detections carried over. A manual restart clears both for the current floor.

## Local checks

`node test/heist.test.mjs` runs the simulation tests, including a three-floor route driven by timed movement and throws.

The four query strings in [shots.json](shots.json) freeze the same game and renderer at 1280 × 800. Open [the cover](http://127.0.0.1:8080/?shot=cover&seed=1) for an example. The first JPEG by filename is the cover.

`MAKEFUN_OUTPUT_DIR=out node main.ts` copies the static game and the four JPEGs into a local output directory and builds the dossier using the kit library. No upload is involved.

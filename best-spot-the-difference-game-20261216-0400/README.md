# Brasswing Menagerie

Two clockwork carnivals stood side by side when the gates closed. By sunrise the gear-sprites had slipped into the machine on the right. Find all 27 changes before the closing bell.

## Play locally

Run `node serve.ts` from this directory with Node 24 or a current Node 22 release. Open [the game](http://127.0.0.1:8080/) in desktop Chrome. The server serves the static files under `game/`. No package installation, asset download or build step is needed.

| Act | Changes | Time |
| --- | ---: | ---: |
| Carousel Green | 7 | 2:30 |
| Aviary of Gears | 9 | 3:00 |
| Midnight Ferris | 11 | 3:30 |

## Controls

| Input | Action |
| --- | --- |
| Mouse | Move the lens and click a difference on either side |
| Arrow keys | Move the lens. Hold Shift for fine adjustments |
| Tab | Switch pictures at the same position |
| Enter or Space | Mark the position under the lens |
| H | Light up a search area for two seconds |
| M | Toggle music and effects |
| R | Open the restart confirmation |
| Esc | Pause, resume or dismiss a submenu |

Choose **Begin** to start. Sound starts on the first input. A find earns 100 points, plus 25 for each previous find in the current combo. Keep finding changes less than eight seconds apart to build the multiplier. A miss costs five seconds and breaks the chain. Rechecking a marked spot is safe. Each act offers three hints at 50 points apiece.

Finish with time to spare and few misses or hints to earn more stars. A retry restores the score from the beginning of that act. After the third act, open the album for your scores and badges. Progress lasts until you reload the page or start a new campaign.

## Gallery and packaging

The same numeric `seed` reproduces the scenery and hint sequence for the same actions. The four entries in `shots.json` select fixed gallery frames. For example, open [the aviary cover](http://127.0.0.1:8080/?shot=cover&seed=1) for the paired plates with five changes marked. Remove the query to play. During play, `window.__brasswing.state` returns a snapshot of the hunt.

Each act module draws both versions from a single SVG builder. Shared drawing tools live in `art.js`. The hunt rules, instrument panel, picture interactions, synthesized music and campaign flow live in separate modules under `game/src/`.

Run `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` to package the game and the files in `screenshots/` with the vendored dossier builder.

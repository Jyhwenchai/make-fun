# Lantern Duel

Defend the light in a solo card duel against the Tide Keeper. Play from a static HTTP server rooted at `game/`. With Node 22.18 or later, run `node serve.ts` and open [the local table](http://127.0.0.1:8080/).

Click a card or press its number to play it. Hover to see the effect. Space passes the turn. H opens the guide, Esc or P pauses, R offers a restart, and M toggles audio. Enter starts or retries.

The first hand introduces both chains. Try Lamp Oil followed by Sun Flare for 12 damage, or Rain Call followed by Gust to deny the Keeper's next draw. Read the face-up intent before spending your last energy. Three cards of one suit in a turn earn its resonance bonus.

## Local checks

Run `node test/duel.test.mjs` and `node test/audio.test.mjs`. The first includes seeded duels at every difficulty. The second checks sound scheduling with a mock audio context.

The paths in `shots.json` freeze the title, a recorded duel and its two possible endings. Use a 1280 × 800 browser viewport at device scale 1. Capture the canvas without editing, with each JPEG at most 256 KiB. A fresh browser context with `?seed=1` reproduces the opening tutorial and subsequent deals.

Run `MAKEFUN_OUTPUT_DIR=/tmp/lantern-out node main.ts` to copy the game and the four frames and generate the dossier with the kit library.

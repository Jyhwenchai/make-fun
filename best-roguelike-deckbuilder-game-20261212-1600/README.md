# Tideglass Reliquary

You keep a vault of enchanted glass on the seabed. Its Heart has woken, and the creatures guarding the lower halls have stirred with it. Take ten tide cards into a branching, nine-floor dive. Build a deck that can put the Heart back to sleep.

## Run locally

From this directory, run `node serve.ts` with a recent Node.js release that supports TypeScript. Open `http://localhost:8080/` in desktop Chrome. All game files are in `game/`. The game needs no build, packages or external assets.

Use `?seed=1` to replay a dive. A fixed seed repeats when you start a new run. With no seed in the address, the first dive gets a random seed and each restart advances it by one. The chart, card shuffles, enemy choices and rewards are reproducible for the same decisions.

## Controls

- Choose **Begin the Dive** or press **Enter**. Click a glowing room on the chart to enter it.
- Click a card or press **1–9** to select it. **0** selects the tenth card if your hand is full.
- For a targeted card, click an enemy or use the **arrow keys** and **Enter**. For other cards, click the card again or press **Enter**.
- **Esc** or right-click cancels a selection or closes a panel. Second Wind requires you to choose a card to discard.
- **E**, **Space** or **End Turn** lets enemies act. Hover over their intent badges to see each move. Hover over cards, status icons and relics for details.
- **D** opens the deck. **Tab** shows the map during a room. Click a pile to inspect it. The circular arrow in the top bar opens restart options.
- Music and effects start on the first gesture. Press **M** or use the speaker button to toggle all audio.

## A keeper’s notes

Each turn normally gives you three energy and five cards. Unused cards go to discard when the turn ends. Drawing from an empty pile shuffles your discards. Exhausted cards and played Powers stay out of that cycle until the next combat.

Block lasts through the enemy turn. Cracked increases incoming attack damage by half. Silted reduces outgoing attack damage by a quarter. Current increases every hit, making multi-hit attacks particularly valuable. Brine bypasses Block at the start of the poisoned unit’s turn and then drops by one.

After a fight, take one of three cards or skip the draft. Elites also guard relics. Spend pearls at a merchant, take a chance on an event, or find a sanctuary to recover health or polish a card. Watch for a new attack pattern when the Heart drops to half health.

## Entry files

`shots.json` lists the four settled views. Use `?shot=start&seed=1`, `?shot=play&seed=1`, `?shot=map&seed=1` or `?shot=end&seed=1`. Omit `shot` for ordinary play. The read-only getter `window.__tideglass.state` returns a snapshot of the current run.

To package the entry locally, run `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`. The kit copies the game and screenshots and creates the standard dossier in `out/`.

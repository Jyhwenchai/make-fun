# Emberfall Tactics

Five defenders have twelve rounds per battle to clear Ember Ford, cross the Ashen Bridge, and bring down the Ember Colossus at the gate. Every surviving raider counts, even after the Colossus falls.

## Run locally

Use Node.js 24 or a recent Node.js 22 release with TypeScript support. From the repository root, run

```sh
node serve.ts
```

Open [the game](http://localhost:8080/) in desktop Chrome. The page loads the game directly from `game/`. All art is drawn locally, and the first click or game key starts the synthesized score. Press Ctrl+C in the terminal to stop the server.

## Take a turn

Follow the portraits across the top. Each unit acts once per round, fastest first. Hover over a blue square to see the route and the attack range from there. Click to move, or click the active hero to stay. Pick **Attack** or **Skill**, select a highlighted target, then click it again or press **Confirm**. A surviving target can counter if you are in its range.

| Input | Action |
| --- | --- |
| Mouse or arrows / WASD | Inspect a square or move the cursor |
| Click or Enter | Choose a square, lock a target, or confirm |
| 1 / 2 / 3 | Attack / Skill / Wait |
| Tab / Shift+Tab | Cycle targets or choices |
| Esc or right-click | Back up one step, including undoing an uncommitted move |
| Space | End the hero's turn or skip enemy actions |
| Click during an enemy turn | Skip to the next decision |
| M or the speaker button | Toggle sound |
| R, then Enter | Restart this battle with the same seed and boons |

## Hold the crossings

- Bram the Bulwark can shield adjacent allies. Kael gains 3 attack after moving at least four squares, including when he uses Sweep.
- Give Wren the heights. Highland grants 15 points of accuracy and extends ranged attacks by one square. At a distance, attacking downhill adds one damage. Shooting uphill costs one damage and 15 points of accuracy.
- Forest grants 20 points of evasion. Both forest and highland cost two movement points. Avoid ending a turn on an ember crack, which costs 4 HP.
- Use Solace's Ember Nova against groups. Burn deals 3 damage at the start of each of the next two activations. Mira's Mend restores health and clears Burn and Slow.
- Every third activation, the Colossus marks a Magma Slam. Get clear before it acts again. Heroes still on marked squares take 13 damage, or 6 in forest.

After each of the first two victories, pick one boon. The company recovers half its missing health, and fallen heroes rejoin at 40% HP. A defeat lets you retry the battle or start over.

## Replays and captures

Append `?seed=42` to the game URL to change the rolls and enemy choices. Repeating the same decisions with the same seed reproduces the battle. The four URLs in `shots.json` load settled scenes for the briefing, attack forecast, gate battle, and victory. Omit `shot` for a normal campaign.

The read-only `window.__emberfall.state` getter returns a fresh snapshot. The entry script `main.ts` packages the static game and the images in `screenshots/` with the supplied dossier writer.

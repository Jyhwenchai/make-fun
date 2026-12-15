# Twinlight Atelier

A travelling painter made two canvases at every stop. Spot what changed in the second painting before the gallery lights dim. The journey starts at **Harbor at Dawn** with seven changes, continues through **Night Market** with nine, and ends in **The Glasshouse** with eleven.

## Run locally

Run `node serve.ts` from this directory with Node 22.18 or newer and open `http://localhost:8080` in desktop Chrome. The static game needs no install or build. The illustrations, music and effects are generated locally. The first gesture enables sound. Progress lasts for the current page session.

## Controls

| Input | Action |
| --- | --- |
| Move the mouse | Magnify a detail |
| Click either painting | Mark a change on both canvases |
| Arrow keys | Move the lens, with Shift for smaller steps |
| Tab | Switch canvases |
| Enter or Space | Mark the detail under the lens or activate a menu choice |
| H | Spend a hint |
| M | Toggle music and effects |
| R | Request a scene restart |
| Esc | Pause, resume or back out of a dialog |

A find earns 100 points. Each additional find within eight seconds increases the bonus by 25 points. A miss costs five seconds and breaks the combo. A repeat click on a found detail is free. Each scene offers three hints. Each costs 50 points and highlights an area for two seconds.

Stars reward time left, accurate clicks and unused hints. Retry keeps the score from earlier completed scenes. After 27 finds the album shows your paintings, stars, score, accuracy, best combo and achievements.

## Reproducible views

Append `?seed=1` for a fixed playthrough. The four queries in `shots.json` select still views of the three hunts and the finished album. They disable input and freeze all animations. `window.__twinlight.state` returns a snapshot of the current hunt for testing.

Run `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` to copy the game and screenshots into `out/` and write the entry dossier.

# Alpine Post

Fly a ski plane through Needle Pass at sunrise. Get a parcel to each of three snowbound lodges, then touch down on Glacier 03 before the tank runs dry.

## Play

Run `node serve.ts` with Node 22.18+ and open [the airstrip](http://127.0.0.1:8080/). Any static server rooted at `game/` also works. The game runs directly in desktop Chrome. All terrain, aircraft artwork, instruments, sounds and music are generated locally.

| Control | Action |
| --- | --- |
| Enter or click | Start or replay |
| ↑ / ↓ or W / S | Climb or descend |
| ← / → or A / D | Bank left or right |
| Mouse drag | Move the stick, release to level off |
| Shift / Ctrl, + / − or mouse wheel | Increase or decrease throttle |
| Space | Drop one parcel per lodge, or hold for a double-fuel boost outside the delivery leg |
| P or Esc | Pause or resume |
| H / M | Flight guide / mute |
| R | Restart with confirmation |

Takeoff is automatic. Center the sight in each marked ring for 800 points. A glancing hit costs hull strength. Missing a ring leaves the route open.

Watch the lead countdown on the supply leg. Correct for drift and press Space as the drop prompt turns green. The canopy locks in the delivery score during descent. A release within 7 m of center earns 1,500 points. Fast releases above 165 km/h travel farther and drift more.

On final, line up the runway and ease back to 95–134 km/h. Keep the wings level and descend at up to 5.2 m/s. A safe landing adds 2,000 points. A recoverable miss grants one more approach with enough fuel. Landing unlocks the next weather setting. Best scores are stored per setting on this device.

## Reproduce and check

- `node tests/flight.mjs` exercises the three weather settings, scoring, fuel, collision and landing rules.
- `shots.json` lists the four views in cover order. Append each query to the game URL at 1280 × 800. The recorder flies the regular simulation up to each event. Capture the canvas once its `data-ready` attribute is set.
- `MAKEFUN_OUTPUT_DIR=/tmp/alpine-post-output node main.ts` packages the game, four JPEG frames and dossier. Use an empty output directory.

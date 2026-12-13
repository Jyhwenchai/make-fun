# Lantern Tide

Fish a mountain lagoon from dawn to dusk. You have twelve casts each day to
fill a log of twelve species, beat your weight records, and earn five
achievements. The tide brings larger fish on later days. Weather changes how
soon they bite and how hard they pull.

## Run locally

From the repository root, use Node.js 24 or a recent Node.js 22 release.

```sh
node serve.ts
```

Open [the lagoon](http://localhost:8080/) in desktop Chrome. The server serves
`game/` directly. All art and sound are generated locally, with no packages to
install. Sound starts on the first key press or click.

## Controls

| Action | Keyboard | Mouse |
| --- | --- | --- |
| Start fishing | Space | Start Fishing |
| Choose the shallows, pier, or channel | 1, 2, 3 | Select a spot card |
| Choose Worm, Shrimp, or Glow Lure | Q, W, E | Select a bait |
| Cast | Hold Space, then release | Hold the left button over the water or Hold to Cast, then release |
| Set the hook | Press Space | Click when the bobber plunges |
| Fight | Hold Space to reel, release to ease | Hold and release the left button |
| Continue | Space | Next Cast, Settle Day, or Next Day |
| Open or close the log and shop | L, Esc to close | Book icon or Log & Shop |
| Toggle sound | M | Speaker icon |
| Restart the day | Esc to cancel | Circular arrow, then Restart Day |

The cast meter sets your range. Release in gold for better odds and larger
fish. Ignore the small dips and wait for the red **!**. Reel in the green
band to tire the fish. Ease off before a surge, then reel again before the
line goes slack. Staying in either red zone costs you the catch.

Each catch is logged and sold as it lands. Opening the log pauses a bite or
fight. Hover over a log entry for clues about habitat, time, bait, and casting
range. Spend coins in **Gear Shop**.
Gear, coins, records, and achievements carry over to the next day in the
current session. **Restart Day** restores the morning's balance and progress,
including undoing today's purchases. Reloading starts a fresh game.

## Replaying a tide

Add `?seed=1` to the local address to replay the same conditions. With the
same seed, day, cast number, tackle, and choices, the fish and its size are
repeatable. The four queries in `shots.json` open still views of the cover,
fight, log, and settlement. Omit `shot` to play.

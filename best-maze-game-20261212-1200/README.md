# Ember Lantern

Explore a seeded night garden. Collect all the amber shards, avoid the drifting violet wisps and reach the beacon in the far corner. The parchment fills as the lantern uncovers new paths. A wisp costs five seconds and briefly stops movement.

Run `node serve.ts` from the repository with Node 22.18+ and open `http://localhost:8080/` in desktop Chrome. The game has no build or install step. Use `?seed=1&level=2` for a repeatable layout. The three static views are listed in `shots.json`.

Move with WASD or the arrow keys, hold to continue, or click a cell to walk there. P or Escape pauses, R restarts the level and M toggles sound. Timing begins on the first move. Stars reward quick, short routes relative to the shortest path through all the shards. Best times stay in this browser for each level.

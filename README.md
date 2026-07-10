# The Open Path

A tiny GBA-inspired platformer about Open Data Infrastructure.

The opening prototype takes place in **The Toll Garden**: a perfectly maintained
walled garden with fountains, clipped hedges, controlled routes, and no flowers.
The player can see a living meadow beyond the locked gate, but the data and the
tools inside the enclosure are not portable enough to reach it.

## Current playable slice

- Run with `A` / `D` or the arrow keys.
- Jump with `W`, the up arrow, or Space.
- Inspect the route station and discover why its data cannot leave.
- Recover an old open specification from the western fountain.
- Rewrite the route, open the eastern gate, and reach the meadow beyond it.

## Development

```sh
pnpm install
pnpm dev
```

The game renders at a 240x160 internal resolution and uses generated placeholder
art so the visual language can be changed before production assets are created.

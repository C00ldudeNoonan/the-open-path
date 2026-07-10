# The Open Path

A tiny GBA-inspired platformer campaign about Open Data Infrastructure.

The world map now holds five ODI chapters. Progress is saved locally, completed
chapters remain replayable, and unfinished future regions are visible as the
campaign's build targets.

The opening prototype takes place in **The Toll Garden**: a perfectly maintained
walled garden with fountains, clipped hedges, controlled routes, and no flowers.
The player can see a living meadow beyond the locked gate, but the data and the
tools inside the enclosure are not portable enough to reach it.

## Current playable slice

### Chapter 01: The Toll Garden

- Run with `A` / `D` or the arrow keys.
- Jump with `W`, the up arrow, or Space.
- Pause or resume with `P` or Escape.
- Restart the chapter with `R`.
- Inspect the route station and discover why its data cannot leave.
- Recover an old open specification from the western fountain.
- Rewrite the route, open the eastern gate, and reach the meadow beyond it.

### Chapter 02: Compute Foundry

- Equip the Fast Core and use `Shift` while jumping to cross the open-data span.
- Equip the Heavy Core and use `Shift` at the large-workload gate.
- Reach the output port without moving or copying the underlying dataset.

### Data encounters

- Five roaming encounters now populate the two playable chapters.
- Null Sprouts, Toll Hounds, Compute Gremlins, and Schema Wisps each have
  different armor, weaknesses, and multi-turn intent patterns.
- Use the arrow keys and `Enter` to choose Transform, Filter, Join, or Context
  Scan. Context Scan reveals a weakness and primes the next attack.
- Transform breaks armor, Filter guards the next hit, and Join spends two Focus
  to pierce armor. Focus returns during enemy turns.
- Press `Space` in the narrow center zone to improve an attack. The darker outer
  zone is a clean hit; the bright inner zone is a perfect hit.
- Enemy intent appears above the arena. Attacks open a second, faster timing bar
  for defense, while other intents can rebuild armor, charge a stronger attack,
  drain Focus, or shift the current weakness.
- Attack power increases slightly each time an enemy completes its full pattern,
  preventing indefinite defensive stalling.
- Press `Escape` from the move menu to retreat without removing the enemy.

### Exploration and hazards

- Each playable chapter now has a lower route and a chain of one-way upper
  platforms, making room for vertical exploration and alternate approaches.
- Find three optional relics in each chapter. Portable Seeds, Public Schemas,
  Open Table Shards, and other artifacts reveal a piece of the open data
  infrastructure vision when collected.
- Toll Garden adds Curated Thorns, Lock-in Briars, and a timed Inspection Beam.
- Compute Foundry adds timed Cold Start Vents, Compute Surges, and Egress Vents.
- Touching a hazard returns the courier to the most recent safe node without
  discarding relics or other level progress.

### Mapped future chapters

- Context Archive: metadata, lineage, semantics, and agent skills.
- Policy Gardens: portable governance and access controls.
- Gateway Tower: routing one interface across multiple engines.

## Development

```sh
pnpm install
pnpm dev
```

The game renders at a 240x160 internal resolution, scales only by whole-number
increments, and uses a generated 3x5 pixel font to keep every HUD label crisp.
The placeholder art is generated in code so the visual language can still be
changed before production assets are created.

For focused testing or a shareable chapter link, append `?chapter=garden` or
`?chapter=foundry` to the local game URL. The query parameter is consumed once,
so returning to the campaign map does not relaunch the chapter.

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FOUNDRY_RELICS,
  GARDEN_RELICS,
  RELICS,
} from "../src/game/exploration/relicData.ts";

test("each playable chapter has a complete three-relic discovery set", () => {
  assert.equal(GARDEN_RELICS.length, 3);
  assert.equal(FOUNDRY_RELICS.length, 3);
  assert.equal(new Set([...GARDEN_RELICS, ...FOUNDRY_RELICS]).size, 6);
});

test("every relic teaches a distinct open infrastructure idea", () => {
  const relics = Object.values(RELICS);
  assert.equal(relics.length, 6);
  assert.equal(new Set(relics.map((relic) => relic.name)).size, relics.length);
  assert.equal(new Set(relics.map((relic) => relic.insight)).size, relics.length);
  for (const relic of relics) {
    assert.ok(relic.insight.length > 20);
  }
});

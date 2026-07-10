import assert from "node:assert/strict";
import { test } from "node:test";
import { ENEMIES, MOVES, getMove } from "../src/game/combat/combatData.ts";
import {
  applyArmor,
  scoreAttackTiming,
  scoreDefenseTiming,
} from "../src/game/combat/combatRules.ts";

test("the battle menu exposes four distinct tactical moves", () => {
  assert.deepEqual(
    MOVES.map((move) => move.id),
    ["transform", "filter", "join", "scan"],
  );
  assert.equal(getMove("filter").guardStrength, 4);
  assert.equal(getMove("join").focusCost, 2);
  assert.equal(getMove("join").armorPierce, 2);
  assert.equal(getMove("transform").armorBreak, 2);
  assert.equal(getMove("scan").power, 0);
});

test("every enemy has armor, a damaging weakness, and a readable pattern", () => {
  const enemies = Object.values(ENEMIES);
  assert.equal(enemies.length, 4);
  for (const enemy of enemies) {
    assert.ok(enemy.hp >= 18);
    assert.ok(enemy.armor >= 2);
    assert.ok(getMove(enemy.weakness).power > 0);
    assert.ok(enemy.pattern.length >= 3);
    assert.ok(enemy.pattern.some((action) => action.kind === "attack"));
    assert.ok(enemy.pattern.some((action) => action.kind !== "attack"));
    assert.ok(enemy.pattern.every((action) => action.name.length > 0));
  }
});

test("enemy archetypes create meaningfully different encounters", () => {
  const signatures = Object.values(ENEMIES).map(
    (enemy) =>
      `${enemy.hp}:${enemy.armor}:${enemy.weakness}:${enemy.pattern.map((action) => action.kind).join("-")}`,
  );
  assert.equal(new Set(signatures).size, signatures.length);
});

test("attack and defense timing reward much narrower windows", () => {
  assert.deepEqual(scoreAttackTiming(4), { name: "PERFECT", value: 2 });
  assert.deepEqual(scoreAttackTiming(14), { name: "CLEAN", value: 1 });
  assert.deepEqual(scoreAttackTiming(15), { name: "ROUGH", value: 0 });
  assert.deepEqual(scoreDefenseTiming(5), { name: "PERFECT", value: 5 });
  assert.deepEqual(scoreDefenseTiming(16), { name: "CLEAN", value: 2 });
  assert.deepEqual(scoreDefenseTiming(17), { name: "ROUGH", value: 0 });
});

test("armor can absorb, be pierced, and be broken", () => {
  assert.deepEqual(applyArmor(7, 4), {
    damage: 3,
    armor: 0,
    absorbed: 4,
    broken: 0,
  });
  assert.deepEqual(applyArmor(6, 4, 2), {
    damage: 4,
    armor: 2,
    absorbed: 2,
    broken: 0,
  });
  assert.deepEqual(applyArmor(1, 4, 0, 2), {
    damage: 0,
    armor: 1,
    absorbed: 1,
    broken: 2,
  });
});

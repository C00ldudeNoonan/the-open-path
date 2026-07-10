export type MoveId = "transform" | "filter" | "join" | "scan";
export type DamagingMoveId = Exclude<MoveId, "scan">;
export type EnemyActionKind = "attack" | "guard" | "charge" | "shift";

export type EnemyId =
  | "null-sprout"
  | "toll-hound"
  | "compute-gremlin"
  | "schema-wisp";

export interface MoveDefinition {
  id: MoveId;
  name: string;
  power: number;
  focusCost: number;
  description: string;
  guardStrength?: number;
  armorBreak?: number;
  armorPierce?: number;
  focusGain?: number;
}

export interface EnemyAction {
  kind: EnemyActionKind;
  name: string;
  power?: number;
  armor?: number;
  focusDrain?: number;
}

export interface EnemyDefinition {
  id: EnemyId;
  name: string;
  hp: number;
  armor: number;
  weakness: DamagingMoveId;
  weaknessCycle: readonly DamagingMoveId[];
  pattern: readonly EnemyAction[];
  intro: string;
}

export interface BattleResult {
  enemyKey: string;
  outcome: "win" | "retreat";
}

export const MOVES: readonly MoveDefinition[] = [
  {
    id: "transform",
    name: "TRANSFORM",
    power: 3,
    focusCost: 0,
    description: "POWER 3. BREAK 2 ARMOR.",
    armorBreak: 2,
  },
  {
    id: "filter",
    name: "FILTER",
    power: 1,
    focusCost: 0,
    description: "POWER 1. GUARD 4 NEXT HIT.",
    guardStrength: 4,
  },
  {
    id: "join",
    name: "JOIN",
    power: 6,
    focusCost: 2,
    description: "POWER 6. PIERCE 2. COST 2 FOCUS.",
    armorPierce: 2,
  },
  {
    id: "scan",
    name: "CONTEXT SCAN",
    power: 0,
    focusCost: 0,
    description: "REVEAL WEAKNESS. PRIME +3. FOCUS +1.",
    focusGain: 1,
  },
] as const;

export const ENEMIES: Record<EnemyId, EnemyDefinition> = {
  "null-sprout": {
    id: "null-sprout",
    name: "NULL SPROUT",
    hp: 18,
    armor: 2,
    weakness: "filter",
    weaknessCycle: ["filter"],
    pattern: [
      { kind: "attack", name: "MISSING VALUE", power: 4 },
      { kind: "guard", name: "ROOT LOCK", armor: 2 },
      { kind: "attack", name: "NULL BLOOM", power: 6 },
    ],
    intro: "A BLANK ROOT BLOCKS THE ROUTE.",
  },
  "toll-hound": {
    id: "toll-hound",
    name: "TOLL HOUND",
    hp: 30,
    armor: 4,
    weakness: "join",
    weaknessCycle: ["join"],
    pattern: [
      { kind: "attack", name: "LICENSE CHECK", power: 5 },
      { kind: "guard", name: "PAYWALL", armor: 3 },
      { kind: "charge", name: "TOLL METER", power: 3 },
      { kind: "attack", name: "FORCED RENEWAL", power: 8 },
    ],
    intro: "IT SMELLS AN UNAPPROVED CONNECTION.",
  },
  "compute-gremlin": {
    id: "compute-gremlin",
    name: "COMPUTE GREMLIN",
    hp: 26,
    armor: 3,
    weakness: "transform",
    weaknessCycle: ["transform"],
    pattern: [
      { kind: "attack", name: "COLD START", power: 5 },
      { kind: "charge", name: "OVERCLOCK", power: 3 },
      { kind: "attack", name: "COMPUTE SPIKE", power: 7 },
      { kind: "attack", name: "RESOURCE LEAK", power: 4, focusDrain: 1 },
    ],
    intro: "IT IS EATING UNUSED CAPACITY.",
  },
  "schema-wisp": {
    id: "schema-wisp",
    name: "SCHEMA WISP",
    hp: 28,
    armor: 3,
    weakness: "filter",
    weaknessCycle: ["filter", "transform", "join"],
    pattern: [
      { kind: "attack", name: "TYPE DRIFT", power: 5 },
      { kind: "shift", name: "SCHEMA EVOLUTION", armor: 2 },
      { kind: "attack", name: "INCOMPATIBLE CAST", power: 7 },
      { kind: "attack", name: "COLUMN LOSS", power: 6, focusDrain: 1 },
    ],
    intro: "ITS COLUMNS WILL NOT HOLD STILL.",
  },
};

export function getMove(id: MoveId): MoveDefinition {
  const move = MOVES.find((candidate) => candidate.id === id);
  if (!move) {
    throw new Error(`Unknown move: ${id}`);
  }
  return move;
}

export type RelicId =
  | "portable-seed"
  | "public-schema"
  | "lineage-petal"
  | "open-table-shard"
  | "engine-manifest"
  | "gateway-token";

export interface RelicDefinition {
  id: RelicId;
  name: string;
  insight: string;
  color: number;
}

export const RELICS: Record<RelicId, RelicDefinition> = {
  "portable-seed": {
    id: "portable-seed",
    name: "PORTABLE SEED",
    insight: "OPEN FORMATS LET IDEAS ROOT ANYWHERE.",
    color: 0xffc857,
  },
  "public-schema": {
    id: "public-schema",
    name: "PUBLIC SCHEMA",
    insight: "SHARED STRUCTURE MAKES A COMMON PATH.",
    color: 0x66c4bc,
  },
  "lineage-petal": {
    id: "lineage-petal",
    name: "LINEAGE PETAL",
    insight: "CONTEXT PRESERVES WHERE DATA CAME FROM.",
    color: 0xf56f91,
  },
  "open-table-shard": {
    id: "open-table-shard",
    name: "OPEN TABLE SHARD",
    insight: "DATA CAN OUTLIVE ANY ONE ENGINE.",
    color: 0x6f8df5,
  },
  "engine-manifest": {
    id: "engine-manifest",
    name: "ENGINE MANIFEST",
    insight: "COMPUTE CAN CHANGE WITHOUT MOVING DATA.",
    color: 0x66c4bc,
  },
  "gateway-token": {
    id: "gateway-token",
    name: "GATEWAY TOKEN",
    insight: "ONE ENTRY POINT CAN ROUTE MANY ENGINES.",
    color: 0xffc857,
  },
};

export const GARDEN_RELICS: readonly RelicId[] = [
  "portable-seed",
  "public-schema",
  "lineage-petal",
];

export const FOUNDRY_RELICS: readonly RelicId[] = [
  "open-table-shard",
  "engine-manifest",
  "gateway-token",
];

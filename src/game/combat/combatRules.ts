export interface TimingResult {
  name: "PERFECT" | "CLEAN" | "ROUGH";
  value: number;
}

export interface ArmorResult {
  damage: number;
  armor: number;
  absorbed: number;
  broken: number;
}

export const ATTACK_TIMING_DURATION = 1250;
export const DEFENSE_TIMING_DURATION = 900;

export function scoreAttackTiming(distance: number): TimingResult {
  if (distance <= 4) {
    return { name: "PERFECT", value: 2 };
  }
  if (distance <= 14) {
    return { name: "CLEAN", value: 1 };
  }
  return { name: "ROUGH", value: 0 };
}

export function scoreDefenseTiming(distance: number): TimingResult {
  if (distance <= 5) {
    return { name: "PERFECT", value: 5 };
  }
  if (distance <= 16) {
    return { name: "CLEAN", value: 2 };
  }
  return { name: "ROUGH", value: 0 };
}

export function applyArmor(
  rawDamage: number,
  armor: number,
  armorPierce = 0,
  armorBreak = 0,
): ArmorResult {
  const blockableArmor = Math.max(0, armor - armorPierce);
  const absorbed = Math.min(rawDamage, blockableArmor);
  let remainingArmor = armor - absorbed;
  const broken = Math.min(remainingArmor, armorBreak);
  remainingArmor -= broken;
  return {
    damage: rawDamage - absorbed,
    armor: remainingArmor,
    absorbed,
    broken,
  };
}

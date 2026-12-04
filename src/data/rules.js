export const RULES = Object.freeze({
  initialPoints: 500,
  health: 100,
  recoveryDelay: 5,
  recoveryPerSecond: 14,
  impactPoints: 10,
  maxImpactPointsPerEnemy: 40,
  elimination: 70,
  headElimination: 100,
  intermission: 3,
  inventorySlots: 2,
  maxZombies: 20, // Includes enemies falling after a kill.
  boxPrice: 950,
  boxReveal: 1.25,
  boxClaimTime: 22,
  boxCooldown: 5,
  upgradePrice: 3250,
  spawnDistance: 7.5,
  attackRange: 1.32,
  attackWindup: .44,
  attackRecovery: .8,
  dropChance: .16,
  dropPity: 6,
  dropLifetime: 17,
  bonusDuration: 19,
  playerRadius: .34,
  zombieRadius: .30
});

export const DIFFICULTIES = Object.freeze({
  relaxed: { label: 'Tranquila', damage: 16, interval: 1.2, startCount: 5, health: .9 },
  normal: { label: 'Normal', damage: 21, interval: 1, startCount: 6, health: 1 },
  hard: { label: 'Intensa', damage: 27, interval: .84, startCount: 7, health: 1.12 }
});

export function waveRules(round, difficulty = 'normal') {
  const preset = DIFFICULTIES[difficulty];
  return {
    count: Math.min(42, preset.startCount + (round - 1) * 3),
    maxAlive: Math.min(16, 5 + round * 2),
    hp: Math.round(Math.min(340, 68 + (round - 1) * 14) * preset.health),
    speed: Math.min(3.05, 1.38 + (round - 1) * .135),
    damage: preset.damage + Math.min(10, Math.floor((round - 1) / 3) * 2),
    interval: Math.max(.36, 1.02 - (round - 1) * .052) * preset.interval,
    bonus: 50 + Math.min(150, round * 15)
  };
}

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

export const PERKS = Object.freeze({
  vigor: { name: 'Vigor', effect: '+60 de salud máxima', price: 1800, color: '#dd6257', symbol: '✚' },
  pulso: { name: 'Pulso', effect: 'Recarga un 33 % más corta', price: 1500, color: '#e9ae51', symbol: '»' },
  brisa: { name: 'Brisa', effect: 'Corre un 18 % más rápido', price: 1200, color: '#56b7a0', symbol: '≋' },
  retorno: { name: 'Retorno', effect: 'Te levanta una vez al caer', price: 2000, color: '#71ace1', symbol: '↺' }
});

export const BARRICADE_RULES = Object.freeze({ capacity: 4, repairTime: .63, breakTime: .96, payout: 10, paidPerWave: 6 });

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

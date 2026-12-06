import { BARRICADE_RULES, DIFFICULTIES, PERKS, RULES } from '../data/rules.js';
import { WEAPON_BY_ID, createWeapon } from '../data/weapons.js';
import { GATES } from './arena.js';
import { Session } from './session.js';

const integer = (number, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(number) && number >= 0 && number <= max;

export function waveCheckpoint(game) {
  if (game.over || game.intermission <= 0) return null;
  // A roll already paid for retains its value when returning at the next wave.
  const refund = ['rolling', 'prize'].includes(game.box.state) ? RULES.boxPrice : 0;
  return {
    version: 1, round: game.round + 1, difficulty: game.difficulty, score: game.score, kills: game.kills,
    points: game.points + refund, health: Math.ceil(game.health), rescues: game.rescues,
    perks: [...game.perks], boards: game.barricade.boards, equipped: game.equipped,
    gates: GATES.filter(gate => game.gates[gate.id].paid).map(gate => gate.id),
    weapons: game.weapons.map(({ spec, mag, reserve, upgraded }) => ({ id: spec.id, mag, reserve, upgraded })),
    bonusSeconds: Math.ceil(Math.max(0, game.bonusUntil - game.time))
  };
}

export function validCheckpoint(save) {
  if (!save || save.version !== 1 || !Object.hasOwn(DIFFICULTIES, save.difficulty) ||
      !integer(save.round) || save.round < 2 || !integer(save.equipped, 1) ||
      !integer(save.boards, BARRICADE_RULES.capacity) || !integer(save.health, 160) || !save.health ||
      !integer(save.bonusSeconds, RULES.bonusDuration) ||
      !['score', 'kills', 'points', 'rescues'].every(key => integer(save[key]))) return false;
  if (!Array.isArray(save.weapons) || !save.weapons.length || save.weapons.length > RULES.inventorySlots ||
      save.equipped >= save.weapons.length || !Array.isArray(save.gates) || !Array.isArray(save.perks) ||
      !save.gates.every(id => GATES.some(gate => gate.id === id)) || !save.perks.every(id => Object.hasOwn(PERKS, id))) return false;
  if (!save.weapons.every(weapon => {
    if (!weapon || !Object.hasOwn(WEAPON_BY_ID, weapon.id) || typeof weapon.upgraded !== 'boolean') return false;
    const stats = weapon.upgraded ? WEAPON_BY_ID[weapon.id].upgrade : WEAPON_BY_ID[weapon.id];
    return integer(weapon.mag, stats.magSize) && integer(weapon.reserve, stats.reserveSize);
  })) return false;
  return new Set(save.weapons.map(weapon => weapon.id)).size === save.weapons.length;
}

export function resumeCheckpoint(save, random = Math.random) {
  if (!validCheckpoint(save)) return null;
  const game = new Session(save.difficulty, random);
  for (const key of ['points', 'score', 'kills', 'rescues', 'equipped']) game[key] = save[key];
  game.weapons = save.weapons.map(({ id, mag, reserve, upgraded }) => Object.assign(createWeapon(id), { mag, reserve, upgraded }));
  game.perks = new Set(save.perks);
  game.health = Math.min(game.maxHealth, save.health);
  game.bonusUntil = save.bonusSeconds;
  for (const id of save.gates) Object.assign(game.gates[id], { paid: true });
  game.updateGates(1);
  game.setBoards(save.boards);
  game.events.length = 0;
  game.round = save.round - 1;
  game.startRound();
  return game;
}

import { BARRICADE_RULES, RULES } from '../data/rules.js';
import { SPAWNS, WINDOW, WINDOW_SPAWN, blocked, clearSight, clearWalk, inLava, moveInArena } from '../gameplay/arena.js';

export const PHASE = Object.freeze({
  spawning: 'Aparecer',
  chase: 'Perseguir',
  detour: 'Rodear',
  windup: 'Preparar golpe',
  recovery: 'Recuperarse',
  stagger: 'Aturdido',
  breach: 'Romper tablón',
  dying: 'Caer'
});

const SPAWN_TIME = .58;
const DEATH_TIME = .61;
const BODY_RADIUS = RULES.zombieRadius;

export function resetEnemy(enemy, x, z, round, wave, player, random) {
  const variant = Math.floor(random() * 3);
  const heavy = round >= 4 && variant === 1, runner = round >= 3 && variant === 2;
  Object.assign(enemy, {
    x, z, previousX: x, previousZ: z, heading: Math.atan2(player.x - x, player.z - z),
    hp: Math.round(wave.hp * (heavy ? 1.25 : runner ? .88 : 1)),
    damage: wave.damage + (heavy ? 3 : 0),
    speed: wave.speed * (.91 + .19 * random()) * (heavy ? .87 : runner ? 1.2 : 1),
    atWindow: false,
    state: 'spawning', remaining: SPAWN_TIME, duration: SPAWN_TIME,
    burn: 0, staggerDelay: 0, reward: 0, walk: 0, stride: random() * Math.PI * 2,
    pathTime: 0, targetX: x, targetZ: z, stopped: 0, avoidSide: random() < .5 ? -1 : 1,
    voiceDelay: 1.8 + random() * 5, variant, round
  });
}

export function switchPhase(enemy, state, duration = 0) {
  enemy.state = state;
  enemy.remaining = enemy.duration = duration;
}

export function fall(enemy) {
  switchPhase(enemy, 'dying', DEATH_TIME);
  enemy.walk = 0;
}

export function enemyHeight(enemy) {
  return enemy.state === 'spawning' ? -.64 * (enemy.remaining / SPAWN_TIME) : 0;
}

export function chooseSpawn(game, tolerateVisible) {
  const p = game.player;
  const forwardX = -Math.sin(p.yaw), forwardZ = -Math.cos(p.yaw);
  let best, bestScore = -Infinity;
  for (const spot of SPAWNS) {
    const [x, z] = spot;
    const dx = x - p.x, dz = z - p.z;
    const distance = Math.hypot(dx, dz);
    if (distance < RULES.spawnDistance || blocked(game.arena, x, z, .44) ||
        !game.flow.canReach(x, z) || game.enemies.some(enemy => Math.hypot(x - enemy.x, z - enemy.z) < 1.7)) continue;
    const inFront = (dx * forwardX + dz * forwardZ) / distance > .34;
    const visible = inFront && clearSight(game.arena, p.x, p.y, p.z, x, 1.18, z);
    if (visible && (!tolerateVisible || distance < 13)) continue;
    const windowWave = spot === WINDOW_SPAWN && game.barricade.boards && (game.pending % 4 === 1);
    const score = (visible ? -30 : 0) + (windowWave ? 6 : 0) - Math.abs(distance - 13) * .35 + game.random() * 4;
    if (score > bestScore) { best = spot; bestScore = score; }
  }
  return best;
}

function pursue(game, enemy, dt, distance, dx, dz, braking) {
  const p = game.player;
  enemy.pathTime -= dt;
  if (enemy.pathTime <= 0) {
    enemy.pathTime = .16 + (enemy.id % 5) * .024;
    if (clearWalk(game.arena, enemy.x, enemy.z, p.x, p.z, BODY_RADIUS + .015)) {
      enemy.targetX = p.x;
      enemy.targetZ = p.z;
      enemy.state = 'chase';
    } else {
      const waypoint = game.flow.waypoint(enemy.x, enemy.z);
      enemy.targetX = waypoint >= 0 ? game.flow.x(waypoint) : p.x;
      enemy.targetZ = waypoint >= 0 ? game.flow.z(waypoint) : p.z;
      enemy.state = 'detour';
    }
  } else if (enemy.state === 'chase') {
    enemy.targetX = p.x;
    enemy.targetZ = p.z;
  }

  const tx = enemy.targetX - enemy.x, tz = enemy.targetZ - enemy.z;
  const length = Math.hypot(tx, tz) || 1;
  let moveX = tx / length, moveZ = tz / length;
  // Spread into a loose arc near the player and make room for living neighbors.
  if (braking) {
    moveX = (dz / distance) * enemy.avoidSide;
    moveZ = (-dx / distance) * enemy.avoidSide;
  }
  for (const other of game.enemies) {
    if (other === enemy || other.state === 'dying') continue;
    const ox = enemy.x - other.x, oz = enemy.z - other.z;
    const separation = ox * ox + oz * oz;
    if (separation > .76 ** 2) continue;
    const d = Math.sqrt(separation) || .01;
    const push = (1 - d / .76) * .96;
    moveX += separation > 0 ? ox * push / d : enemy.avoidSide * .4;
    moveZ += oz * push / d;
  }
  const norm = Math.hypot(moveX, moveZ) || 1;
  const step = dt * enemy.speed * (braking ? .28 : 1);
  const x = enemy.x, z = enemy.z;
  moveInArena(game.arena, enemy, moveX * step / norm, moveZ * step / norm, BODY_RADIUS);
  let moved = Math.hypot(enemy.x - x, enemy.z - z);
  enemy.stopped = moved < step * .18 ? enemy.stopped + dt : Math.max(0, enemy.stopped - dt * 2);
  if (enemy.stopped > .28) {
    enemy.pathTime = 0;
    moveInArena(game.arena, enemy, -moveZ * step * enemy.avoidSide / norm,
      moveX * step * enemy.avoidSide / norm, BODY_RADIUS);
    moved = Math.hypot(enemy.x - x, enemy.z - z);
    if (enemy.stopped > .65) {
      enemy.avoidSide *= -1;
      enemy.stopped = 0;
    }
  }
  if (moved > .001) enemy.stride += moved * 5.35;
  enemy.walk += (Math.min(1, moved / (dt * enemy.speed)) - enemy.walk) * Math.min(1, dt * 12);
  const heading = braking || distance < 1.6 ? Math.atan2(dx, dz) : Math.atan2(enemy.x - x, enemy.z - z);
  if (braking || distance < 1.6 || moved > .001) turn(enemy, heading, dt);
}

function turn(enemy, heading, dt) {
  const delta = heading - enemy.heading;
  enemy.heading += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 13);
}

export function stepHorde(game, dt) {
  const p = game.player;
  let windups = 0;
  for (const enemy of game.enemies) if (enemy.state === 'windup') windups++;
  for (let index = game.enemies.length - 1; index >= 0; index--) {
    const enemy = game.enemies[index];
    enemy.previousX = enemy.x;
    enemy.previousZ = enemy.z;
    enemy.remaining = Math.max(0, enemy.remaining - dt);
    if (enemy.state === 'dying') {
      if (enemy.remaining === 0) {
        game.enemies.splice(index, 1);
        game.enemyPool.push(enemy);
      }
      continue;
    }
    enemy.burn = inLava(enemy.x, enemy.z) ? 5 : Math.max(0, enemy.burn - dt);
    enemy.staggerDelay = Math.max(0, enemy.staggerDelay - dt);
    const dx = p.x - enemy.x, dz = p.z - enemy.z;
    const distance = Math.hypot(dx, dz) || .001;
    if (enemy.atWindow && enemy.state !== 'spawning' && enemy.state !== 'stagger') {
      if (game.barricade.boards > 0 && enemy.x < WINDOW.x) {
        turn(enemy, Math.PI / 2, dt);
        if (enemy.state !== 'breach') switchPhase(enemy, 'breach', BARRICADE_RULES.breakTime);
        else if (!enemy.remaining) {
          game.setBoards(game.barricade.boards - 1);
          game.emit('boardBreak', WINDOW);
          switchPhase(enemy, 'breach', BARRICADE_RULES.breakTime);
        }
        continue;
      }
      enemy.atWindow = false;
      switchPhase(enemy, 'chase');
      enemy.pathTime = 0;
    }
    if (enemy.state === 'spawning' || enemy.state === 'recovery' || enemy.state === 'stagger') {
      enemy.walk *= Math.max(0, 1 - dt * 14);
      turn(enemy, Math.atan2(dx, dz), dt);
      if (enemy.remaining > 0) continue;
      switchPhase(enemy, 'chase');
      enemy.pathTime = 0;
    }
    if (enemy.state === 'windup') {
      enemy.walk *= Math.max(0, 1 - dt * 18);
      turn(enemy, Math.atan2(dx, dz), dt);
      if (enemy.remaining > 0) continue;
      windups--;
      if (distance < RULES.attackRange && p.jump < .5 &&
          clearSight(game.arena, enemy.x, 1.01, enemy.z, p.x, p.y - .4, p.z)) {
        game.damage(enemy.damage, 'zombie');
        if (game.over) return;
      }
      switchPhase(enemy, 'recovery', RULES.attackRecovery);
      continue;
    }
    if (distance < RULES.attackRange - .14 && windups < 2 &&
        clearSight(game.arena, enemy.x, 1.01, enemy.z, p.x, p.y - .4, p.z)) {
      switchPhase(enemy, 'windup', RULES.attackWindup);
      game.emit('warning', { x: enemy.x, z: enemy.z, variant: enemy.variant });
      windups++;
      continue;
    }
    pursue(game, enemy, dt, distance, dx, dz, distance < 1.14);
    enemy.voiceDelay -= dt;
    if (enemy.voiceDelay <= 0) {
      enemy.voiceDelay = 4 + game.random() * 5;
      if (distance < 10) game.emit('groan', { x: enemy.x, z: enemy.z, variant: enemy.variant });
    }
  }
}

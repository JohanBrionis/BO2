import assert from 'node:assert/strict';
import test from 'node:test';
import { RULES, waveRules } from '../../src/data/rules.js';
import { WEAPONS, createWeapon, weaponStats } from '../../src/data/weapons.js';
import { GATES, SPAWNS, blocked, clearSight, inLava } from '../../src/gameplay/arena.js';
import { Session } from '../../src/gameplay/session.js';
import { chooseSpawn, resetEnemy, switchPhase } from '../../src/ai/horde.js';
import { FrameBudget } from '../../src/render/quality.js';

const STEP = 1 / 60;
const idle = { forward: 0, side: 0, sprint: false, jump: false, aim: false, crouch: false, pressed: false, trigger: false };
const match = (difficulty = 'normal', draw = .5) => new Session(difficulty, () => draw);

function advance(game, seconds, input = idle) {
  for (let i = 0; i < Math.ceil(seconds / STEP); i++) game.step(STEP, input);
}

function awake(game, x, z) {
  const enemy = game.enemyPool.pop();
  resetEnemy(enemy, x, z, game.round, game.wave, game.player, game.random);
  switchPhase(enemy, 'chase');
  game.enemies.push(enemy);
  return enemy;
}

function approach(game, x, z, yaw = 0) {
  Object.assign(game.player, { x, z, yaw, pitch: 0, vx: 0, vz: 0 });
}

test('catalog contains 38 eligible weapons in the seven required families', () => {
  assert.equal(WEAPONS.length, 38);
  assert.equal(new Set(WEAPONS.map(gun => gun.id)).size, 38);
  const families = {};
  for (const gun of WEAPONS) {
    families[gun.type] = (families[gun.type] ?? 0) + 1;
    assert.ok(gun.boxWeight > 0 && gun.damage > 0 && gun.magSize > 0);
    assert.ok(gun.upgrade.damage > gun.damage);
    assert.ok(gun.model && gun.audio && gun.icon && gun.animation);
    assert.equal(createWeapon(gun.id).reserve, gun.reserveSize);
  }
  assert.deepEqual(families, { compact: 8, smg: 6, rifle: 8, shotgun: 5, lmg: 5, precision: 3, special: 3 });
});

test('forward follows yaw and does not move through solid walls', () => {
  const game = match();
  advance(game, .25, { ...idle, forward: 1 });
  assert.ok(game.player.z < 11.1);
  assert.equal(game.player.x, 0);
  approach(game, 0, 11.8, -Math.PI / 2);
  advance(game, .25, { ...idle, forward: 1 });
  assert.ok(game.player.x > .7);
  approach(game, 5.1, -.85);
  advance(game, .62, { ...idle, forward: 1 });
  assert.ok(game.player.z > -1.5);
});

test('zombies telegraph the strike and cannot hit through a wall or after retreat', () => {
  const game = match();
  game.spawnLeft = 50;
  approach(game, 3, 12);
  const enemy = awake(game, 3, 10.95);
  game.step(STEP, idle);
  assert.equal(enemy.state, 'windup');
  assert.equal(game.health, 100);
  advance(game, .2);
  assert.equal(game.health, 100);
  approach(game, 3, 14);
  advance(game, .3);
  assert.equal(game.health, 100);
  approach(game, 4.9, -1.43);
  Object.assign(enemy, { x: 4.9, z: -2.56 });
  switchPhase(enemy, 'windup', .02);
  advance(game, .04);
  assert.equal(game.health, 100);
  assert.equal(clearSight(game.arena, 4.9, 1.02, -2.56, 4.9, 1.4, -1.43), false);
});

test('shots check line of sight and grant impact and elimination only once', () => {
  const game = match();
  game.spawnLeft = 40;
  approach(game, 5, -1.42);
  const hidden = awake(game, 5, -2.9);
  game.fire();
  assert.equal(hidden.hp, 68);
  assert.equal(game.points, 500);
  game.fireLeft = 0;
  approach(game, 0, 12);
  const enemy = awake(game, 0, 9.8);
  game.fire();
  assert.equal(enemy.state, 'dying');
  assert.equal(game.kills, 1);
  assert.equal(game.points, 500 + RULES.headElimination + RULES.impactPoints);
  game.kill(enemy, true);
  assert.equal(game.kills, 1);
});

test('spawns honor distance, are reachable and pool enemies after their fall', () => {
  const game = match();
  game.flow.update(game.player.x, game.player.z);
  assert.ok(SPAWNS.every(spot => game.flow.canReach(...spot)));
  const [x, z] = chooseSpawn(game, false);
  assert.ok(Math.hypot(x - game.player.x, z - game.player.z) >= RULES.spawnDistance);
  assert.ok(!blocked(game.arena, x, z, .44));
  advance(game, 1.3);
  assert.equal(game.enemies.length, 1);
  const enemy = game.enemies[0];
  assert.ok(game.enemies.length + game.enemyPool.length === RULES.maxZombies);
  game.kill(enemy, true);
  advance(game, .68);
  assert.ok(game.enemyPool.includes(enemy));
});

test('horde finds a route into the hall around the locked gates', () => {
  const game = match();
  game.spawnLeft = 60;
  approach(game, -6, -6.75);
  const enemy = awake(game, -13.87, -4.35);
  advance(game, 28);
  assert.ok(game.health < 100);
  assert.ok(enemy.x > -9.5 && enemy.z < -2.4);
});

test('an intermission follows the last kill and difficulty advances the wave budget', () => {
  const game = match();
  game.pending = 0;
  game.kill(awake(game, 3, 11.3), false);
  advance(game, .12);
  assert.ok(game.intermission > 2.8);
  assert.equal(game.round, 1);
  advance(game, 3.1);
  assert.equal(game.round, 2);
  assert.equal(game.pending, 9);
  assert.ok(waveRules(18, 'hard').hp > waveRules(1, 'normal').hp);
  assert.ok(waveRules(100, 'hard').maxAlive < RULES.maxZombies);
});

test('doors lift, debit once and expose the same route to navigation and shots', () => {
  const game = match();
  const gate = GATES[0];
  approach(game, gate.x - 1.38, gate.z, -Math.PI / 2);
  assert.equal(game.closestStation().id, gate.id);
  assert.ok(blocked(game.arena, gate.x, gate.z, .3));
  game.interact();
  game.interact();
  assert.equal(game.points, 500 - gate.price);
  assert.ok(game.gates[gate.id].paid);
  advance(game, .7);
  assert.equal(game.gates[gate.id].lift, 1);
  assert.equal(blocked(game.arena, gate.x, gate.z, .3), false);
  assert.ok(clearSight(game.arena, gate.x - 1.4, 1.6, gate.z, gate.x + 1.2, 1.6, gate.z));
});

test('purchases and upgrades keep inventory bounded and refill capped', () => {
  const game = match();
  game.points = 8000;
  approach(game, -8.15, 6.56);
  game.interact();
  assert.equal(game.weapon.spec.id, 'paso');
  const before = game.points;
  game.interact();
  assert.equal(game.points, before);
  game.weapon.reserve = 0;
  game.interact();
  assert.equal(game.points, before - 250);
  assert.equal(game.weapon.reserve, 64);
  approach(game, -8.25, -8.2);
  game.interact();
  assert.equal(game.weapon.upgraded, true);
  assert.equal(game.weapon.mag, weaponStats(game.weapon).magSize);
  approach(game, 7.35, .37);
  game.interact();
  assert.equal(game.weapon.spec.id, 'dupla');
  assert.equal(game.weapons.length, 2);
});

test('supply charges once, appears on time, can be collected and expires with refund', () => {
  const game = match();
  game.points = 2300;
  approach(game, 5.72, -6.21);
  game.interact();
  game.interact();
  assert.equal(game.box.state, 'rolling');
  assert.equal(game.points, 2300 - RULES.boxPrice);
  advance(game, 1.32);
  const prize = game.box.prize;
  assert.ok(prize.id !== 'ferro');
  game.interact();
  assert.equal(game.weapon.spec.id, prize.id);
  assert.equal(game.box.state, 'cooldown');
  assert.equal(game.points, 2300 - RULES.boxPrice);
  advance(game, 5.2);
  game.interact();
  game.updateBox(RULES.boxReveal + .03);
  game.updateBox(RULES.boxClaimTime + .03);
  assert.equal(game.points, 2300 - RULES.boxPrice);
});

test('lava grows more dangerous, stops on exit and does not advance outside step', () => {
  const game = match();
  assert.ok(inLava(0, 4.8));
  approach(game, 0, 4.8);
  advance(game, .04);
  const first = 100 - game.health;
  advance(game, .68);
  assert.ok(100 - first - game.health > first);
  approach(game, 3.4, 4.8);
  const remaining = game.health;
  advance(game, .35);
  assert.equal(game.health, remaining);
  assert.equal(game.inLava, false);
});

test('drop refills reserves, and bonus doubles combat points only during its timer', () => {
  const game = match();
  game.spawnLeft = 60;
  game.weapon.reserve = 2;
  game.dropCount = RULES.dropPity - 1;
  game.kill(awake(game, 0, 11.4), false);
  assert.equal(game.drop.kind, 'ammo');
  advance(game, .02);
  assert.equal(game.weapon.reserve, 24);
  assert.equal(game.drop, null);
  game.drop = { kind: 'bonus', x: 0, z: 11.4, until: 15 };
  advance(game, .02);
  const from = game.points;
  game.reward(50, true);
  game.reward(50);
  assert.equal(game.points - from, 150);
  assert.ok(game.bonusUntil > game.time);
});

test('quality reduces pixel load without changing gameplay and manual low caps huge screens', () => {
  const budget = new FrameBudget(true);
  const initial = budget.scale(840, 390, 3);
  budget.frame(0);
  for (let t = 55; t <= 3300; t += 55) budget.frame(t);
  assert.ok(budget.scale(840, 390, 3) < initial);
  budget.configure('low');
  assert.ok(Math.ceil((budget.scale(3840, 2160, 2) ** 2) * 3840 * 2160) <= 195001);
});

test('all drink machines are reachable, charge once and apply their advertised effects', async () => {
  const { STATIONS } = await import('../../src/gameplay/arena.js');
  const game = match();
  game.points = 9000;
  game.spawnLeft = 80;
  for (const station of STATIONS.filter(item => item.kind === 'perk')) {
    approach(game, station.x, station.z + 1.45);
    assert.equal(game.closestStation()?.id, station.id);
    const before = game.points;
    game.interact();
    game.interact();
    assert.equal(game.points, before - station.price);
    assert.ok(game.perks.has(station.perkId));
    advance(game, .9);
    game.interact();
    assert.equal(game.points, before - station.price);
  }
  assert.equal(game.maxHealth, 160);
  game.weapon.mag--;
  game.reload();
  assert.equal(game.reloadDuration, game.weapon.spec.reload * .67);
  advance(game, 1);
  approach(game, 1.1, 12);
  advance(game, .55, { ...idle, forward: 1, sprint: true });
  assert.ok(game.player.moving > 7.3);
  game.damage(999, 'lava');
  assert.equal(game.rescues, 1);
  assert.equal(game.perks.size, 0);
  assert.equal(game.health, 100);
  game.damage(999, 'lava');
  assert.equal(game.over, false);
  advance(game, 3.1);
  game.damage(999, 'lava');
  assert.equal(game.over, true);
});

test('an enemy breaks the four planks and the player can rebuild the passage with bounded rewards', async () => {
  const { WINDOW, WINDOW_SPAWN } = await import('../../src/gameplay/arena.js');
  const game = match();
  game.spawnLeft = 60;
  const enemy = awake(game, ...WINDOW_SPAWN);
  enemy.atWindow = true;
  advance(game, 4.1);
  assert.equal(game.barricade.boards, 0);
  assert.equal(game.events.filter(e => e.type === 'boardBreak').length, 4);
  assert.ok(game.barricade.collider.open);
  game.kill(enemy, false);
  approach(game, WINDOW.x + 1.45, WINDOW.z, Math.PI / 2);
  const before = game.points;
  for (let i = 0; i < 4; i++) { game.interact(); game.interact(); advance(game, .66); }
  assert.equal(game.barricade.boards, 4);
  assert.equal(game.points, before + 40);
  game.setBoards(0);
  for (let i = 0; i < 4; i++) { game.interact(); advance(game, .66); }
  assert.equal(game.points, before + 60);
});

test('wave checkpoint restores difficulty, weapons, open doors, perks and refunds pending box', async () => {
  const { waveCheckpoint, resumeCheckpoint } = await import('../../src/gameplay/checkpoint.js');
  const game = match('hard');
  assert.equal(waveCheckpoint(game), null);
  game.addWeapon('dupla');
  game.weapon.upgraded = true;
  game.weapon.mag = 1;
  game.perks.add('brisa');
  game.gates.east.paid = true;
  game.setBoards(1);
  game.pending = 0;
  game.updateWave(STEP);
  game.box.state = 'rolling';
  const saved = waveCheckpoint(game);
  const next = resumeCheckpoint(JSON.parse(JSON.stringify(saved)));
  assert.equal(next.round, 2);
  assert.equal(next.difficulty, 'hard');
  assert.equal(next.weapon.spec.id, 'dupla');
  assert.equal(next.weapon.mag, 1);
  assert.ok(next.weapon.upgraded && next.perks.has('brisa') && next.gates.east.collider.open);
  assert.equal(next.barricade.boards, 1);
  assert.equal(next.points, game.points + RULES.boxPrice);
  assert.equal(resumeCheckpoint({...saved, weapons: [null]}), null);
});

test('every weapon fires, reloads and rewards a kill at each supported upgrade level', () => {
  for (const spec of WEAPONS) for (const upgraded of [false, true]) {
    const game = match();
    game.spawnLeft = 90;
    game.weapons = [createWeapon(spec.id)];
    game.weapon.upgraded = upgraded;
    approach(game, 0, 12);
    const target = awake(game, 0, 9.6);
    target.hp = 1;
    const before = game.weapon.mag;
    game.fire();
    assert.equal(game.weapon.mag, before - 1, spec.id);
    assert.equal(game.kills, 1, spec.id);
    assert.ok(game.reload());
    advance(game, game.reloadDuration + .04);
    assert.equal(game.weapon.mag, weaponStats(game.weapon).magSize);
  }
});

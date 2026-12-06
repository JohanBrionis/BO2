import { FlowField } from '../ai/navigation.js';
import { chooseSpawn, enemyHeight, fall, resetEnemy, stepHorde, switchPhase } from '../ai/horde.js';
import { BARRICADE_RULES, DIFFICULTIES, PERKS, RULES, waveRules } from '../data/rules.js';
import { STARTER_ID, WEAPON_BY_ID, chooseSupply, createWeapon, weaponStats } from '../data/weapons.js';
import {
  EYE_HEIGHT, GATES, PLAYER_START, STATIONS, WINDOW, WINDOW_SPAWN, clearSight, createArena, inLava, moveInArena, rayBox, solidDistance
} from './arena.js';

const FLOOR_RATE = .68;
const LOOK_LIMIT = 1.38;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class Session {
  constructor(difficulty = 'normal', random = Math.random) {
    this.difficulty = Object.hasOwn(DIFFICULTIES, difficulty) ? difficulty : 'normal';
    this.random = random;
    this.arena = createArena();
    this.flow = new FlowField(this.arena);
    this.gates = Object.fromEntries(GATES.map(({ id }) => [
      id, { collider: this.arena.find(solid => solid.id === id), lift: 0, paid: false }
    ]));
    this.player = {
      ...PLAYER_START, previousX: PLAYER_START.x, previousZ: PLAYER_START.z,
      y: EYE_HEIGHT, previousY: EYE_HEIGHT, yaw: 0, pitch: -.05, vx: 0, vz: 0, jump: 0, lift: 0,
      moving: 0, sprint: false, crouch: 0, aim: false, steps: 0
    };
    this.enemies = [];
    this.enemyPool = Array.from({ length: RULES.maxZombies }, (_, id) => ({ id }));
    this.damageByEnemy = new Float32Array(RULES.maxZombies);
    this.headByEnemy = new Uint8Array(RULES.maxZombies);
    this.events = [];
    this.weapons = [createWeapon(STARTER_ID)];
    this.equipped = 0;
    this.reloadLeft = 0;
    this.reloadDuration = 0;
    this.drinkLeft = 0;
    this.lastDrink = null;
    this.perks = new Set();
    this.rescues = 0;
    this.safeUntil = 0;
    this.barricade = { boards: BARRICADE_RULES.capacity, paid: 0, lastRepair: -10,
      collider: this.arena.find(solid => solid.id === WINDOW.id) };
    this.fireLeft = 0;
    this.pressUntil = -1;
    this.heat = 0;
    this.health = RULES.health;
    this.points = RULES.initialPoints;
    this.score = 0;
    this.kills = 0;
    this.immunity = 0;
    this.drop = null;
    this.dropCount = 0;
    this.dropAfter = 0;
    this.bonusUntil = 0;
    this.lavaExposure = 0;
    this.lavaClock = 0;
    this.inLava = false;
    this.time = 0;
    this.lastDamage = -RULES.recoveryDelay;
    this.round = 0;
    this.over = false;
    this.intermission = 0;
    this.navLeft = 0;
    this.shopLeft = 0;
    this.nearby = null;
    this.notice = '';
    this.noticeUntil = 0;
    this.box = { state: 'ready', timer: 0, prize: null };
    this.startRound();
  }

  get weapon() { return this.weapons[this.equipped]; }

  get maxHealth() { return RULES.health + (this.perks.has('vigor') ? 60 : 0); }

  get alive() {
    let count = 0;
    for (const enemy of this.enemies) if (enemy.state !== 'dying') count++;
    return count;
  }

  get remaining() { return this.pending + this.alive; }

  emit(type, detail = {}) { this.events.push({ type, ...detail }); }

  startRound() {
    this.round++;
    this.wave = waveRules(this.round, this.difficulty);
    this.pending = this.wave.count;
    this.spawnLeft = this.round === 1 ? 1.25 : .72;
    this.spawnWait = 0;
    this.barricade.paid = 0;
    this.intermission = 0;
    this.bannerUntil = this.time + 1.9;
    this.emit('round', { round: this.round });
  }

  look(dx, dy, sensitivity, invert) {
    const rate = this.player.aim ? sensitivity * .72 : sensitivity;
    this.player.yaw -= dx * rate;
    this.player.pitch = clamp(this.player.pitch - dy * rate * (invert ? -1 : 1), -LOOK_LIMIT, LOOK_LIMIT);
  }

  step(dt, input) {
    if (this.over) return;
    this.time += dt;
    this.immunity = Math.max(0, this.immunity - dt);
    this.fireLeft = Math.max(0, this.fireLeft - dt);
    this.drinkLeft = Math.max(0, this.drinkLeft - dt);
    this.heat = Math.max(0, this.heat - dt * 2.5);
    this.move(dt, input);
    this.updateGates(dt);
    this.updateBox(dt);
    this.updateDrop();
    this.updateLava(dt);
    if (this.over) return;
    if (this.time - this.lastDamage > RULES.recoveryDelay && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + RULES.recoveryPerSecond * dt);
    }
    if (this.reloadLeft > 0) {
      this.reloadLeft = Math.max(0, this.reloadLeft - dt);
      if (this.reloadLeft === 0) this.finishReload();
    }
    if (input.pressed) this.pressUntil = this.time + .12;
    if (this.pressUntil >= this.time || (input.trigger && this.weapon.spec.mode === 'auto')) this.fire();
    if (this.over) return;
    this.navLeft -= dt;
    if (this.navLeft <= 0) {
      this.flow.update(this.player.x, this.player.z);
      this.navLeft = .17;
    }
    this.updateWave(dt);
    stepHorde(this, dt);
    this.shopLeft -= dt;
    if (this.shopLeft <= 0) {
      this.nearby = this.closestStation();
      this.shopLeft = .1;
    }
  }

  move(dt, input) {
    const p = this.player;
    p.previousX = p.x;
    p.previousY = p.y;
    p.previousZ = p.z;
    const norm = Math.max(1, Math.hypot(input.forward, input.side));
    p.aim = input.aim && this.reloadLeft === 0 && !this.drinkLeft;
    p.sprint = input.sprint && input.forward > .25 && !p.aim && !input.crouch && !this.reloadLeft && !this.drinkLeft;
    const sprintSpeed = this.perks.has('brisa') ? 6.45 * 1.18 : 6.45;
    const speed = input.crouch ? 2.15 : p.sprint ? sprintSpeed : p.aim ? 3.05 : 4.35;
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
    const targetX = (cos * input.side - sin * input.forward) * speed / norm;
    const targetZ = (-sin * input.side - cos * input.forward) * speed / norm;
    const accel = Math.min(1, dt * (targetX || targetZ ? 13 : 19));
    p.vx += (targetX - p.vx) * accel;
    p.vz += (targetZ - p.vz) * accel;
    moveInArena(this.arena, p, p.vx * dt, p.vz * dt, RULES.playerRadius);
    const moved = Math.hypot(p.x - p.previousX, p.z - p.previousZ);
    p.moving = moved / dt;
    if (input.jump && p.jump === 0 && !input.crouch) p.lift = 5.25;
    if (p.lift || p.jump) {
      p.lift -= 16 * dt;
      p.jump = Math.max(0, p.jump + p.lift * dt);
      if (p.jump === 0) p.lift = 0;
    }
    p.crouch += ((input.crouch ? .41 : 0) - p.crouch) * Math.min(1, dt * 14);
    p.y = EYE_HEIGHT + p.jump - p.crouch;
    if (p.jump === 0) {
      p.steps += moved;
      if (p.steps > (p.sprint ? 1.9 : 1.52)) {
        p.steps = 0;
        this.emit('step', { soft: input.crouch });
      }
    }
  }

  updateWave(dt) {
    if (this.intermission > 0) {
      this.intermission -= dt;
      if (this.intermission <= 0) this.startRound();
      return;
    }
    const alive = this.alive;
    if (this.pending === 0 && alive === 0) {
      this.intermission = RULES.intermission;
      this.reward(this.wave.bonus);
      this.emit('waveClear', { round: this.round });
      return;
    }
    if (!this.pending || alive >= this.wave.maxAlive || !this.enemyPool.length) return;
    this.spawnLeft -= dt;
    if (this.spawnLeft > 0) return;
    const spot = chooseSpawn(this, this.spawnWait > 1.8);
    if (!spot) {
      this.spawnLeft = .33;
      this.spawnWait += .33;
      return;
    }
    const enemy = this.enemyPool.pop();
    resetEnemy(enemy, spot[0], spot[1], this.round, this.wave, this.player, this.random);
    enemy.atWindow = spot === WINDOW_SPAWN && this.barricade.boards > 0;
    this.enemies.push(enemy);
    this.pending--;
    this.spawnLeft = this.wave.interval * (.88 + this.random() * .24);
    this.spawnWait = 0;
  }

  updateLava(dt) {
    const p = this.player;
    this.inLava = p.jump < .32 && inLava(p.x, p.z);
    if (!this.inLava) {
      this.lavaClock = 0;
      this.lavaExposure = Math.max(0, this.lavaExposure - dt * 1.6);
      return;
    }
    this.lavaExposure += dt;
    this.lavaClock -= dt;
    if (this.lavaClock <= 0) {
      this.lavaClock += FLOOR_RATE;
      this.damage(Math.min(23, Math.round(5 + this.lavaExposure * 3.2)), 'lava');
    }
  }

  damage(amount, source) {
    if (this.over || this.safeUntil > this.time || (source !== 'lava' && this.immunity > 0)) return false;
    if (source !== 'lava') this.immunity = .53;
    this.lastDamage = this.time;
    this.health = Math.max(0, this.health - amount);
    this.emit('hurt', { source });
    if (this.health === 0) {
      if (this.perks.has('retorno')) {
        this.perks.clear();
        this.rescues++;
        this.health = this.maxHealth;
        this.safeUntil = this.time + 3;
        this.lavaClock = this.lavaExposure = this.drinkLeft = this.reloadLeft = 0;
        this.inLava = false;
        Object.assign(this.player, { ...PLAYER_START, previousX: PLAYER_START.x, previousZ: PLAYER_START.z,
          y: EYE_HEIGHT, previousY: EYE_HEIGHT, jump: 0, lift: 0, vx: 0, vz: 0, aim: false });
        this.navLeft = 0;
        this.notify('Retorno activado · 3 s de protección. Recupera tus ventajas.', 3);
        this.emit('revive');
        return true;
      }
      this.over = true;
      this.emit('defeat');
    }
    return true;
  }

  reward(amount, combat = false) {
    const total = amount * (combat && this.bonusUntil > this.time ? 2 : 1);
    this.points += total;
    this.score += total;
  }

  fire() {
    if (this.over || this.fireLeft > 0 || this.reloadLeft > 0 || this.drinkLeft > 0) return;
    this.pressUntil = -1;
    const weapon = this.weapon;
    if (weapon.mag === 0) {
      if (!this.reload()) {
        this.fireLeft = .34;
        this.emit('empty');
      }
      return;
    }
    const spec = weapon.spec, p = this.player;
    this.fireLeft = spec.rate;
    weapon.mag--;
    this.heat = Math.min(1.8, this.heat + spec.recoil * .22);
    const spread = spec.spread * (p.aim ? .46 : 1) * (p.moving > 2 ? 1.22 : 1) * (1 + .2 * this.heat);
    this.damageByEnemy.fill(0);
    this.headByEnemy.fill(0);
    let impact;
    for (let index = 0; index < spec.pellets; index++) {
      const yaw = p.yaw + (this.random() - .5) * spread * 2;
      const pitch = p.pitch + (this.random() - .5) * spread * 2;
      const dx = -Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = -Math.cos(yaw) * Math.cos(pitch);
      const invX = 1 / dx, invY = 1 / dy, invZ = 1 / dz;
      let nearest = solidDistance(this.arena, p.x, p.y, p.z, dx, dy, dz, spec.range);
      let target, head = false;
      for (const enemy of this.enemies) {
        if (enemy.state === 'dying' || enemy.state === 'spawning') continue;
        const { x, z } = enemy;
        const offset = enemyHeight(enemy);
        const skull = rayBox(p.x, p.y, p.z, invX, invY, invZ, nearest,
          x - .19, x + .19, offset + 1.48, offset + 1.94, z - .19, z + .19);
        const body = rayBox(p.x, p.y, p.z, invX, invY, invZ, nearest,
          x - .29, x + .29, Math.max(0, offset + .14), offset + 1.5, z - .22, z + .22);
        const hit = Math.min(skull, body);
        if (hit < nearest) {
          nearest = hit;
          target = enemy;
          head = skull <= body;
        }
      }
      if (target) {
        const falloff = 1 - Math.max(0, nearest / spec.range - .43) * .7;
        this.damageByEnemy[target.id] += weaponStats(weapon).damage * falloff * (head ? 2.05 : 1);
        this.headByEnemy[target.id] |= Number(head);
      }
      if (nearest < spec.range && (!impact || (target && !impact.enemy))) {
        impact = { x: p.x + dx * nearest, y: p.y + dy * nearest, z: p.z + dz * nearest, enemy: !!target, head };
      }
    }
    this.emit('shot', { recoil: spec.recoil, profile: spec.audio, impact });
    p.pitch = Math.min(LOOK_LIMIT, p.pitch + spec.recoil * (p.aim ? .005 : .008));
    let hit = false, head = false, eliminated = false;
    for (const enemy of this.enemies) {
      const dealt = this.damageByEnemy[enemy.id];
      if (!dealt) continue;
      hit = true;
      const critical = !!this.headByEnemy[enemy.id];
      head ||= critical;
      enemy.hp -= Math.round(dealt);
      const earned = Math.min(RULES.impactPoints, RULES.maxImpactPointsPerEnemy - enemy.reward);
      this.reward(earned, true);
      enemy.reward += earned;
      if (enemy.hp <= 0) {
        this.kill(enemy, critical);
        eliminated = true;
      } else if (enemy.staggerDelay === 0 && (critical || dealt >= 65)) {
        enemy.staggerDelay = .8;
        switchPhase(enemy, 'stagger', .22);
      }
    }
    if (hit) this.emit('hit', { head, eliminated });
  }

  kill(enemy, head) {
    if (enemy.state === 'dying') return;
    fall(enemy);
    this.kills++;
    this.reward(head ? RULES.headElimination : RULES.elimination, true);
    this.emit('kill', { x: enemy.x, z: enemy.z, head, burning: enemy.burn > 0, variant: enemy.variant });
    const p = this.player;
    if (enemy.burn > 0) {
      const distance = Math.hypot(p.x - enemy.x, p.z - enemy.z);
      if (distance < 2.6 && clearSight(this.arena, enemy.x, .87, enemy.z, p.x, p.y, p.z)) {
        this.damage(Math.ceil(24 * (1 - distance / 3)), 'explosion');
      }
    }
    this.maybeDrop(enemy);
  }

  maybeDrop(enemy) {
    this.dropCount++;
    if (this.drop || this.time < this.dropAfter || inLava(enemy.x, enemy.z)) return;
    if (this.dropCount < 2 || (this.dropCount < RULES.dropPity && this.random() > RULES.dropChance)) return;
    const lowAmmo = this.weapons.every(weapon => weapon.mag + weapon.reserve < weaponStats(weapon).reserveSize * .48);
    const ammo = lowAmmo || this.bonusUntil > this.time || this.random() < .49;
    this.drop = { kind: ammo ? 'ammo' : 'bonus', x: enemy.x, z: enemy.z, until: this.time + RULES.dropLifetime };
    this.dropCount = 0;
    this.dropAfter = this.time + 7;
  }

  updateDrop() {
    const drop = this.drop;
    if (!drop) return;
    if (this.time >= drop.until) { this.drop = null; return; }
    const p = this.player;
    if ((p.x - drop.x) ** 2 + (p.z - drop.z) ** 2 > .87 ** 2 ||
        !clearSight(this.arena, p.x, p.y, p.z, drop.x, .52, drop.z)) return;
    if (drop.kind === 'ammo') {
      for (const weapon of this.weapons) weapon.reserve = weaponStats(weapon).reserveSize;
      this.notify('Reserva de munición recuperada');
    } else {
      this.bonusUntil = this.time + RULES.bonusDuration;
      this.notify('Bono de guardia · puntos de combate ×2');
    }
    this.emit('collect');
    this.drop = null;
  }

  reload() {
    if (this.over || this.reloadLeft > 0 || this.drinkLeft > 0) return false;
    const weapon = this.weapon, stats = weaponStats(weapon);
    if (weapon.mag >= stats.magSize || weapon.reserve === 0) return false;
    this.reloadDuration = stats.reload * (this.perks.has('pulso') ? .67 : 1);
    this.reloadLeft = this.reloadDuration;
    this.emit('reload');
    return true;
  }

  finishReload() {
    const weapon = this.weapon;
    const count = Math.min(weaponStats(weapon).magSize - weapon.mag, weapon.reserve);
    weapon.mag += count;
    weapon.reserve -= count;
    this.emit('loaded');
  }

  equip(index) {
    if (!this.weapons[index] || index === this.equipped) return;
    this.equipped = index;
    this.reloadLeft = 0;
    this.fireLeft = .16;
    this.emit('equip');
  }

  addWeapon(id) {
    const weapon = createWeapon(id);
    if (this.weapons.length < RULES.inventorySlots) {
      this.weapons.push(weapon);
      this.equip(this.weapons.length - 1);
    } else {
      this.weapons[this.equipped] = weapon;
      this.reloadLeft = 0;
      this.fireLeft = .16;
      this.emit('equip');
    }
  }

  closestStation() {
    const p = this.player;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let closest = null, best = 2.52;
    for (const station of STATIONS) {
      if (station.kind === 'gate' && this.gates[station.id].paid) continue;
      const dx = station.x - p.x, dz = station.z - p.z;
      const distance = Math.hypot(dx, dz);
      if (distance >= best || (distance > .95 && (fx * dx + fz * dz) < distance * .15)) continue;
      if (!clearSight(this.arena, p.x, p.y, p.z, station.x, 1.17, station.z, station.id)) continue;
      closest = station;
      best = distance;
    }
    return closest;
  }

  offer(station = this.nearby) {
    if (!station) return null;
    switch (station.kind) {
      case 'perk': {
        const drink = PERKS[station.perkId];
        if (this.perks.has(station.perkId)) return { label: drink.name + ' activa', price: null };
        return { label: drink.name + ' · ' + drink.effect, price: drink.price };
      }
      case 'barricade': return { label: this.barricade.boards === BARRICADE_RULES.capacity
        ? 'Ventana asegurada' : 'Reparar tablón · ' + this.barricade.boards + '/4', price: null };
      case 'gate': return { label: 'Abrir ' + station.label.toLowerCase(), price: station.price };
      case 'weapon': {
        const spec = WEAPON_BY_ID[station.weapon];
        const owned = this.weapons.find(weapon => weapon.spec.id === spec.id);
        if (owned) return { label: 'Munición · ' + weaponStats(owned).name, price: Math.ceil(spec.price * .5), owned };
        const verb = this.weapons.length === RULES.inventorySlots ? 'Cambiar por ' : 'Comprar ';
        return { label: verb + spec.name, price: spec.price };
      }
      case 'ammo': {
        const cost = Math.max(160, Math.min(700, Math.ceil(this.weapon.spec.price * .43)));
        return { label: 'Munición · ' + weaponStats(this.weapon).name, price: cost, owned: this.weapon };
      }
      case 'upgrade': return this.weapon.upgraded ? { label: 'Arma ya reforzada', price: null }
        : { label: 'Reforzar ' + this.weapon.spec.name, price: station.price };
      case 'box':
        if (this.box.state === 'rolling') return { label: 'Descifrando el depósito…', price: null };
        if (this.box.state === 'cooldown') return { label: 'Depósito listo en ' + Math.ceil(this.box.timer) + ' s', price: null };
        if (this.box.state === 'prize') {
          const verb = this.weapons.length === RULES.inventorySlots ? 'Cambiar por ' : 'Recoger ';
          return { label: verb + this.box.prize.name + ' · ' + Math.ceil(this.box.timer) + ' s', price: null };
        }
        return { label: 'Abrir depósito cifrado', price: station.price };
      default: return null;
    }
  }

  interact() {
    if (this.over || this.drinkLeft > 0) return;
    const station = this.closestStation();
    this.nearby = station;
    if (!station) return;
    if (station.kind === 'barricade') {
      this.repairWindow();
      return;
    }
    if (station.kind === 'box' && this.box.state === 'prize') {
      this.addWeapon(this.box.prize.id);
      this.notify('Suministro recogido');
      this.box = { state: 'cooldown', timer: RULES.boxCooldown, prize: null };
      this.emit('boxClaim', station);
      return;
    }
    const offer = this.offer(station);
    if (!offer || offer.price === null) return;
    if (offer.owned) {
      const stats = weaponStats(offer.owned);
      if (offer.owned.mag === stats.magSize && offer.owned.reserve === stats.reserveSize) {
        this.notify('La munición está completa');
        return;
      }
    }
    if (this.points < offer.price) {
      this.notify('Puntos insuficientes');
      this.emit('denied');
      return;
    }
    if (station.kind === 'perk') {
      this.perks.add(station.perkId);
      this.lastDrink = station.perkId;
      this.drinkLeft = .86;
      this.reloadLeft = 0;
      if (station.perkId === 'vigor') this.health = Math.min(this.maxHealth, this.health + 60);
      this.notify(station.label + ' · ' + PERKS[station.perkId].effect, 2.2);
    } else if (station.kind === 'gate') {
      this.gates[station.id].paid = true;
      this.notify(station.label + ' abierto');
    } else if (offer.owned) {
      const stats = weaponStats(offer.owned);
      offer.owned.mag = stats.magSize;
      offer.owned.reserve = stats.reserveSize;
      if (offer.owned === this.weapon) this.reloadLeft = 0;
      this.notify('Munición repuesta');
    } else if (station.kind === 'weapon') {
      this.addWeapon(station.weapon);
      this.notify(WEAPON_BY_ID[station.weapon].name + ' equipada');
    } else if (station.kind === 'upgrade') {
      const weapon = this.weapon;
      weapon.upgraded = true;
      weapon.mag = weapon.spec.upgrade.magSize;
      weapon.reserve = weapon.spec.upgrade.reserveSize;
      this.reloadLeft = 0;
      this.notify(weapon.spec.upgrade.name + ' equipada');
      this.emit('equip');
    } else if (station.kind === 'box') {
      const prize = chooseSupply(this.weapons, this.random);
      if (!prize) return;
      this.box = { state: 'rolling', timer: RULES.boxReveal, prize };
      this.notify('Descifrando el depósito…', .7);
    }
    this.points -= offer.price;
    this.emit('purchase', station);
  }

  updateGates(dt) {
    for (const id of ['west', 'east']) {
      const gate = this.gates[id];
      if (!gate.paid || gate.lift === 1) continue;
      gate.lift = Math.min(1, gate.lift + dt * 1.65);
      if (gate.lift > .79 && !gate.collider.open) {
        gate.collider.open = true;
        this.flow.rebuildGrid();
        this.navLeft = 0;
      }
    }
  }

  setBoards(count) {
    const window = this.barricade;
    window.boards = count;
    if (window.collider.open === (count === 0)) return;
    window.collider.open = count === 0;
    this.flow.rebuildGrid();
    this.navLeft = 0;
  }

  repairWindow() {
    const window = this.barricade;
    if (window.boards >= BARRICADE_RULES.capacity || this.time - window.lastRepair < BARRICADE_RULES.repairTime) return;
    if (!window.boards) {
      const inFrame = actor => Math.abs(actor.x - WINDOW.x) < .44 && Math.abs(actor.z - WINDOW.z) < 1.2;
      if (inFrame(this.player) || this.enemies.some(enemy => enemy.state !== 'dying' && inFrame(enemy))) {
        this.notify('Despeja el marco para colocar el tablón');
        return;
      }
    }
    window.lastRepair = this.time;
    this.setBoards(window.boards + 1);
    if (window.paid < BARRICADE_RULES.paidPerWave) {
      this.reward(BARRICADE_RULES.payout);
      window.paid++;
    }
    this.notify('Ventana oeste · ' + window.boards + '/4 tablones', .65);
    this.emit('repair', WINDOW);
  }

  updateBox(dt) {
    if (this.box.state === 'ready') return;
    this.box.timer = Math.max(0, this.box.timer - dt);
    if (this.box.timer > 0) return;
    if (this.box.state === 'rolling') {
      this.box.state = 'prize';
      this.box.timer = RULES.boxClaimTime;
      this.emit('reveal', { x: 5.72, z: -7.65 });
    } else if (this.box.state === 'prize') {
      this.points += RULES.boxPrice;
      this.notify('Suministro caducado · saldo devuelto');
      this.box = { state: 'cooldown', timer: RULES.boxCooldown, prize: null };
    } else {
      this.box.state = 'ready';
    }
  }

  notify(message, duration = 1.65) {
    this.notice = message;
    this.noticeUntil = this.time + duration;
  }

  result() { return { round: this.round, kills: this.kills, score: this.score }; }
}

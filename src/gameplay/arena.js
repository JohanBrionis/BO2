import { PERKS, RULES } from '../data/rules.js';

export const EYE_HEIGHT = 1.66;
export const PLAYER_START = Object.freeze({ x: 0, z: 11.8 });
export const ARENA = Object.freeze({ minX: -15.7, maxX: 15.7, minZ: -14.9, maxZ: 15.2 });
export const LAVA = Object.freeze({ x: 0, z: 4.8, rx: 2.31, rz: 1.62 });

// Size and collision come from the same data. Roofs block shots, but leave the
// floor below them walkable. Decorative props are omitted from collision.
const piece = (x, y, z, w, h, d, material, walk = true, id = '') =>
  ({ x, y, z, w, h, d, material, walk, id });

const drinks = [['vigor', -6.9, -.85], ['pulso', 1.2, -10.15], ['brisa', 3.35, -.86], ['retorno', 8.82, 8.92]]
  .map(([perkId, x, z]) => ({ id: 'soda-' + perkId, perkId, kind: 'perk', x, z, yaw: 0,
    label: PERKS[perkId].name, price: PERKS[perkId].price }));
export const WINDOW = Object.freeze({ id: 'window-west', kind: 'barricade', label: 'Ventana oeste',
  x: -14.48, z: -4.35, yaw: Math.PI / 2 });
export const WINDOW_SPAWN = Object.freeze([-15.18, WINDOW.z]);

export const STATION = Object.freeze([
  ...drinks.map(station => piece(station.x, .93, station.z, 1, 1.86, .67, 'metal', true, station.id)),
  piece(0, 2.15, -11, 20.4, 4.3, .55, 'wall'),
  piece(-10, 2.15, -8.21, .48, 4.3, 5.07, 'wall'),
  piece(10, 2.15, -8.21, .48, 4.3, 5.07, 'wall'),
  piece(-10, 2.15, -2.85, .48, 4.3, 1.72, 'wall'),
  piece(10, 2.15, -2.85, .48, 4.3, 1.72, 'wall'),
  piece(-5.6, 1.48, -2, 8.8, 2.96, .38, 'wall'),
  piece(5.6, 1.48, -2, 8.8, 2.96, .38, 'wall'),
  piece(0, 3.68, -2, 20.45, 1.04, .48, 'beam', false),
  piece(0, 4.26, -6.55, 20.75, .25, 9.4, 'beam', false),
  piece(0, 4.58, 3.6, 21.9, .24, 4.65, 'beam', false),
  piece(-9.7, 2.24, 3.6, .28, 4.48, .36, 'metal'),
  piece(9.7, 2.24, 3.6, .28, 4.48, .36, 'metal'),
  piece(-5.15, 2.24, 3.6, .31, 4.48, .42, 'metal'),
  piece(5.15, 2.24, 3.6, .31, 4.48, .42, 'metal'),
  piece(-5.9, .64, -7.6, 4.7, 1.28, .92, 'beam'),
  piece(-5.9, 1.32, -7.6, 4.82, .08, 1.04, 'metal', false),
  piece(-5.7, .36, -4.38, 2.65, .72, .63, 'metal'),
  piece(2.9, .37, -7.6, 1.37, .74, .89, 'rust'),
  piece(-8.9, .55, 7.7, 2.68, 1.1, 1.25, 'wall'),
  piece(7.4, .55, 8.9, 2.4, 1.1, 1.05, 'beam'),
  piece(-12.65, .78, 10.7, 1.26, 1.56, 2.55, 'rust'),
  piece(12.85, .83, 6.6, 1.35, 1.66, 2.55, 'beam'),
  piece(-13.25, .98, -6.5, .78, 1.96, 2.85, 'beam'),
  piece(13.25, .95, -6.65, .78, 1.9, 2.85, 'beam'),
  piece(-8.15, .83, 5.3, .71, 1.66, .48, 'metal', true, 'rifle'),
  piece(7.35, .83, -.82, .71, 1.66, .48, 'metal', true, 'shotgun'),
  piece(5.72, .57, -7.65, 1.31, 1.14, .87, 'beam', true, 'cache'),
  piece(-8.25, .74, -9.73, 1.17, 1.48, .71, 'metal', true, 'bench'),
  piece(-4.9, .63, 12.6, .84, 1.26, .61, 'beam', true, 'ammo'),
  piece(-16.05, 1.78, 0, .59, 3.56, 32.5, 'beam'),
  piece(16.05, 1.78, 0, .59, 3.56, 32.5, 'beam'),
  piece(0, 1.38, -15.21, 32.1, 2.76, .54, 'beam'),
  piece(0, .97, 15.5, 32.1, 1.94, .55, 'beam')
]);

export const GATES = Object.freeze([
  { ...piece(-10, 1.42, -4.68, .44, 2.84, 2.19, 'rust', true, 'west'), label: 'Paso oeste', price: 400 },
  { ...piece(10, 1.42, -4.68, .44, 2.84, 2.19, 'rust', true, 'east'), label: 'Paso este', price: 400 }
]);

export const STATIONS = Object.freeze([
  ...drinks, WINDOW,
  ...GATES.map(gate => ({ id: gate.id, kind: 'gate', label: gate.label, x: gate.x, z: gate.z, price: gate.price })),
  { id: 'rifle', kind: 'weapon', label: 'Armero del andén', weapon: 'paso', x: -8.15, z: 5.3 },
  { id: 'shotgun', kind: 'weapon', label: 'Armero del patio', weapon: 'dupla', x: 7.35, z: -.82 },
  { id: 'cache', kind: 'box', label: 'Depósito cifrado', price: RULES.boxPrice, x: 5.72, z: -7.65 },
  { id: 'bench', kind: 'upgrade', label: 'Banco de campo', price: RULES.upgradePrice, x: -8.25, z: -9.73 },
  { id: 'ammo', kind: 'ammo', label: 'Munición', x: -4.9, z: 12.6 }
]);

export const SPAWNS = Object.freeze([
  [-14.55, 12.9], [-14, 8.4], [-14.5, 2], WINDOW_SPAWN, [-14, -10.65],
  [-9.5, -13.25], [-4.4, -13.55], [4.5, -13.55], [9.75, -13.3],
  [14.6, -10.8], [14.6, -3.8], [14.4, 2.6], [14.5, 9.1], [14.35, 13],
  [8.1, 13.55], [-9, 13.7]
]);

// The walking radius is under half a metre. An expanded static cell index lets
// the navigation grid and moving actors test only nearby colliders.
const bucketsByArena = new WeakMap();
const BUCKETS = 16, SIZE = 2.1;
const coordinate = value => Math.max(0, Math.min(BUCKETS - 1, Math.floor((value + 16.5) / SIZE)));

export function createArena() {
  const window = piece(WINDOW.x, .83, WINDOW.z, .16, 1.66, 1.7, 'rust', true, WINDOW.id);
  const arena = [...STATION, ...GATES, window].map(solid => ({
    ...solid,
    minX: solid.x - solid.w / 2, maxX: solid.x + solid.w / 2,
    minY: solid.y - solid.h / 2, maxY: solid.y + solid.h / 2,
    minZ: solid.z - solid.d / 2, maxZ: solid.z + solid.d / 2,
    open: false
  }));
  const buckets = Array.from({ length: BUCKETS * BUCKETS }, () => []);
  for (const solid of arena) {
    if (!solid.walk) continue;
    for (let z = coordinate(solid.minZ - .5); z <= coordinate(solid.maxZ + .5); z++) {
      for (let x = coordinate(solid.minX - .5); x <= coordinate(solid.maxX + .5); x++) {
        buckets[z * BUCKETS + x].push(solid);
      }
    }
  }
  bucketsByArena.set(arena, buckets);
  return arena;
}

export function inLava(x, z) {
  return ((x - LAVA.x) / LAVA.rx) ** 2 + ((z - LAVA.z) / LAVA.rz) ** 2 < 1;
}

export function blocked(arena, x, z, radius) {
  if (x - radius < ARENA.minX || x + radius > ARENA.maxX ||
      z - radius < ARENA.minZ || z + radius > ARENA.maxZ) return true;
  const nearby = radius <= .5 ? bucketsByArena.get(arena)?.[coordinate(z) * BUCKETS + coordinate(x)] : null;
  for (const solid of nearby || arena) {
    if (solid.walk && !solid.open && x + radius > solid.minX && x - radius < solid.maxX &&
        z + radius > solid.minZ && z - radius < solid.maxZ) return true;
  }
  return false;
}

export function moveInArena(arena, position, dx, dz, radius) {
  if (dx && !blocked(arena, position.x + dx, position.z, radius)) position.x += dx;
  if (dz && !blocked(arena, position.x, position.z + dz, radius)) position.z += dz;
}

export function rayBox(x, y, z, invX, invY, invZ, limit, minX, maxX, minY, maxY, minZ, maxZ) {
  let near = 0;
  let far = limit;
  if (Number.isFinite(invX)) {
    const a = (minX - x) * invX;
    const b = (maxX - x) * invX;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  } else if (x < minX || x > maxX) return limit;
  if (Number.isFinite(invY)) {
    const a = (minY - y) * invY;
    const b = (maxY - y) * invY;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  } else if (y < minY || y > maxY) return limit;
  if (Number.isFinite(invZ)) {
    const a = (minZ - z) * invZ;
    const b = (maxZ - z) * invZ;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  } else if (z < minZ || z > maxZ) return limit;
  return near <= far ? near : limit;
}

export function solidDistance(arena, x, y, z, dx, dy, dz, distance, ignoreId) {
  const invX = 1 / dx, invY = 1 / dy, invZ = 1 / dz;
  let closest = distance;
  if (dy < 0 && y >= 0) closest = Math.min(closest, -y / dy);
  for (const solid of arena) {
    if (solid.open || solid.id === ignoreId) continue;
    closest = rayBox(x, y, z, invX, invY, invZ, closest,
      solid.minX, solid.maxX, solid.minY, solid.maxY, solid.minZ, solid.maxZ);
  }
  return closest;
}

export function clearSight(arena, x, y, z, tx, ty, tz, ignoreId) {
  const dx = tx - x, dy = ty - y, dz = tz - z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance < .03) return true;
  return solidDistance(arena, x, y, z, dx / distance, dy / distance, dz / distance,
    distance, ignoreId) >= distance - .015;
}

export function clearWalk(arena, x, z, tx, tz, radius) {
  const dx = tx - x, dz = tz - z;
  const distance = Math.hypot(dx, dz);
  if (distance < .03) return true;
  const invX = distance / dx, invZ = distance / dz;
  for (const solid of arena) {
    if (!solid.walk || solid.open) continue;
    if (rayBox(x, 0, z, invX, Infinity, invZ, distance, solid.minX - radius,
      solid.maxX + radius, -1, 1, solid.minZ - radius, solid.maxZ + radius) < distance) return false;
  }
  return true;
}

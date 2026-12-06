import { blocked, inLava } from '../gameplay/arena.js';

function spatterTexture(THREE) {
  const side = 64, pixels = new Uint8Array(side * side * 4);
  const flecks = [[.63,.29,.105],[-.58,.38,.075],[-.33,.66,.041],[.72,-.15,.048],
    [-.76,-.17,.062],[.32,-.61,.085],[-.72,.53,.034],[.66,.43,.044],[-.4,-.49,.036]];
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const dx = (x + .5) / side * 2 - 1, dy = (y + .5) / side * 2 - 1;
      const angle = Math.atan2(dy, dx), distance = Math.hypot(dx, dy);
      const edge = .43 + Math.sin(angle * 3) * .088 + Math.sin(angle * 7 + .3) * .079 +
        Math.sin(angle * 13) * .048 + Math.max(0, Math.cos(angle * 5 - .4)) ** 12 * .29;
      let coverage = edge - distance;
      for (const [fx, fy, radius] of flecks) coverage = Math.max(coverage, radius - Math.hypot(dx - fx, dy - fy));
      const sheen = Math.max(0, 1 - Math.abs(distance - edge + .10) * 15) * .29;
      const i = (y * side + x) * 4;
      pixels[i] = 133 + sheen * 89;
      pixels[i + 1] = 37 + sheen * 48;
      pixels[i + 2] = 36 + sheen * 46;
      pixels[i + 3] = Math.round(Math.max(0, Math.min(1, coverage * side)) * 255);
    }
  }
  const texture = new THREE.DataTexture(pixels, side, side, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function makeBlood(THREE, scene) {
  const MAX_DROPS = 45, MAX_MARKS = 32;
  const drops = Array.from({ length: MAX_DROPS }, () => ({ end: -1 }));
  const marks = Array.from({ length: MAX_MARKS }, () => ({ end: -1 }));
  const spray = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshLambertMaterial({ color: 0xba292d }), MAX_DROPS);
  const ground = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: spatterTexture(THREE), alphaTest: .32,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), MAX_MARKS);
  for (const mesh of [spray, ground]) {
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
  }
  let dropCursor = 0, markCursor = 0, activeUntil = -1, seed = 8201;
  const transform = new THREE.Object3D(), velocity = new THREE.Vector3(), axis = new THREE.Vector3(0, 1, 0);
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  function addMark(game, x, z, radius, quality) {
    if (inLava(x, z) || blocked(game.arena, x, z, .06)) return;
    const cap = quality.details ? MAX_MARKS : 13;
    const mark = marks[markCursor++ % cap];
    Object.assign(mark, { x, z, radius, angle: next() * Math.PI * 2, stretch: .75 + next() * .45,
      start: game.time, end: game.time + (quality.details ? 28 : 13) });
    activeUntil = Math.max(activeUntil, mark.end);
  }

  function event(e, game, quality, settings) {
    if (settings.blood === false) return;
    if (e.type === 'kill') {
      addMark(game, e.x, e.z, e.head ? 1.08 : .83, quality);
      return;
    }
    const impact = e.impact;
    if (e.type !== 'shot' || !impact?.enemy) return;
    const dx = impact.x - game.player.x, dz = impact.z - game.player.z;
    const length = Math.hypot(dx, dz) || 1;
    const ux = dx / length, uz = dz / length;
    addMark(game, impact.x + ux * .38, impact.z + uz * .38, impact.head ? .56 : .32, quality);
    if (settings.reduced || !quality.particles) return;
    const count = (quality.details ? 7 : 4) + Number(!!impact.head);
    const cap = quality.details ? MAX_DROPS : 17;
    for (let i = 0; i < count; i++) {
      const slot = drops[dropCursor++ % cap];
      const side = (next() - .5) * 3, travel = .32 + next() * 1.5;
      Object.assign(slot, { x: impact.x, y: impact.y, z: impact.z,
        vx: ux * travel - uz * side, vy: .48 + next() * 2, vz: uz * travel + ux * side,
        radius: .014 + next() * .022, start: game.time, end: game.time + .28 + next() * .21 });
      activeUntil = Math.max(activeUntil, slot.end);
    }
  }

  function publish(mesh, count) {
    mesh.count = count;
    mesh.visible = count > 0;
    if (!count) return;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    mesh.instanceMatrix.needsUpdate = true;
  }

  function draw(time, quality, settings) {
    if (activeUntil < time || settings.blood === false) {
      spray.visible = ground.visible = false;
      return;
    }
    let n = 0;
    if (!settings.reduced && quality.particles) {
      const cap = quality.details ? MAX_DROPS : 17;
      for (let i = 0; i < cap; i++) {
        const slot = drops[i];
        if (slot.end <= time) continue;
        const age = time - slot.start;
        const y = slot.y + slot.vy * age - 4.9 * age * age;
        if (y <= .035) continue;
        velocity.set(slot.vx, slot.vy - 9.8 * age, slot.vz).normalize();
        transform.quaternion.setFromUnitVectors(axis, velocity);
        transform.position.set(slot.x + slot.vx * age, y, slot.z + slot.vz * age);
        transform.scale.set(slot.radius, slot.radius * (1.7 + .8 * age), slot.radius);
        transform.updateMatrix();
        spray.setMatrixAt(n++, transform.matrix);
      }
    }
    publish(spray, n);
    n = 0;
    const cap = quality.details ? MAX_MARKS : 13;
    for (let i = 0; i < cap; i++) {
      const mark = marks[i];
      if (mark.end <= time) continue;
      const size = mark.radius * Math.min(1, .45 + (time - mark.start) * 3, (mark.end - time) * 1.65);
      transform.position.set(mark.x, .014 + .0002 * i, mark.z);
      transform.rotation.set(-Math.PI / 2, mark.angle, 0, 'YXZ');
      transform.scale.set(size * mark.stretch, size, 1);
      transform.updateMatrix();
      ground.setMatrixAt(n++, transform.matrix);
    }
    publish(ground, n);
  }

  function reset() {
    for (const slots of [marks, drops]) for (const slot of slots) slot.end = -1;
    dropCursor = markCursor = 0;
    activeUntil = -1;
    publish(spray, 0);
    publish(ground, 0);
  }
  return { draw, event, reset };
}

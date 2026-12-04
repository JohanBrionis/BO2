import { enemyHeight } from '../ai/horde.js';
import { RULES } from '../data/rules.js';

export function addMesh(THREE, parent, geometry, material, position, scale, rotation) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (scale) mesh.scale.set(...scale);
  if (rotation) mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}

// Batches objects which share a material and a parent coordinate system. Rails,
// window grids and similar details use the same GPU submission as their walls.
export function batchMeshes(THREE, group, vertexTint) {
  group.updateMatrixWorld(true);
  const batches = new Map();
  for (const child of [...group.children]) {
    if (!child.isMesh || child.material.transparent) continue;
    const key = child.material;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(child);
  }
  const point = new THREE.Vector3();
  const color = new THREE.Color();
  for (const [material, meshes] of batches) {
    if (meshes.length === 1 && !vertexTint) continue;
    const length = meshes.reduce((n, mesh) => n + (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count), 0);
    const p = new Float32Array(length * 3), n = new Float32Array(length * 3), uv = new Float32Array(length * 2);
    const colors = vertexTint ? new Float32Array(length * 3) : null;
    let index = 0;
    for (const mesh of meshes) {
      const buffer = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      buffer.applyMatrix4(mesh.matrix);
      const { position, normal } = buffer.attributes;
      p.set(position.array, index * 3);
      n.set(normal.array, index * 3);
      if (buffer.attributes.uv) uv.set(buffer.attributes.uv.array, index * 2);
      if (colors) {
        for (let i = 0; i < position.count; i++) {
          point.fromBufferAttribute(position, i);
          vertexTint(point, color, mesh);
          color.toArray(colors, (index + i) * 3);
        }
      }
      index += position.count;
      buffer.dispose();
      group.remove(mesh);
      if (mesh.userData.temporary) mesh.geometry.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (colors) geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();
    const batch = new THREE.Mesh(geometry, material);
    batch.castShadow = meshes.some(mesh => mesh.castShadow);
    batch.receiveShadow = meshes.some(mesh => mesh.receiveShadow);
    group.add(batch);
  }
}

function beveledSolid(THREE) {
  const rings = [[-.5, .76], [-.34, 1], [.34, 1], [.5, .79]];
  const corners = [[-.31, -.5], [.31, -.5], [.5, -.31], [.5, .31], [.31, .5], [-.31, .5], [-.5, .31], [-.5, -.31]];
  const positions = [], indices = [];
  for (const [height, size] of rings) for (const [x, z] of corners) positions.push(x * size, height, z * size);
  positions.push(0, -.5, 0, 0, .5, 0);
  for (let layer = 0; layer < 3; layer++) {
    for (let k = 0; k < 8; k++) {
      const a = layer * 8 + k, b = layer * 8 + (k + 1) % 8;
      indices.push(a, a + 8, b, b, a + 8, b + 8);
    }
  }
  for (let k = 0; k < 8; k++) indices.push(32, k, (k + 1) % 8, 33, 24 + (k + 1) % 8, 24 + k);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function makeCrowd(THREE, parent) {
  const root = new THREE.Object3D(), parts = [];
  const matte = new THREE.MeshLambertMaterial();
  const bright = new THREE.MeshBasicMaterial({ toneMapped: false });
  const geometry = beveledSolid(THREE);
  const colorSets = [
    { coat: 0x657972, shadow: 0x384843, pants: 0x444f52, skin: 0x9caa85, accent: 0xcd914e },
    { coat: 0x796658, shadow: 0x4c3e38, pants: 0x434951, skin: 0xb6a18a, accent: 0xa4a352 },
    { coat: 0x5d686e, shadow: 0x353e46, pants: 0x4e5151, skin: 0x9babb1, accent: 0xa0784f }
  ].map(palette => Object.fromEntries(Object.entries(palette).map(([key, value]) => [key, new THREE.Color(value)])));
  const trim = new THREE.Color(0x1e292b), socket = new THREE.Color(0x172125);
  const eye = new THREE.Color(0x8cebe0), warning = new THREE.Color(0xffc180), ember = new THREE.Color(0xff843c);
  const burned = new THREE.Color(0x703c23);
  const position = new THREE.Vector3(), rotation = new THREE.Euler(), quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3(), matrix = new THREE.Matrix4(), color = new THREE.Color();

  function joint(parent, x, y, z) {
    const bone = new THREE.Bone();
    bone.position.set(x, y, z);
    parent.add(bone);
    return bone;
  }
  function part(bone, role, p, s, r = [0, 0, 0], detail = false) {
    parts.push({
      bone, role, detail,
      matrix: new THREE.Matrix4().compose(position.set(...p), quaternion.setFromEuler(rotation.set(...r)), scale.set(...s))
    });
  }
  const hips = joint(root, 0, .88, 0);
  const chest = joint(hips, 0, .13, 0);
  const neck = joint(chest, 0, .51, .025);
  part(hips, 'pants', [0, 0, 0], [.43, .22, .28]);
  part(chest, 'coat', [0, .2, 0], [.54, .47, .33]);
  part(chest, 'shadow', [0, .047, .003], [.41, .20, .28]);
  part(chest, 'trim', [0, -.052, .02], [.45, .073, .29]);
  part(chest, 'accent', [-.108, .287, .171], [.115, .037, .019], [0, 0, .06], true);
  part(chest, 'shadow', [.11, .22, .166], [.092, .105, .026], [0, 0, -.13], true);
  part(neck, 'skin', [0, .17, .017], [.33, .36, .33], [.08, 0, 0]);
  part(neck, 'skin', [0, .042, .052], [.246, .19, .24], [0, 0, -.05]);
  part(neck, 'shadow', [-.014, .316, -.045], [.318, .09, .26], [0, 0, .09], true);
  part(neck, 'socket', [0, .052, .169], [.132, .042, .028], [0, 0, -.09], true);
  part(neck, 'skin', [0, .167, .184], [.065, .078, .06], [.14, 0, 0], true);

  const arms = [], elbows = [], thighs = [], knees = [];
  for (const side of [-1, 1]) {
    const shoulder = joint(chest, side * .28, .345, 0);
    const elbow = joint(shoulder, 0, -.322, 0);
    const thigh = joint(hips, side * .138, -.05, 0);
    const knee = joint(thigh, 0, -.405, 0);
    const sleeve = side < 0 ? 'coat' : 'shadow';
    part(shoulder, sleeve, [0, -.145, 0], [.19, .36, .205]);
    part(elbow, 'shadow', [0, -.106, 0], [.155, .265, .16]);
    part(elbow, 'skin', [0, -.277, .026], [.127, .145, .15], [-.18, 0, side * .09]);
    part(thigh, 'pants', [0, -.195, 0], [.217, .45, .237]);
    part(knee, 'shadow', [0, -.169, 0], [.182, .39, .195]);
    part(knee, 'trim', [0, -.365, .055], [.199, .143, .3]);
    part(knee, 'shadow', [0, -.032, .097], [.15, .105, .051], [0, 0, side * .09], true);
    part(neck, 'socket', [side * .077, .204, .165], [.083, .061, .032], [0, 0, -side * .12], true);
    part(neck, 'eye', [side * .077, .205, .184], [.042, .026, .025]);
    arms.push(shoulder);
    elbows.push(elbow);
    thighs.push(thigh);
    knees.push(knee);
  }
  part(chest, 'flare', [0, .29, .205], [.18, .31, .13], [0, 0, -.18]);
  const shell = new THREE.InstancedMesh(geometry, matte, RULES.maxZombies * parts.length);
  const glow = new THREE.InstancedMesh(geometry, bright, RULES.maxZombies * 3);
  for (const batch of [shell, glow]) {
    batch.count = 0;
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.setColorAt(0, new THREE.Color());
    batch.instanceColor.setUsage(THREE.DynamicDrawUsage);
    parent.add(batch);
  }
  const contact = new THREE.InstancedMesh(new THREE.CircleGeometry(.46, 10),
    new THREE.MeshBasicMaterial({ color: 0x111117, transparent: true, opacity: .29, depthWrite: false }),
    RULES.maxZombies);
  contact.frustumCulled = false;
  contact.count = 0;
  contact.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(contact);
  const sphere = new THREE.Sphere(new THREE.Vector3(), 1.28);
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const one = new THREE.Vector3(1, .78, 1);

  function draw(enemies, time, alpha, camera, frustum, detailed) {
    let bodies = 0, highlights = 0, shadows = 0;
    for (const enemy of enemies) {
      const x = enemy.previousX + (enemy.x - enemy.previousX) * alpha;
      const z = enemy.previousZ + (enemy.z - enemy.previousZ) * alpha;
      sphere.center.set(x, .94, z);
      if (!frustum.intersectsSphere(sphere)) continue;
      const near = (camera.position.x - x) ** 2 + (camera.position.z - z) ** 2 < (detailed ? 21 : 10) ** 2;
      const phase = enemy.state;
      const progress = enemy.duration ? 1 - enemy.remaining / enemy.duration : 0;
      const stride = Math.sin(enemy.stride), stagger = phase === 'stagger' ? Math.sin(progress * Math.PI) : 0;
      const death = phase === 'dying' ? 1 - (1 - progress) ** 2 : 0;
      const windup = phase === 'windup' ? progress : 0;
      const swing = phase === 'recovery' ? Math.max(0, 1 - progress * 3.5) : 0;
      const walk = enemy.walk;
      const activeArm = enemy.avoidSide < 0 ? 0 : 1;
      root.position.set(x, enemyHeight(enemy) + .08 * death, z);
      root.rotation.set(-1.52 * death, enemy.heading, .12 * enemy.avoidSide * death, 'YXZ');
      hips.position.y = .88 + Math.abs(stride) * .039 * walk;
      hips.rotation.z = stride * walk * .059;
      chest.rotation.set(.12 + windup * .19 + swing * .22 - stagger * .27, -.27 * windup * enemy.avoidSide,
        .075 * enemy.avoidSide + Math.cos(enemy.stride) * .062 * walk);
      neck.rotation.set(-.11 - windup * .2 + .17 * stagger, .12 * Math.sin(time * 1.7 + enemy.id), -.1 * enemy.avoidSide);
      for (let side = 0; side < 2; side++) {
        const wave = side === 0 ? stride : -stride;
        const power = side === activeArm ? 1 : .52;
        arms[side].rotation.set(-.46 - wave * .4 * walk + windup * .93 * power - swing * 1.5 * power - death * .5,
          0, side === 0 ? -.21 - windup * .35 : .21 + windup * .35);
        elbows[side].rotation.x = -.24 - Math.max(0, wave) * .29 * walk - windup * .72 * power;
        thighs[side].rotation.x = wave * .49 * walk + death * .2;
        knees[side].rotation.x = Math.max(0, -wave) * .63 * walk + death * .22;
      }
      root.updateMatrixWorld(true);
      const palette = colorSets[enemy.variant];
      for (const part of parts) {
        const { role } = part;
        if ((part.detail && !near) || (role === 'flare' && (!enemy.burn || death > .55))) continue;
        matrix.multiplyMatrices(part.bone.matrixWorld, part.matrix);
        if (role === 'eye' || role === 'flare') {
          const lamp = role === 'flare' ? ember : phase === 'windup' ? warning : eye;
          color.copy(lamp).multiplyScalar(role === 'flare' ? .85 + Math.sin(time * 14 + enemy.id) * .13 : 1);
          glow.setMatrixAt(highlights, matrix);
          glow.setColorAt(highlights++, color);
        } else {
          color.copy(palette[role] || (role === 'socket' ? socket : trim));
          if (enemy.burn) color.lerp(burned, .31);
          if (stagger) color.multiplyScalar(1 + stagger * .29);
          shell.setMatrixAt(bodies, matrix);
          shell.setColorAt(bodies++, color);
        }
      }
      if (near && phase !== 'spawning') {
        matrix.compose(position.set(x, .019, z), flat, one);
        contact.setMatrixAt(shadows++, matrix);
      }
    }
    shell.count = bodies;
    glow.count = highlights;
    contact.count = shadows;
    for (const batch of [shell, glow]) {
      if (!batch.count) continue;
      batch.instanceMatrix.clearUpdateRanges();
      batch.instanceMatrix.addUpdateRange(0, batch.count * 16);
      batch.instanceColor.clearUpdateRanges();
      batch.instanceColor.addUpdateRange(0, batch.count * 3);
      batch.instanceMatrix.needsUpdate = true;
      batch.instanceColor.needsUpdate = true;
    }
    if (shadows) contact.instanceMatrix.needsUpdate = true;
  }
  return draw;
}

const VIEW_PROFILES = {
  compact: { length: .34, width: .105, height: .09, stock: 0, magazine: .139, barrel: .13 },
  smg: { length: .52, width: .141, height: .121, stock: .11, magazine: .19, barrel: .11 },
  rifle: { length: .67, width: .136, height: .127, stock: .23, magazine: .18, barrel: .19 },
  shotgun: { length: .69, width: .147, height: .114, stock: .23, magazine: .086, barrel: .24 },
  lmg: { length: .77, width: .185, height: .158, stock: .26, magazine: .20, barrel: .19 },
  precision: { length: .83, width: .132, height: .116, stock: .28, magazine: .11, barrel: .24 },
  special: { length: .61, width: .185, height: .161, stock: .17, magazine: .14, barrel: .12 }
};

export function makeViewModel(THREE, camera, sprite) {
  const root = new THREE.Group();
  root.renderOrder = 3;
  camera.add(root);
  const shape = beveledSolid(THREE), unitBox = new THREE.BoxGeometry(), tube = new THREE.CylinderGeometry(1, 1, 1, 10);
  const tintMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: false, depthWrite: false });
  const steel = new THREE.Color(0x586a72), dark = new THREE.Color(0x2c383d), grip = new THREE.Color(0x60483b);
  const cloth = new THREE.Color(0x41574d), hand = new THREE.Color(0x2b3a3a);
  const cuff = new THREE.Color(0x677971), metalEdge = new THREE.Color(0x788890);
  const accent = new THREE.MeshLambertMaterial({ color: 0x8bd4cf, depthTest: false, depthWrite: false });
  const lit = new THREE.MeshBasicMaterial({ color: 0x88fff2, depthTest: false, depthWrite: false });
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sprite, color: 0xffdb9d, depthTest: false, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false
  }));
  flash.renderOrder = 5;
  flash.visible = false;
  root.add(flash);

  function piece(group, shape, tint, position, size, rotation) {
    const mesh = addMesh(THREE, group, shape, tint.isMaterial ? tint : tintMaterial, position, size, rotation);
    if (tint.isColor) mesh.userData.tint = tint;
    return mesh;
  }
  function finish(group) {
    batchMeshes(THREE, group, (point, color, mesh) => {
      if (mesh.userData.tint) color.copy(mesh.userData.tint);
      else color.setRGB(1, 1, 1);
    });
  }
  const support = new THREE.Group();
  support.renderOrder = 3;
  root.add(support);
  piece(support, shape, cloth, [-.161, -.17, .077], [.15, .15, .49], [.24, .07, .13]);
  piece(support, shape, cuff, [-.137, -.174, -.034], [.153, .147, .04], [.24, .07, .13]);
  piece(support, shape, hand, [-.082, -.144, -.142], [.142, .112, .19], [.15, 0, .23]);
  piece(support, shape, hand, [-.032, -.081, -.191], [.085, .092, .126], [0, -.31, -.24]);
  finish(support);
  const arm = new THREE.Group();
  arm.renderOrder = 3;
  root.add(arm);
  piece(arm, shape, cloth, [.094, -.263, .153], [.188, .169, .53], [.41, -.13, -.31]);
  piece(arm, shape, hand, [.036, -.152, -.025], [.145, .156, .203], [-.13, -.08, -.1]);
  piece(arm, shape, cuff, [.075, -.218, .092], [.177, .135, .041], [.39, -.12, -.28]);
  piece(arm, unitBox, accent, [.139, -.231, .007], [.019, .049, .088], [0, -.18, -.25]);
  finish(arm);
  const models = new Map();
  let current, currentId = '', aim = 0, kick = 0, pulse = 0, sway = 0;
  let lastTime = 0;

  function build(type) {
    const config = VIEW_PROFILES[type];
    const { length, width, height, stock, magazine, barrel } = config;
    const group = new THREE.Group(), receiver = new THREE.Group(), mag = new THREE.Group();
    group.renderOrder = receiver.renderOrder = mag.renderOrder = 3;
    root.add(group);
    group.add(receiver, mag);
    piece(receiver, shape, steel, [0, 0, -.08 - length * .38], [width, height, length]);
    for (const x of [-width * .43, width * .43]) {
      piece(receiver, unitBox, metalEdge, [x, height * .18, -.105 - length * .37], [.010, .008, length * .79]);
    }
    piece(receiver, shape, dark, [0, -.05, -.09 - length * .3], [width * .91, height * .51, length * .94]);
    piece(receiver, shape, grip, [0, -.145, .013], [width * .79, .19, .128], [-.24, 0, 0]);
    piece(receiver, unitBox, dark, [0, -.106, -.09], [width * .43, .028, .151]);
    if (stock) piece(receiver, shape, grip, [0, -.03, .06 + stock * .29], [width * .72, .142, stock]);
    piece(mag, shape, dark, [0, -.083 - magazine * .46, type === 'compact' ? .01 : -.18],
      [width * (type === 'lmg' ? 1.24 : .7), magazine, type === 'lmg' ? .29 : .139], [-.098, 0, 0]);
    const end = -.08 - length * .88;
    const barrels = type === 'shotgun' ? [-.029, .029] : [0];
    for (const x of barrels) {
      piece(receiver, tube, dark, [x, .012, end - barrel * .31], [.031, barrel, .031], [Math.PI / 2, 0, 0]);
      piece(receiver, tube, steel, [x, .012, end - barrel * .72], [.036, .046, .036], [Math.PI / 2, 0, 0]);
      piece(receiver, tube, dark, [x, .012, end - barrel * .75], [.0245, .048, .0245], [Math.PI / 2, 0, 0]);
    }
    for (let i = 0; i < 5; i++) {
      piece(receiver, unitBox, dark, [0, height * .49, -.23 - i * length * .105],
        [width * .86, .022, type === 'compact' ? .014 : .024]);
    }
    for (const x of [-.022, .022]) {
      piece(receiver, unitBox, steel, [x, height * .66, -.055], [.013, .037, .057]);
    }
    piece(receiver, unitBox, accent, [0, height * .63, end + .04], [.021, .041, .037]);
    piece(receiver, unitBox, accent, [-width * .5, -.005, -.102], [.008, .021, .075]);
    if (type === 'precision') {
      piece(receiver, tube, dark, [0, .121, -.27], [.048, .29, .048], [Math.PI / 2, 0, 0]);
      piece(receiver, tube, accent, [0, .121, -.125], [.039, .012, .039], [Math.PI / 2, 0, 0]);
    }
    if (type === 'special') {
      for (const x of [-width * .49, width * .49]) {
        piece(receiver, unitBox, lit, [x, .011, -.37], [.022, .034, .237]);
      }
    }
    finish(receiver);
    finish(mag);
    group.traverse(node => { if (node.isMesh) node.renderOrder = 4; });
    const model = { group, mag, end: end - barrel * .78, height, type };
    models.set(type, model);
    return model;
  }

  function select(weapon) {
    const spec = weapon.spec;
    const id = spec.id + String(weapon.upgraded);
    if (id === currentId) return;
    currentId = id;
    if (current) current.group.visible = false;
    current = models.get(spec.model) || build(spec.model);
    current.group.visible = true;
    accent.color.setHSL(weapon.upgraded ? .103 : .45 + (spec.variant % 4) * .031,
      weapon.upgraded ? .85 : .38, weapon.upgraded ? .61 : .64);
    flash.position.set(0, .014, current.end);
  }

  function draw(game, paused, reduced) {
    select(game.weapon);
    const time = game.time;
    const dt = Math.max(0, Math.min(.15, time - lastTime));
    lastTime = time;
    const p = game.player;
    aim += ((p.aim ? 1 : 0) - aim) * Math.min(1, dt * 13);
    sway += ((p.sprint ? 1 : 0) - sway) * Math.min(1, dt * 10);
    kick = Math.max(0, kick - dt * 5.6);
    pulse = Math.max(0, pulse - dt);
    const progress = game.reloadLeft ? 1 - game.reloadLeft / (game.weapon.upgraded ? game.weapon.spec.upgrade.reload : game.weapon.spec.reload) : 0;
    const dip = game.reloadLeft ? Math.sin(progress * Math.PI) : 0;
    const bob = (reduced ? .24 : 1) * Math.min(1, p.moving / 4.35);
    const stride = Math.sin(time * (p.sprint ? 13 : 9)) * bob;
    root.position.set(.267 * (1 - aim) + stride * .008, -.213 + aim * (.142 - current.height * .51) -
      dip * .136 - sway * .092 + stride * .009, -.53 + .039 * aim + .08 * kick);
    root.rotation.set(.028 + kick * .15 + dip * .31 + sway * .12, -.034 * (1 - aim) + stride * .013,
      .026 + sway * .24 + dip * .49 + stride * .026);
    support.rotation.x = dip * .54;
    support.position.z = dip * .15;
    current.mag.position.y = -.15 * dip;
    current.mag.position.x = -.03 * dip;
    flash.visible = pulse > 0 && !paused && !reduced;
    flash.scale.setScalar(.17 + .10 * kick);
    flash.material.opacity = Math.min(1, pulse / .075);
  }

  function shot(recoil) {
    kick = Math.min(1.8, kick * .7 + recoil);
    pulse = .069;
  }

  function reset() {
    lastTime = aim = sway = kick = pulse = 0;
  }
  return { draw, shot, reset };
}

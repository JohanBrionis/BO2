import { GATES, LAVA, SPAWNS, STATION, STATIONS } from '../gameplay/arena.js';
import { addMesh, batchMeshes } from './meshes.js';
import { makeFixtures } from './fixtures.js';

function canvasTexture(THREE, width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function makeWorld(THREE, scene, load, sprite) {
  const outdoor = new THREE.Group(), hall = new THREE.Group();
  const compact = new THREE.Group();
  compact.visible = false;
  scene.add(outdoor, hall);
  scene.add(compact);
  const box = new THREE.BoxGeometry();
  const base = (color, map) => new THREE.MeshLambertMaterial({ color, vertexColors: true, map: map || null });
  const prop = color => new THREE.MeshLambertMaterial({ color });
  const basic = color => new THREE.MeshBasicMaterial({ color });
  const asphalt = load('textures/pista-cuarteada.webp', 2.8, 3.1);
  const concrete = load('textures/muros-terminal.webp', 2.8, 1.0);
  const rust = load('textures/oxidized-metal.svg', 1.4, 1.5);
  const materials = {
    asphalt: base(0xb5babc, asphalt), paving: base(0xbcbfb3, concrete),
    wall: base(0x99a59e, concrete), beam: base(0x414c50), rust: base(0xab886c, rust),
    metal: base(0x53626a), tile: base(0x687b7e), darkGlass: base(0x415254),
    paint: base(0xb59a56), sign: base(0x293635)
  };
  const warm = basic(0xffc479), cool = basic(0x7ee1db), off = basic(0x3f4a47);
  const gateMaterial = prop(0x62666a), trim = prop(0x262e2e);
  const lampPools = [];
  const gateMeshes = new Map();
  const surfaceMeshes = [], detailedSurfaces = new Map();
  let highProfile = false;
  const fixtures = makeFixtures(THREE, scene, load);
  const texts = [];

  function kit(group, position, size, material, rotation) {
    const item = addMesh(THREE, group, box, material, position, size, rotation);
    return item;
  }
  function fixed(position, size, material, rotation, inside = false, shadow = false) {
    const mesh = kit(inside ? hall : outdoor, position, size, material, rotation);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return mesh;
  }
  const shadeSpots = [
    [-7, -2.1, .39, .26, .06], [6, -3, .12, .27, .33],
    [0, 3.6, .12, .24, .28], [-7.5, -8, .27, .17, .06], [0, 4.8, .51, .17, .02]
  ];
  function tint(point, color) {
    const shade = .61 + Math.min(.29, Math.max(0, point.y) * .072);
    let r = shade * .95, g = shade, b = shade * 1.03;
    for (const [x, z, dr, dg, db] of shadeSpots) {
      const distance = (point.x - x) ** 2 + (point.z - z) ** 2;
      const light = 1 / (1 + .20 * distance);
      r += light * dr; g += light * dg; b += light * db;
    }
    color.setRGB(r, g, b);
  }
  // These collision proxies have separate, fitted furniture meshes.
  const fitted = new Set(STATIONS.filter(s => ['box', 'upgrade', 'perk', 'barricade'].includes(s.kind)).map(s => s.id));
  for (const solid of STATION) {
    if (fitted.has(solid.id) || (solid.x === -5.7 && solid.z === -4.38) ||
        (solid.x === -8.9 && solid.z === 7.7) || (solid.x === -12.65 && solid.z === 10.7) ||
        (solid.x === 12.85 && solid.z === 6.6)) continue;
    fixed([solid.x, solid.y, solid.z], [solid.w, solid.h, solid.d], materials[solid.material],
      undefined, solid.z < -2.1 && Math.abs(solid.x) < 11, solid.h > 1.6 || solid.y > 4.2);
  }
  // The asphalt stops at the trench. Rim slabs and the recessed lava cover the cut.
  for (const [x, z, width, depth] of [[-9.43, 0, 13.14, 31.8], [9.43, 0, 13.14, 31.8],
    [0, -6.58, 5.72, 19.04], [0, 11.27, 5.72, 9.48]]) {
    fixed([x, -.31, z], [width, .59, depth], materials.asphalt);
  }
  fixed([0, -.092, -6.64], [19.93, .168, 8.7], materials.paving, undefined, true);
  fixed([0, -.083, -1.52], [9.12, .15, .68], materials.paving);
  fixed([0, -.052, 1.12], [18.8, .07, .86], materials.paving);
  for (const x of [-5.96, 5.96]) {
    fixed([x, -.037, 4.63], [1.37, .055, 11.7], materials.paving);
    for (let i = 0; i < 9; i++) {
      fixed([x * .872, -.002, i * 1.14 - .1], [.075, .016, .53], materials.paint);
    }
  }
  for (let i = 0; i < 7; i++) fixed([.345 * (i - 3), -.002, -.5], [.175, .013, .56], materials.paint);

  // The facade is a rhythm of glazed panels, grout, steel frames and lamps.
  for (const x of [-8.42, -5.4, -2.8, 2.8, 5.4, 8.42]) {
    fixed([x, 1.09, -1.787], [2.13, 1.24, .053], materials.tile);
    fixed([x, 2.24, -1.778], [2.17, .96, .052], materials.darkGlass);
    for (const y of [1.79, 2.24, 2.69]) fixed([x, y, -1.734], [2.24, .038, .04], materials.metal);
    for (const dx of [-1.09, -.47, .2, 1.09]) fixed([x + dx, 2.24, -1.733], [.039, .99, .039], materials.metal);
    for (const y of [.67, 1.1, 1.53]) fixed([x, y, -1.754], [2.13, .017, .016], materials.beam);
  }
  for (const x of [-1.25, 1.25]) fixed([x, 1.51, -1.8], [.15, 3.02, .28], materials.metal);
  for (const y of [3.26, 3.81]) fixed([0, y, -1.72], [20.28, .058, .077], materials.metal);
  fixed([0, 4.12, -1.71], [20.44, .039, .049], cool);
  fixed([0, 4.465, 5.92], [21.59, .045, .045], cool);
  fixed([0, 4.465, 1.251], [21.59, .035, .045], cool);
  for (const x of [-7.4, -3.6, 3.6, 7.4]) {
    fixed([x, 4.406, 3.6], [.58, .065, .26], materials.metal);
    fixed([x, 4.351, 3.6], [.44, .043, .148], x < 0 ? warm : cool);
  }
  for (const x of [-9.4, -6.4, -3.2, 0, 3.2, 6.4, 9.4]) {
    fixed([x, 4.423, 3.6], [.114, .135, 4.43], materials.metal);
  }
  for (const x of [-7.68, -4.0, 4.0, 7.68]) {
    fixed([x, 3.006, -1.77], [.31, .15, .15], materials.metal);
    fixed([x, 2.972, -1.675], [.20, .061, .064], x < 0 ? warm : cool);
  }
  for (const x of [-6.9, 0, 6.9]) {
    fixed([x, 3.86, -6.36], [.8, .088, .27], materials.beam, undefined, true);
    fixed([x, 3.80, -6.36], [.6, .066, .21], warm, undefined, true);
  }
  for (const x of [-15.75, 15.75]) {
    for (let z = -12; z <= 13; z += 4.5) {
      fixed([x, 2.05, z], [.118, 4.1, .158], materials.metal);
      fixed([x, 2.86, z], [.136, .11, 1.78], materials.rust, [0, 0, z > 0 ? -.15 : .15]);
    }
  }
  for (const [x, z, angle] of [[-12.2, 5.2, .18], [11.45, 9.8, -.29], [-4.2, -12.8, -.2], [9.5, -13.1, .4]]) {
    fixed([x, .105, z], [.88, .21, .58], materials.rust, [.11, angle, -.06]);
    fixed([x - .43, .046, z + .28], [.33, .09, .37], materials.beam, [0, angle + .22, 0]);
  }
  for (const z of [2.17, 7.42]) {
    for (let i = 0; i < 9; i++) {
      fixed([(i - 4) * .184, -.004, z], [.072, .019, .38], materials.metal);
    }
  }
  function sign(label, position, size, color, yaw = 0) {
    texts.push({ label, position, size, yaw, color });
  }
  sign('TERMINAL CERO', [0, 3.55, -1.494], [6.32, .55], '#b8f2d8');
  sign('ANDÉN 01', [-6.88, 4.63, 6.045], [2.50, .21], '#b4e9dc');
  sign('SALA DE ESPERA', [0, 3.26, -10.68], [5.1, .42], '#e2c790');
  sign('PASO OESTE', [-9.64, 3.35, -4.68], [2.16, .28], '#edaa66', Math.PI / 2);
  sign('PASO ESTE', [9.65, 3.35, -4.68], [2.16, .28], '#edaa66', -Math.PI / 2);
  fixed([5.15, 1.38, 3.825], [.46, .34, .054], materials.paint);
  sign('FALLA', [5.15, 1.38, 3.86], [.43, .18], '#ffc078');

  for (const gate of GATES) {
    const group = new THREE.Group();
    group.position.set(gate.x, 0, gate.z);
    scene.add(group);
    kit(group, [0, gate.y, 0], [gate.w, gate.h, gate.d], gateMaterial);
    for (let y = .22; y < 2.8; y += .20) kit(group, [0, y, 0], [gate.w + .075, .038, gate.d + .02], trim);
    kit(group, [0, 1.08, 0], [gate.w + .086, .085, gate.d + .046], off);
    batchMeshes(THREE, group);
    gateMeshes.set(gate.id, group);
  }

  for (const station of STATIONS) {
    if (station.kind === 'perk' || station.kind === 'gate' || station.kind === 'barricade') continue;
    if (station.kind === 'box') {
      sign('DEPÓSITO', [station.x, .62, station.z + .446], [.72, .164], '#b3dbbd');
      continue;
    }
    if (station.kind === 'upgrade') {
      sign('TALLER', [station.x, 1.54, station.z - .076], [.78, .118], '#ffdfab');
      continue;
    }
    const solid = STATION.find(piece => piece.id === station.id);
    const { x, z } = station;
    const front = station.id === 'ammo' ? -1 : 1;
    const name = { rifle: 'PASO 16', shotgun: 'DUPLA 2', ammo: 'MUNICIÓN' }[station.id];
    fixed([x, solid.h - .15, z + front * solid.d * .51], [solid.w * .86, .18, .04], materials.sign);
    fixed([x, solid.h - .36, z + front * solid.d * .52], [.21, .04, .036], front === 1 ? cool : warm);
    sign(name, [x, solid.h - .15, z + front * (solid.d * .51 + .028)], [solid.w * .83, .155],
      '#f4d296', front === 1 ? 0 : Math.PI);
  }

  const compactMatte = new THREE.MeshLambertMaterial({ vertexColors: true });
  const compactGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (const chunk of [outdoor, hall]) {
    for (const mesh of chunk.children) {
      const clone = mesh.clone();
      if (!mesh.material.map) {
        clone.material = mesh.material.isMeshBasicMaterial ? compactGlow : compactMatte;
        clone.userData.tint = mesh.material.color;
      }
      compact.add(clone);
    }
  }
  batchMeshes(THREE, compact, (point, color, mesh) => {
    if (mesh.material.isMeshBasicMaterial) color.setRGB(1, 1, 1);
    else tint(point, color);
    if (mesh.userData.tint) color.multiply(mesh.userData.tint);
  });
  compact.matrixAutoUpdate = false;

  batchMeshes(THREE, outdoor, (point, color, mesh) => {
    if (mesh.material.vertexColors) tint(point, color);
    else color.setRGB(1, 1, 1);
  });
  batchMeshes(THREE, hall, (point, color, mesh) => {
    if (mesh.material.vertexColors) tint(point, color);
    else color.setRGB(1, 1, 1);
  });
  for (const group of [outdoor, hall]) {
    for (const mesh of group.children) {
      const name = Object.keys(materials).find(key => materials[key] === mesh.material);
      if (name) surfaceMeshes.push({ mesh, name });
    }
  }
  outdoor.matrixAutoUpdate = hall.matrixAutoUpdate = false;

  const textHeight = 54;
  const signAtlasHeight = THREE.MathUtils.ceilPowerOfTwo(texts.length * textHeight);
  const signs = canvasTexture(THREE, 512, signAtlasHeight, (ctx, w) => {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    texts.forEach(({ label, size, color }, i) => {
      const y = i * textHeight;
      const width = Math.min(w, Math.max(90, Math.round(textHeight * size[0] / size[1])));
      texts[i].width = width;
      ctx.fillStyle = '#193332';
      ctx.fillRect(0, y, width, textHeight);
      ctx.strokeStyle = '#5f8478';
      ctx.lineWidth = 1;
      ctx.strokeRect(4, y + 4, width - 8, textHeight - 8);
      let px = 39;
      ctx.font = 'bold ' + px + 'px sans-serif';
      if (ctx.measureText(label).width > width - 18) {
        px = Math.floor(px * (width - 18) / ctx.measureText(label).width);
        ctx.font = 'bold ' + px + 'px sans-serif';
      }
      ctx.fillStyle = color;
      ctx.fillText(label, width / 2, y + textHeight / 2 + 1);
    });
  });
  const signage = new THREE.MeshBasicMaterial({ map: signs, toneMapped: false });
  const signGroup = new THREE.Group();
  scene.add(signGroup);
  texts.forEach(({ position, size, yaw, width }, i) => {
    const shape = new THREE.PlaneGeometry(...size);
    const uv = shape.attributes.uv;
    for (let v = 0; v < uv.count; v++) {
      uv.setXY(v, (.5 + uv.getX(v) * (width - 1)) / 512, 1 - (i * textHeight + .5 + (1 - uv.getY(v)) * (textHeight - 1)) / signAtlasHeight);
    }
    const mesh = addMesh(THREE, signGroup, shape, signage, position, undefined, [0, yaw, 0]);
    mesh.userData.temporary = true;
  });
  batchMeshes(THREE, signGroup);

  const magma = load('textures/falla-basaltica.webp', 1.12, 1.08);
  const molten = new THREE.MeshBasicMaterial({ map: magma, color: 0xffe2b9, toneMapped: false });
  const rock = prop(0x464041);
  rock.vertexColors = true;
  // An irregular broken lip follows the damage ellipse. Its outer corners meet
  // the rectangular cut in the asphalt so the sky cannot show through the road.
  const rimPositions = [], rimColors = [], rimIndices = [], segments = 40;
  const ringColors = [[.62,.59,.55], [.44,.37,.33], [.67,.28,.12]];
  for (let i = 0; i < segments; i++) {
    const a = i * Math.PI * 2 / segments, dx = Math.cos(a), dz = Math.sin(a);
    const jitter = Math.sin(i * 7.17) * .040 + Math.sin(i * 3.91) * .028;
    const outside = Math.min(3.06 / Math.max(.001,Math.abs(dx)), 2.15 / Math.max(.001,Math.abs(dz)));
    rimPositions.push(dx * outside, -.010, dz * outside,
      dx * (LAVA.rx + .21 + jitter), .004 + jitter * .36, dz * (LAVA.rz + .15 + jitter),
      dx * (LAVA.rx + jitter), -.171, dz * (LAVA.rz + jitter));
    for (const color of ringColors) for (const value of color) rimColors.push(value * (.98 + jitter));
    const next = (i + 1) % segments;
    for (let j = 0; j < 2; j++) {
      const b = 3*i+j, n = 3*next+j;
      rimIndices.push(b,b+1,n, n,b+1,n+1);
    }
  }
  const rim = new THREE.BufferGeometry();
  rim.setAttribute('position', new THREE.Float32BufferAttribute(rimPositions,3));
  rim.setAttribute('color', new THREE.Float32BufferAttribute(rimColors,3));
  rim.setIndex(rimIndices);
  rim.computeVertexNormals();
  addMesh(THREE, scene, rim, rock, [LAVA.x,0,LAVA.z]);
  addMesh(THREE, scene, new THREE.CircleGeometry(1, 40), molten,
    [LAVA.x, -.145, LAVA.z], [LAVA.rx+.12, LAVA.rz+.12, 1], [-Math.PI / 2, 0, 0]);

  const poolTexture = canvasTexture(THREE, 64, 64, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,.82)');
    gradient.addColorStop(.55, 'rgba(255,255,255,.24)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  });
  function pool(x, z, size, tint, opacity) {
    const material = new THREE.MeshBasicMaterial({
      map: poolTexture, color: tint, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const mesh = addMesh(THREE, scene, new THREE.PlaneGeometry(size, size * .74), material,
      [x, .006, z], undefined, [-Math.PI / 2, 0, 0]);
    lampPools.push(mesh);
    return mesh;
  }
  const lavaGlow = pool(0, 4.8, 6.55, 0xff7f38, .49);
  pool(-6.9, -.85, 5.1, 0xcf925a, .45);
  pool(5.1, -.31, 5.75, 0x75cfd7, .38);
  pool(0, -6.62, 6.88, 0xd09a68, .38);
  const fogLayer = new THREE.Sprite(new THREE.SpriteMaterial({
    map: load('sprites/fog-wisp.svg'), color: 0x95b0ac, opacity: .15, transparent: true, depthWrite: false
  }));
  fogLayer.position.set(-2, .35, 3.16);
  fogLayer.scale.set(10, 1.75, 1);
  scene.add(fogLayer);
  const wetGround = new THREE.Group();
  wetGround.visible = false;
  scene.add(wetGround);
  const wetTile = new THREE.MeshStandardMaterial({ color: 0x293236, metalness: .34,
    roughness: .17, transparent: true, opacity: .69, depthWrite: false });
  const wetShape = new THREE.CircleGeometry(1, 12);
  for (const [x, z, w, h] of [[-4.8, 8.2, 1.5, .53], [6.67, 6.12, 2.1, .83], [-3.9, -4.4, 1.8, .65]]) {
    addMesh(THREE, wetGround, wetShape, wetTile, [x, .004, z], [w, h, 1], [-Math.PI / 2, 0, 0]);
  }
  const drops = new THREE.Group();
  const dropTint = basic(0x93fde4), dropBase = prop(0x2c4245);
  kit(drops, [0, .025, 0], [.27, .39, .23], dropBase);
  kit(drops, [0, .03, .13], [.16, .11, .049], dropTint);
  kit(drops, [0, .196, 0], [.29, .054, .25], dropTint);
  const beacon = addMesh(THREE, drops, new THREE.TorusGeometry(.28, .023, 5, 16), dropTint,
    [0, -.17, 0], undefined, [-Math.PI / 2, 0, 0]);
  beacon.scale.y = .8;
  drops.visible = false;
  scene.add(drops);

  const beamTexture = canvasTexture(THREE, 64, 128, (ctx, w, h) => {
    const field = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const height = y / h, center = Math.abs(x / w * 2 - 1);
      const shade = Math.max(0, 1 - center / (.16 + height * .85)) ** 1.28;
      const i = (y * w + x) * 4;
      field.data[i] = field.data[i + 1] = field.data[i + 2] = 255;
      field.data[i + 3] = 209 * shade * (1 - height) ** 1.1;
    }
    ctx.putImageData(field, 0, 0);
  });
  const beams = [];
  for (const [x, y, z, color] of [[-6.9, 1.9, -6.36, 0xffc68f], [-7.4, 2.17, 3.6, 0xffa55e], [7.4, 2.17, 3.6, 0x8ad5ee]]) {
    const beamMaterial = new THREE.MeshBasicMaterial({ map: beamTexture, color, transparent: true,
      opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending });
    const beam = addMesh(THREE, scene, new THREE.PlaneGeometry(3.1, y * 2), beamMaterial, [x, y, z]);
    beam.visible = false;
    beams.push(beam);
  }

  function surfaces(next) {
    if (highProfile === next) return;
    highProfile = next;
    wetGround.visible = next;
    if (highProfile && detailedSurfaces.size === 0) {
      const ground = asphalt;
      const plaster = concrete;
      const alloy = load('textures/acero-oxidado.webp', 2.1, 1.4);
      const maps = {
        asphalt: [ground, .94, .03, .094], paving: [plaster, .65, .06, .063], wall: [plaster, .79, .06, .048],
        metal: [alloy, .53, .37, .051], rust: [alloy, .81, .26, .066], beam: [alloy, .71, .17, .041],
        tile: [plaster, .46, .13, .023], darkGlass: [null, .23, .32, 0]
      };
      for (const [key, [map, roughness, metalness, bumpScale]] of Object.entries(maps)) {
        detailedSurfaces.set(key, new THREE.MeshStandardMaterial({
          color: materials[key].color, vertexColors: true, map, bumpMap: map, bumpScale, roughness, metalness
        }));
      }
    }
    for (const { mesh, name } of surfaceMeshes) {
      mesh.material = (highProfile && detailedSurfaces.get(name)) || materials[name];
    }
  }

  function setDetails(details) {
    compact.visible = !details;
    outdoor.visible = hall.visible = details;
  }

  const maxParticles = 33;
  const data = new Float32Array(maxParticles * 3);
  const particlePos = new THREE.BufferAttribute(data, 3).setUsage(THREE.DynamicDrawUsage);
  const grit = new THREE.BufferGeometry();
  grit.setAttribute('position', particlePos);
  grit.setDrawRange(0, 0);
  const sparks = new THREE.Points(grit, new THREE.PointsMaterial({
    color: 0xff964f, map: sprite, size: .142, opacity: .77, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  const transients = Array.from({ length: 21 }, () => ({ expiry: -1 }));
  let nextParticle = 0;
  const phases = Array.from({ length: 12 }, (_, i) => i * 1.47 % 3.43);

  function spark(x, y, z, time, burst) {
    const slot = transients[nextParticle++ % transients.length];
    const angle = nextParticle * 2.39;
    Object.assign(slot, {
      x, y, z, time, expiry: time + (burst ? .46 : .22),
      vx: Math.cos(angle) * (burst ? 2.2 : .6), vz: Math.sin(angle) * (burst ? 2.2 : .6)
    });
  }
  function effects(event, time, quality, reduced) {
    if (reduced || !quality.particles) return;
    if (event.type === 'shot' && event.impact && !event.impact.enemy) {
      const { x, y, z } = event.impact;
      spark(x, y, z, time, false);
    }
    if (event.type === 'kill' && event.burning) {
      for (let i = 0; i < (quality.particles > 8 ? 7 : 3); i++) spark(event.x, .94, event.z, time, true);
    }
  }
  function reset() {
    for (const part of transients) part.expiry = -1;
    fixtures.reset();
  }

  function draw(game, quality, settings, camera) {
    const t = game.time;
    const drift = settings.reduced ? 0 : t;
    magma.offset.set(Math.sin(drift * .48) * .007, drift * .005);
    lavaGlow.material.opacity = .47 + Math.sin(drift * 3.2) * .065;
    for (let i = 1; i < lampPools.length; i++) lampPools[i].visible = quality.details;
    fogLayer.visible = settings.fog && quality.details && !settings.reduced;
    if (fogLayer.visible) fogLayer.position.x = -2 + Math.sin(t * .28) * 1.42;
    for (let index = 0; index < beams.length; index++) {
      const beam = beams[index];
      beam.visible = highProfile && settings.fog && !settings.reduced;
      if (!beam.visible) continue;
      beam.rotation.y = Math.atan2(camera.x - beam.position.x, camera.z - beam.position.z);
      beam.material.opacity = .17 + .035 * Math.sin(t * 2.1 + index * 2.75);
    }
    for (const [id, group] of gateMeshes) group.position.y = game.gates[id].lift * 3.25;
    fixtures.draw(game, quality, settings.reduced);
    drops.visible = !!game.drop;
    if (game.drop) {
      drops.position.set(game.drop.x, .51 + Math.sin(drift * 4) * .08, game.drop.z);
      drops.rotation.y = drift * 2.06;
      dropTint.color.setHex(game.drop.kind === 'ammo' ? 0x93fde4 : 0xffba67);
    }
    if (settings.reduced || !quality.particles) {
      grit.setDrawRange(0, 0);
      return;
    }
    let count = 0;
    for (let i = 0; i < quality.particles; i++) {
      const age = (t * (1.05 + i * .043) + phases[i]) % 1.8;
      const angle = i * 2.39;
      const growth = .66 + (i % 5) * .27;
      particlePos.setXYZ(count++, Math.cos(angle) * growth + age * .16,
        -.08 + age * (.48 + i * .021), LAVA.z + Math.sin(angle) * growth * .59);
    }
    for (const part of transients) {
      if (part.expiry <= t || count >= quality.particles + 10) continue;
      const age = t - part.time;
      particlePos.setXYZ(count++, part.x + part.vx * age, part.y + age * .86, part.z + part.vz * age);
    }
    grit.setDrawRange(0, count);
    particlePos.needsUpdate = true;
  }

  function diagnostics() {
    const positions = [];
    function line(x, y, z, tx, ty, tz) { positions.push(x, y, z, tx, ty, tz); }
    for (const piece of [...STATION, ...GATES]) {
      if (!piece.walk) continue;
      const left = piece.x - piece.w / 2, right = piece.x + piece.w / 2;
      const near = piece.z - piece.d / 2, far = piece.z + piece.d / 2;
      line(left, .063, near, right, .063, near);
      line(right, .063, near, right, .063, far);
      line(right, .063, far, left, .063, far);
      line(left, .063, far, left, .063, near);
    }
    for (const [x, z] of SPAWNS) {
      line(x - .34, .19, z, x + .34, .19, z);
      line(x, .19, z - .34, x, .19, z + .34);
      line(x, .19, z, x, 1.32, z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0x56ffbc, fog: false }));
    scene.add(mesh);
    return mesh;
  }

  return { draw, effects, reset, diagnostics, surfaces, setDetails };
}

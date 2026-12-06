import { enemyHeight } from '../ai/horde.js';
import { RULES } from '../data/rules.js';

const CAPACITY = RULES.maxZombies;

// Bind pivots are in model space. Hands retain the authored pose of the
// fingers. The remaining two influences per vertex deform elbows and knees.
const BIND = [
  [-1,0,.874,.013], [0,0,1.095,-.008], [1,0,1.515,.044],
  [1,.170,1.320,.019], [3,.331,1.140,.020], [4,.453,1.016,.183],
  [1,-.170,1.320,.019], [6,-.331,1.140,.020], [7,-.453,1.016,.183],
  [0,.101,.866,.005], [9,.143,.474,.037], [10,.181,.069,.022],
  [0,-.101,.866,.005], [12,-.143,.474,.037], [13,-.181,.069,.022]
];

export function decodeInfectedMeshes(THREE, buffer) {
  const bytes = new DataView(buffer);
  if (bytes.getUint32(0, false) !== 0x55443031) throw new Error('Modelo de guardias desconocido');
  let offset = 4;
  function array(Type, count) {
    const values = new Type(buffer, offset, count);
    offset = Math.ceil((offset + values.byteLength) / 4) * 4;
    return values;
  }
  return [0, 1].map(() => {
    const count = bytes.getUint32(offset, true), indices = bytes.getUint32(offset + 4, true);
    offset += 8;
    const geometry = new THREE.BufferGeometry();
    const attr = (name, type, size, norm = false) => {
      geometry.setAttribute(name, new THREE.BufferAttribute(array(type, count * size), size, norm));
    };
    attr('position', Float32Array, 3);
    attr('normal', Int8Array, 3, true);
    attr('color', Uint8Array, 3, true);
    attr('bodySurface', Uint8Array, 1);
    attr('uv', Uint16Array, 2, true);
    attr('rigWeights', Uint8Array, 3);
    geometry.setIndex(new THREE.BufferAttribute(array(Uint16Array, indices), 1));
    // Positions are metres relative to the feet. Reject a broken export before
    // its triangles enter the scene or its visual size diverges from its hitbox.
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    if (!(min.x >= -1 && max.x <= 1 && min.z >= -1 && max.z <= 1 &&
          min.y >= -.15 && min.y < .2 && max.y >= 1.4 && max.y <= 1.95)) {
      throw new Error('Escala del modelo de infectado fuera del volumen del personaje');
    }
    return geometry;
  });
}

function bodyMaterial(THREE, skeletonMap, atlas) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas });
  material.onBeforeCompile = shader => {
    shader.uniforms.skeletonMap = { value: skeletonMap };
    shader.vertexShader = `
uniform highp sampler2D skeletonMap;
attribute vec3 rigWeights;
attribute float bodySurface;
attribute vec4 actor;
varying vec3 eyeLight;
mat4 boneTransform(float bone) {
  int x = int(bone + .5) * 4;
  int row = int(actor.x + .5);
  return mat4(texelFetch(skeletonMap, ivec2(x, row), 0), texelFetch(skeletonMap, ivec2(x + 1, row), 0),
              texelFetch(skeletonMap, ivec2(x + 2, row), 0), texelFetch(skeletonMap, ivec2(x + 3, row), 0));
}
` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader
      .replace('#include <color_vertex>', `#include <color_vertex>
        float kind = actor.y;
        if (bodySurface == 2.0) {
          if (kind < .5) vColor.xyz *= vec3(.72, .90, .82);
          else if (kind < 1.5) vColor.xyz *= vec3(1.27, .74, .53);
          else vColor.xyz *= vec3(.63, .79, 1.10);
        } else if (bodySurface == 0.0 && kind > 1.5) {
          vColor.xyz *= vec3(.74, .84, .90);
        }
        vColor.xyz = mix(vColor.xyz, vColor.xyz * vec3(1.18, .50, .45), actor.z * .65);
        vColor.xyz = mix(vColor.xyz, vColor.xyz * vec3(1.32, .53, .34), actor.w * .66);
        eyeLight = bodySurface == 4.0 ? mix(vec3(.18, .52, .43), vec3(.79, .39, .13), actor.w) : vec3(0.0);`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        mat4 pose = boneTransform(rigWeights.x);
        if (rigWeights.z < 254.5) {
          float weight = rigWeights.z / 255.0;
          pose = pose * weight + boneTransform(rigWeights.y) * (1.0 - weight);
        }
        objectNormal = mat3(pose) * objectNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed = (pose * vec4(transformed, 1.0)).xyz;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (bodySurface >= 5.0 && abs(bodySurface - (5.0 + actor.y)) > .25) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
    shader.fragmentShader = 'varying vec3 eyeLight;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', 'outgoingLight += eyeLight;\n#include <opaque_fragment>');
  };
  return material;
}

function makeRig(THREE, rows) {
  const nodes = [], offsets = [];
  const root = new THREE.Object3D(), matrix = new THREE.Matrix4();
  for (const [parent, x, y, z] of BIND) {
    const node = new THREE.Bone(), anchor = BIND[parent];
    node.position.set(x - (anchor?.[1] || 0), y - (anchor?.[2] || 0), z - (anchor?.[3] || 0));
    node.rotation.order = 'YXZ';
    (nodes[parent] || root).add(node);
    nodes.push(node);
    offsets.push(new THREE.Matrix4().makeTranslation(-x, -y, -z));
  }
  return (e, time, fade, row) => {
    const heavy = e.variant === 1, quick = e.variant === 2;
    const state = e.state, p = e.duration ? Math.min(1, Math.max(0, 1 - e.remaining / e.duration)) : 0;
    const stride = Math.sin(e.stride), gait = e.walk, beat = Math.cos(e.stride);
    const favor = e.avoidSide, stagger = state === 'stagger' ? Math.sin(p * Math.PI) : 0;
    const wind = state === 'windup' ? p : state === 'breach' ? Math.max(0, 1 - Math.abs(p - .40) * 2.5) : 0;
    const swing = state === 'recovery' ? Math.max(0, 1 - p * 3.0) :
      state === 'breach' ? Math.max(0, 1 - Math.abs(p - .73) * 5.5) : 0;
    const phase = time * (heavy ? 1.53 : 2.08) + e.id * 1.81;
    const breath = Math.sin(phase), shiver = Math.max(0, Math.sin(phase * .78) - .86) * Math.sin(time * 22 + e.id);
    nodes[0].position.y = .874 - (heavy ? .048 : .014) + Math.abs(stride) * .034 * gait - fade * .07;
    nodes[0].rotation.set(.036, stride * .08 * gait, favor * (quick ? .038 : .014) + stride * .047 * gait, 'YXZ');
    nodes[1].rotation.set((heavy ? .28 : quick ? .21 : .13) + breath * .019 + wind * .17 + swing * .22 - stagger * .34,
      -stride * gait * .18 - wind * .39 * favor + swing * .28 * favor, (quick ? .11 : .052) * favor - stride * .05 * gait);
    nodes[2].rotation.set(-.17 - wind * .18 - breath * .031 + stagger * .21 + fade * .18,
      Math.sin(phase * .56) * .15 + shiver + wind * favor * .15, -.055 * favor + shiver * .5 - stagger * .19);
    for (let side = 0; side < 2; side++) {
      const s = side === 0 ? 1 : -1, wave = stride * s;
      const arm = side === 0 ? 3 : 6, leg = side === 0 ? 9 : 12;
      const attack = s === favor ? 1 : .46;
      const reach = quick ? .63 : heavy ? .22 : .46;
      nodes[arm].rotation.set(-reach - wave * (.35 + .13 * Number(quick)) * gait + wind * .94 * attack -
        swing * 1.38 * attack - fade * .60 + stagger * .19, -s * .13 + wind * s * .11,
        -s * (.56 - (quick ? .14 : 0) - wind * .53 + swing * .17));
      nodes[arm + 1].rotation.set(-.14 - Math.max(0, wave) * .23 * gait - wind * .69 * attack,
        -s * (.18 + .09 * breath), .08 * s * gait);
      nodes[arm + 2].rotation.set(.32 + .13 * breath + swing * .39, -.05 * s, -.17 * s + shiver);
      nodes[leg].rotation.set(wave * (.40 + .13 * Number(quick)) * gait - (heavy ? .11 : .04) + .18 * fade,
        .017 * s, -s * .082 + wave * .026 * gait);
      nodes[leg + 1].rotation.set(.08 + Math.max(0, -wave) * .69 * gait + (heavy ? .09 : .01) + fade * .41, 0, .025 * s);
      nodes[leg + 2].rotation.set(-.09 - Math.max(0, -wave) * .32 * gait - fade * .18, 0, -.035 * s);
    }
    root.updateMatrixWorld(true);
    const dest = row * BIND.length * 16;
    for (let i = 0; i < nodes.length; i++) {
      matrix.multiplyMatrices(nodes[i].matrixWorld, offsets[i]).toArray(rows, dest + i * 16);
    }
  };
}

export function makeInfected(THREE, scene, fallback) {
  const width = BIND.length * 4;
  const rows = new Float32Array(width * CAPACITY * 4);
  const skeleton = new THREE.DataTexture(rows, width, CAPACITY, THREE.RGBAFormat, THREE.FloatType);
  skeleton.magFilter = skeleton.minFilter = THREE.NearestFilter;
  skeleton.needsUpdate = true;
  const pose = makeRig(THREE, rows);
  const batches = [], object = new THREE.Object3D(), sphere = new THREE.Sphere(new THREE.Vector3(), 1.62);
  const atlas = new THREE.TextureLoader().load(new URL('../../assets/models/infectados-atlas.webp', import.meta.url).href);
  atlas.flipY = false;
  atlas.colorSpace = THREE.SRGBColorSpace;
  const material = bodyMaterial(THREE, skeleton, atlas);
  const floor = new THREE.InstancedMesh(new THREE.CircleGeometry(.42, 9),
    new THREE.MeshBasicMaterial({ color: 0x121418, transparent: true, opacity: .34, depthWrite: false }), CAPACITY);
  floor.count = 0;
  floor.visible = floor.frustumCulled = false;
  floor.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(floor);
  let backup = null;
  fetch(new URL('../../assets/models/guardias.bin', import.meta.url)).then(response => {
    if (!response.ok) throw Error('HTTP ' + response.status);
    return response.arrayBuffer();
  }).then(buffer => {
    for (const geometry of decodeInfectedMeshes(THREE, buffer)) {
      const actor = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
      actor.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('actor', actor);
      const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
      mesh.count = 0;
      mesh.visible = mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      batches.push(mesh);
    }
    backup?.dispose();
    backup = null;
  }).catch(error => {
    console.warn('Modelo de los infectados en modo de respaldo.', error);
  });

  function upload(attribute, n) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, n * attribute.itemSize);
    attribute.needsUpdate = true;
  }

  return (enemies, time, alpha, camera, frustum, detailed) => {
    if (!batches.length) {
      if (enemies.length && !backup) backup = fallback();
      backup?.(enemies, time, alpha, camera, frustum, detailed);
      return;
    }
    let row = 0, shadows = 0, closeCount = 0;
    for (const mesh of batches) mesh.count = 0;
    for (const e of enemies) {
      const x = e.previousX + (e.x - e.previousX) * alpha, z = e.previousZ + (e.z - e.previousZ) * alpha;
      sphere.center.set(x, .87, z);
      if (!frustum.intersectsSphere(sphere)) continue;
      const distance = (camera.position.x - x) ** 2 + (camera.position.z - z) ** 2;
      const close = distance < (detailed ? 10 : 5.2) ** 2 && closeCount < (detailed ? 8 : 3);
      if (close) closeCount++;
      const mesh = batches[close ? 0 : 1], slot = mesh.count++;
      const death = e.state === 'dying' ? 1 - (e.remaining / e.duration) ** 2 : 0;
      pose(e, time, death, row);
      object.position.set(x, enemyHeight(e) + .105 * death, z);
      object.rotation.set(-1.43 * death, e.heading, e.avoidSide * .19 * death, 'YXZ');
      const girth = e.variant === 1 ? 1.21 : e.variant === 2 ? .93 : 1.05;
      object.scale.set(girth, 1.12, girth);
      object.updateMatrix();
      mesh.setMatrixAt(slot, object.matrix);
      mesh.geometry.attributes.actor.setXYZW(slot, row++, e.variant, Math.min(1, e.reward / 35 + death),
        Math.max(e.burn > 0 ? .8 : 0, e.state === 'windup' ? .52 : 0));
      if (distance < (detailed ? 16 : 8) ** 2 && e.state !== 'spawning') {
        object.position.set(x, .018, z);
        object.rotation.set(-Math.PI / 2, e.heading, 0, 'YXZ');
        object.scale.set(girth, .78 + death, 1);
        object.updateMatrix();
        floor.setMatrixAt(shadows++, object.matrix);
      }
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.count) continue;
      upload(mesh.geometry.attributes.actor, mesh.count);
      upload(mesh.instanceMatrix, mesh.count);
    }
    floor.count = shadows;
    floor.visible = shadows > 0;
    if (shadows) upload(floor.instanceMatrix, shadows);
    if (row) skeleton.needsUpdate = true;
  };
}

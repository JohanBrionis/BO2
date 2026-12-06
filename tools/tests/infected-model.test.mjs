import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from '../../vendor/three.module.js';
import { decodeInfectedMeshes } from '../../src/render/infectados.js';

const source = await readFile(new URL('../../assets/models/guardias.bin', import.meta.url));
const bytes = source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);

test('both infected LODs fit the actor and contain a textured head and torso', () => {
  const levels = decodeInfectedMeshes(THREE, bytes);
  assert.equal(levels.length, 2);
  assert.ok(levels[1].index.count < levels[0].index.count);
  for (const model of levels) {
    const { position, bodySurface, uv } = model.attributes;
    const face = new THREE.Box3(), coat = new THREE.Box3(), coatUV = new THREE.Box2();
    const vertex = new THREE.Vector3();
    for (const i of model.index.array) {
      if (bodySurface.getX(i) === 0 && position.getY(i) > 1.4) {
        face.expandByPoint(vertex.fromBufferAttribute(position, i));
      }
      if (bodySurface.getX(i) === 2) {
        coat.expandByPoint(vertex.fromBufferAttribute(position, i));
        coatUV.expandByPoint(new THREE.Vector2(uv.getX(i), uv.getY(i)));
      }
    }
    assert.ok(face.min.x < -.04 && face.max.x > .04 && face.max.y > 1.55);
    assert.ok(coat.min.y < 1.05 && coat.max.y > 1.27);
    assert.ok(coatUV.max.x - coatUV.min.x > .15 && coatUV.max.y - coatUV.min.y > .15);
  }
});

test('an oversized vertex is rejected before it can cover the camera', () => {
  const bad = bytes.slice(0);
  // UD01 header and two counts precede the first XYZ vertex.
  new DataView(bad).setFloat32(12, 280, true);
  assert.throws(() => decodeInfectedMeshes(THREE, bad), /Escala/);
});

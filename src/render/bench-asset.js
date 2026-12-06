import { data, vertices } from '../../assets/models/banco-anden-data.js';

// Positions are signed 16-bit, normals are signed bytes and the three pigment
// channels are sRGB bytes. Decode once so the station can instance the bench
// or bake it into a static batch using regular floating-point attributes.
let cached;

export function benchGeometry(THREE) {
  if (cached) return cached;
  const bytes = Uint8Array.from(atob(data), char => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const color = new Float32Array(vertices * 3);
  const swatch = new THREE.Color();
  for (let i = 0; i < vertices; i++) {
    const offset = i * 12;
    for (let axis = 0; axis < 3; axis++) {
      position[i * 3 + axis] = view.getInt16(offset + axis * 2, true) / 32767;
      normal[i * 3 + axis] = view.getInt8(offset + 6 + axis) / 127;
    }
    swatch.setRGB(bytes[offset + 9] / 255, bytes[offset + 10] / 255,
      bytes[offset + 11] / 255, THREE.SRGBColorSpace).toArray(color, i * 3);
  }
  const indexOffset = vertices * 12;
  const indices = new Uint16Array((bytes.length - indexOffset) / 2);
  for (let i = 0; i < indices.length; i++) indices[i] = view.getUint16(indexOffset + i * 2, true);

  cached = new THREE.BufferGeometry();
  cached.setIndex(new THREE.BufferAttribute(indices, 1));
  cached.setAttribute('position', new THREE.BufferAttribute(position, 3));
  cached.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  cached.setAttribute('color', new THREE.BufferAttribute(color, 3));
  cached.normalizeNormals();
  cached.computeBoundingSphere();
  return cached;
}

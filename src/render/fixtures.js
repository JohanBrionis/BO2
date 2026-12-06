import { STATIONS } from '../gameplay/arena.js';
import { RULES } from '../data/rules.js';
import { makeWorldWeapon } from './arsenal.js';
import { benchGeometry } from './bench-asset.js';

// Each rectangle occupies one padded cell in a single local texture atlas.
const SURFACE = { enamel: 0, wood: 1, cement: 2, rock: 3, poster: 8, board: 9, clock: 10,
  beacon: 11, glass: 12, shutter: 13, stripes: 14, steel: 15 };
const SODA = {
  vigor:   { paint: 0xcd6253, dark: 0x76342e, light: 0xff9278, tile: 4, crown: 'round' },
  pulso:   { paint: 0xcb9554, dark: 0x785029, light: 0xffdd83, tile: 5, crown: 'fin' },
  brisa:   { paint: 0x60a896, dark: 0x366a65, light: 0x99e6cf, tile: 6, crown: 'wing' },
  retorno: { paint: 0x638fb4, dark: 0x364e68, light: 0xb5dfff, tile: 7, crown: 'arch' }
};

function roundedCabinet(THREE) {
  const outline = new THREE.Shape();
  outline.moveTo(-.45, -.49);
  outline.lineTo(.45, -.49);
  outline.quadraticCurveTo(.495, -.49, .495, -.44);
  outline.lineTo(.495, .34);
  outline.quadraticCurveTo(.495, .49, .32, .49);
  outline.lineTo(-.32, .49);
  outline.quadraticCurveTo(-.495, .49, -.495, .34);
  outline.lineTo(-.495, -.44);
  outline.quadraticCurveTo(-.495, -.49, -.45, -.49);
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth: .92, bevelEnabled: true, bevelSegments: 1, bevelSize: .014, bevelThickness: .03, curveSegments: 3, steps: 1
  });
  geometry.translate(0, 0, -.46);
  // ExtrudeGeometry emits world-space UVs. Keep all faces inside their atlas cell.
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = Math.abs(normal.getZ(i)) > .6 ? position.getX(i) : position.getZ(i);
    uv.setXY(i, u + .5, position.getY(i) + .5);
  }
  return geometry;
}

// Bake decor into indexed geometry by drawing batch. Dynamic pieces use local
// coordinates, so moving the crate hinge never rewrites any vertex data.
class SurfaceBatch {
  constructor(THREE, shapes) {
    this.T = THREE;
    this.shapes = shapes;
    this.positions = []; this.normals = []; this.uvs = []; this.colors = []; this.indices = [];
    this.frame = new THREE.Matrix4(); this.matrix = new THREE.Matrix4(); this.normal = new THREE.Matrix3();
    this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.rgb = new THREE.Color();
    this.rotation = new THREE.Euler(); this.q = new THREE.Quaternion();
  }

  origin(x = 0, y = 0, z = 0, yaw = 0) {
    this.frame.makeRotationY(yaw).setPosition(x, y, z);
  }

  add(shape, tile, tint, x, y, z, width, height, depth, rx = 0, ry = 0, rz = 0) {
    const geometry = typeof shape === 'string' ? this.shapes[shape] : shape;
    const { position, normal, uv, color } = geometry.attributes;
    this.matrix.compose(this.p.set(x, y, z), this.q.setFromEuler(this.rotation.set(rx, ry, rz)),
      this.s.set(width, height, depth)).premultiply(this.frame);
    this.normal.getNormalMatrix(this.matrix);
    this.rgb.setHex(tint);
    const offset = this.positions.length / 3;
    const col = tile % 4, row = Math.floor(tile / 4);
    for (let i = 0; i < position.count; i++) {
      this.p.fromBufferAttribute(position, i).applyMatrix4(this.matrix);
      this.positions.push(this.p.x, this.p.y, this.p.z);
      this.p.fromBufferAttribute(normal, i).applyNormalMatrix(this.normal);
      this.normals.push(this.p.x, this.p.y, this.p.z);
      const u = uv ? Math.min(1, Math.max(0, uv.getX(i))) : .5;
      const v = uv ? Math.min(1, Math.max(0, uv.getY(i))) : .5;
      this.uvs.push((col + .012 + .976 * u) / 4, (3 - row + .012 + .976 * v) / 4);
      if (color) this.colors.push(this.rgb.r * color.getX(i), this.rgb.g * color.getY(i), this.rgb.b * color.getZ(i));
      else this.colors.push(this.rgb.r, this.rgb.g, this.rgb.b);
    }
    if (geometry.index) {
      for (const i of geometry.index.array) this.indices.push(offset + i);
    } else {
      for (let i = 0; i < position.count; i++) this.indices.push(offset + i);
    }
  }

  box(...args) { this.add('box', ...args); }
  chrome(x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    this.box(SURFACE.steel, 0xe5e6d4, x, y, z, w, h, d, rx, ry, rz);
  }
  face(tile, x, y, z, w, h, tint = 0xffffff, yaw = 0) {
    this.add('plane', tile, tint, x, y, z, w, h, 1, 0, yaw);
  }

  finish(scene, material) {
    const T = this.T, geometry = new T.BufferGeometry();
    for (const [id, values, size] of [
      ['position', this.positions, 3], ['normal', this.normals, 3], ['color', this.colors, 3], ['uv', this.uvs, 2]
    ]) geometry.setAttribute(id, new T.Float32BufferAttribute(values, size));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    const mesh = new T.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    return mesh;
  }
}

function sodaCabinet(batch, lamps, station) {
  const style = SODA[station.perkId];
  if (!style) return;
  const { enamel, steel, shutter } = SURFACE;
  batch.origin(station.x, 0, station.z, station.yaw || 0);
  lamps.origin(station.x, 0, station.z, station.yaw || 0);
  batch.box(steel, 0x334544, 0, .075, 0, .91, .15, .67);
  batch.add('rounded', enamel, style.dark, 0, .97, -.015, 1.00, 1.69, .68);
  batch.add('rounded', enamel, style.paint, 0, 1.00, .232, .92, 1.62, .25);
  batch.add('rounded', steel, 0xc8c3a1, 0, 1.38, .357, .79, .63, .046);
  lamps.face(style.tile, 0, 1.38, .383, .73, .57);
  batch.add('rounded', enamel, style.dark, 0, .80, .359, .68, .32, .065);
  // Bottle hatch, coin throat, chrome lever and a fluted kick plate.
  batch.box(steel, 0x222f30, -.10, .78, .396, .36, .16, .034);
  batch.chrome(-.10, .703, .419, .39, .027, .068);
  batch.chrome(.154, .817, .402, .087, .125, .027);
  batch.box(steel, 0x263231, .154, .835, .418, .044, .012, .014);
  batch.add('cylinder', steel, 0xa59a78, .23, .771, .417, .046, .050, .046, Math.PI / 2);
  batch.face(shutter, 0, .404, .356, .66, .202, 0x9ba69a);
  for (const sign of [-1, 1]) batch.chrome(sign * .442, .925, .322, .022, 1.28, .034);
  for (const y of [.567, .603, 1.722]) batch.chrome(0, y, .353, .81, .018, .029);
  // Silhouettes stay recognizable from behind and before the label is readable.
  if (style.crown === 'round' || style.crown === 'arch') {
    batch.add('cylinder', steel, 0xd3ccac, 0, 1.82, .08, .29, .14, .29, Math.PI / 2);
    lamps.add('cylinder', enamel, style.light, 0, 1.823, .158, .232, .022, .232, Math.PI / 2);
    if (style.crown === 'arch') {
      batch.chrome(-.15, 1.833, .164, .040, .17, .037, 0, 0, -.42);
      batch.chrome(.15, 1.833, .164, .040, .17, .037, 0, 0, .42);
    }
  } else if (style.crown === 'fin') {
    for (let k = -1; k <= 1; k++) batch.chrome(k * .105, 1.80, .04, .043, .145 - Math.abs(k) * .04, .39);
    lamps.box(enamel, style.light, 0, 1.81, .242, .47, .043, .055);
  } else {
    for (const side of [-1, 1]) {
      batch.add('rounded', enamel, style.paint, side * .20, 1.80, .053, .39, .11, .22, 0, 0, side * .20);
      lamps.box(enamel, style.light, side * .20, 1.81, .177, .31, .031, .02, 0, 0, side * .20);
    }
  }
}

function fieldBench(b, l, station) {
  b.origin(station.x, 0, station.z);
  l.origin(station.x, 0, station.z);
  const { enamel, steel, shutter } = SURFACE;
  b.add('rounded', enamel, 0x49706a, 0, .43, 0, 1.15, .80, .68);
  b.box(steel, 0x707d73, 0, .85, .03, 1.22, .095, .77);
  b.box(enamel, 0x3e5350, 0, 1.08, -.232, 1.13, .40, .16);
  for (const x of [-.48, .48]) b.chrome(x, 1.30, -.23, .055, .55, .09);
  b.add('rounded', enamel, 0x566963, 0, 1.53, -.23, 1.15, .19, .29);
  l.box(enamel, 0xfbd796, 0, 1.433, -.11, .91, .027, .08);
  b.face(shutter, -.24, .43, .348, .37, .43, 0xa1a795);
  for (const y of [.25, .43, .61]) {
    b.box(steel, 0x53736f, .25, y, .348, .41, .14, .035);
    b.chrome(.25, y + .036, .377, .18, .021, .021);
  }
  b.add('cylinder', steel, 0xbaaa84, -.31, .952, .01, .20, .16, .20, Math.PI / 2);
  b.add('rounded', enamel, 0x715a46, -.09, .945, 0, .31, .12, .11);
  for (const side of [-1, 1]) b.chrome(side * .085, 1.034, .02, .043, .076, .116);
  for (let i = 0; i < 4; i++) b.chrome(-.30 + i * .2, 1.12, -.127, .015, .16 - i * .015, .018, 0, 0, i * .095);
}

function supplyChest(b, lamps, lid, station) {
  const { wood, steel, enamel } = SURFACE;
  b.origin(station.x, 0, station.z);
  lamps.origin(station.x, 0, station.z);
  for (const side of [-1, 1]) {
    b.box(steel, 0x3d4743, side * .49, .102, 0, .19, .204, .81);
    b.box(wood, 0x96866c, side * .630, .57, 0, .070, .814, .86);
    for (const z of [-.36, .36]) b.box(steel, 0x79817b, side * .650, .59, z, .067, .89, .073);
  }
  b.box(enamel, 0x273833, 0, .15, 0, 1.28, .19, .84);
  b.box(enamel, 0x203532, 0, .46, 0, 1.19, .065, .765);
  for (const face of [-1, 1]) {
    for (let i = 0; i < 4; i++) b.box(wood, i % 2 ? 0xc9b694 : 0xad9b7a, 0,
      .302 + i * .201, face * .403, 1.27, .194, .066);
    b.chrome(0, .978, face * .414, 1.36, .074, .094);
    for (const x of [-.48, .48]) {
      b.box(steel, 0x60706a, x, .61, face * .442, .096, .83, .036);
      for (const y of [.32, .57, .89]) b.add('cylinder', steel, 0xd1c4a3, x, y, face * .468, .029, .019, .029, Math.PI / 2);
    }
  }
  for (const x of [-.28, .28]) {
    b.box(steel, 0xa7a189, x, .91, .455, .077, .14, .027);
    lamps.box(enamel, 0x92dcc4, x, .927, .473, .037, .036, .01);
  }
  // The lid is modelled in hinge space, positive Z extending toward the front.
  lid.add('rounded', wood, 0xc6b395, 0, .061, .407, 1.37, .14, .89);
  lid.box(steel, 0x455650, 0, -.007, .406, 1.23, .026, .77);
  for (const x of [-.48, .48]) {
    lid.box(steel, 0x82918a, x, .131, .405, .096, .028, .849);
    lid.box(steel, 0x6f807a, x, .065, .836, .096, .143, .043);
    lid.add('cylinder', steel, 0xa19478, x, .015, -.013, .095, .17, .095, 0, 0, Math.PI / 2);
  }
  lid.box(steel, 0xa8aa8d, 0, .139, .409, .286, .026, .223, 0, Math.PI / 4);
  lid.box(enamel, 0x46756a, 0, .156, .411, .198, .009, .159, 0, Math.PI / 4);
}

function repairWindow(b, boards, station) {
  const { wood, cement, steel, stripes } = SURFACE;
  b.origin(station.x, 0, station.z, station.yaw ?? Math.PI / 2);
  boards.origin(station.x, 0, station.z, station.yaw ?? Math.PI / 2);
  for (const side of [-1, 1]) {
    b.box(cement, 0x7b8178, side * .96, 1.11, 0, .18, 2.22, .22);
    b.box(steel, 0x515e56, side * .837, 1.05, .015, .081, 1.78, .106);
  }
  b.box(cement, 0x71786d, 0, .112, 0, 2.04, .22, .26);
  b.box(steel, 0x98977e, 0, .235, .028, 1.89, .057, .32);
  b.box(cement, 0x7d857a, 0, 2.07, 0, 2.04, .28, .25);
  b.face(stripes, 0, 2.09, .135, .83, .091);
  const ends = [0];
  for (const [index, angle] of [-.09, .13, -.22, .062].entries()) {
    const y = .48 + index * .342;
    boards.box(wood, index % 2 ? 0xc2ac89 : 0xb19c79, 0, y, .086, 1.78, .186, .083, 0, 0, angle);
    for (const side of [-1, 1]) boards.add('cylinder', steel, 0x7c8479,
      side * .784, y + Math.tan(angle) * side * .784, .135, .033, .021, .033, Math.PI / 2);
    ends.push(boards.indices.length);
  }
  return ends;
}

function terminalDress(b, lights, extras, bench) {
  const { enamel, wood, cement, steel, poster, board, clock, beacon, glass, stripes, rock } = SURFACE;
  b.origin(); lights.origin(); extras.origin();
  // Recessed display windows, oxidized kick plates and projecting entrance hood.
  for (const x of [-8.42, -5.4, -2.8, 2.8, 5.4, 8.42]) {
    b.face(glass, x, 2.245, -1.746, 2.13, .952, x < 0 ? 0xc4c7ac : 0xc0d7db);
    b.box(enamel, 0xb2ac91, x, 1.71, -1.728, 2.25, .092, .16);
    b.box(cement, 0x949080, x, .225, -1.759, 2.17, .30, .11);
  }
  b.add('rounded', enamel, 0x366560, 0, 3.55, -1.67, 9.1, .82, .32);
  for (const x of [-1.18, 1.18]) {
    b.box(steel, 0x8b9a92, x, 1.54, -1.69, .12, 3.08, .14);
    lights.box(enamel, 0xd6c89e, x, 2.47, -1.612, .027, .61, .022);
  }
  for (const y of [3.20, 3.89]) b.chrome(0, y, -1.5, 8.74, .034, .056);
  // Canopy fascia is stepped with bullnose corners, soffit rafters and lamp cages.
  for (const z of [1.27, 5.94]) {
    b.box(enamel, 0x476160, 0, 4.61, z, 21.94, .25, .18);
    b.chrome(0, 4.72, z + .09, 21.83, .039, .041);
    lights.box(enamel, 0xa3ddcc, 0, 4.517, z + .103, 21.76, .026, .023);
  }
  for (const x of [-9.7, -5.15, 5.15, 9.7]) {
    b.box(cement, 0x8b9187, x, .16, 3.6, .49, .31, .52);
    for (const side of [-1, 1]) {
      b.box(steel, 0x85958a, x + side * .26, 4.11, 3.6, .078, .93, .12, 0, 0, -side * .61);
      b.box(enamel, 0x657774, x + side * .085, 2.31, 3.80, .036, 3.89, .028);
    }
    b.face(stripes, x, .762, 3.816, .255, .189);
  }
  // Old departure beacon with two faces. Its base lives beyond the lane and doors.
  b.origin(-8.65, 0, -2.32);
  lights.origin(-8.65, 0, -2.32);
  b.box(steel, 0x62756f, 0, 5.12, 0, .19, 2.04, .19);
  b.add('rounded', steel, 0x6e8980, 0, 6.48, 0, .92, 2.8, .33);
  lights.face(beacon, 0, 6.49, .173, .78, 2.49);
  lights.face(beacon, 0, 6.49, -.173, .78, 2.49, 0xffffff, Math.PI);
  b.origin(); lights.origin();
  b.box(steel, 0x384d48, -3.2, 2.31, -10.63, 1.90, 1.12, .15);
  lights.face(board, -3.2, 2.31, -10.546, 1.82, 1.034);
  b.box(enamel, 0x4e6b65, 4.85, 2.04, -10.64, .88, 1.36, .10);
  b.face(poster, 4.85, 2.04, -10.576, .78, 1.24);
  b.box(steel, 0x586761, -2.8, 2.13, -1.667, .93, 1.18, .10);
  b.face(poster, -2.8, 2.13, -1.609, .82, 1.07);
  b.add('cylinder', steel, 0xbcb99d, 1.86, 2.75, -1.64, .58, .136, .58, Math.PI / 2);
  lights.face(clock, 1.86, 2.75, -1.568, .50, .50);
  // The collision volumes here belong to the long benches and shelter plinth.
  b.origin(-5.7, 0, -4.38);
  b.add(bench, enamel, 0xffffff, 0, 0, 0, 2.60, .84, .64, 0, Math.PI);
  b.origin(-8.9, 0, 7.7);
  b.box(cement, 0x999b8b, 0, .075, 0, 2.72, .15, 1.23);
  for (const side of [-1, 1]) b.add(bench, enamel, 0xffffff, 0, .145, side * .30,
    2.54, .92, .60, 0, side > 0 ? 0 : Math.PI);
  // Weathered luggage carts. Rail frames and cases read from both ends of the yard.
  for (const [x, z] of [[-12.65, 10.7], [12.85, 6.6]]) {
    b.origin(x, 0, z);
    b.box(wood, 0x98886c, 0, .36, 0, 1.26, .15, 2.49);
    for (const dx of [-.60, .60]) for (const dz of [-.82, .82]) {
      b.add('cylinder', steel, 0x384544, dx, .23, dz, .37, .105, .37, 0, 0, Math.PI / 2);
      b.chrome(dx, .32, dz, .063, .21, .074);
    }
    for (const [dx, dz, width, height, depth, color] of [
      [-.12, -.59, .85, .73, .63, 0xaf8260], [.17, .30, .71, .63, .97, 0x687e77], [-.12, -.52, .72, .46, .50, 0x667784]
    ]) {
      const y = dz === -.52 ? 1.39 : .438 + height / 2;
      b.add('rounded', enamel, color, dx, y, dz, width, height, depth);
      for (const side of [-1, 1]) b.box(steel, 0x718076, dx + side * width * .30, y, dz,
        .044, height * 1.02, depth * 1.03);
      b.box(steel, 0x384142, dx, y + height / 2 + .033, dz, .22, .048, .053);
    }
  }
  b.origin();
  // Broken concrete and low industrial silhouettes beyond the playable perimeter.
  for (const [x,z,w,h,d] of [[-10,-20,8,5,4],[3,-22,9,3.7,4],[12,-20,5,6.2,5],
    [-21,-9,6,5.6,8],[20,-1,6,4.7,7],[22,12,5,4,5]]) {
    b.box(cement, 0x69726c, x,h/2,z,w,h,d);
    b.box(steel, 0x636c68,x,h+.09,z,w+.17,.17,d+.13);
    extras.origin(x,h,z);
    extras.add('cylinder', steel, 0x78837a, w*.25,1.1,0,.42,2.2,.42);
    extras.box(steel, 0x6b746f,-w*.19,.43,0,1.25,.86,.83);
  }
  b.origin(); extras.origin();
  for (let i=0; i<29; i++) {
    const a=i*2.399, rad=1.12+(i%7)*.094;
    const x=Math.cos(a)*2.46*rad, z=4.8+Math.sin(a)*1.68*rad;
    const s=.10+(i%5)*.034;
    b.add('shard',rock, i%3 ? 0x7a7064 : 0xa49b82, x,.018,z,s,.05+(i%3)*.053,s*1.35, .35,a,.13);
  }
  for (const x of [-5.1, 4.65]) {
    extras.origin(x,0,-7.59);
    extras.add('cylinder', steel, 0x838d82, 0, 4.53, 0, .54, .49, .54);
    extras.box(steel, 0x65736d, .55,4.55,.08,.67,.47,.72);
  }
}

export function makeFixtures(THREE, scene, load) {
  const atlas = load('textures/taller-atlas.webp');
  const shapes = { box: new THREE.BoxGeometry(), rounded: roundedCabinet(THREE),
    cylinder: new THREE.CylinderGeometry(.5, .5, 1, 12), plane: new THREE.PlaneGeometry(), shard: new THREE.IcosahedronGeometry(.55) };
  const matte = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
  const lit = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, toneMapped: false });
  const table = () => new SurfaceBatch(THREE, shapes);
  const body = table(), glow = table(), lid = table(), boards = table(), extra = table();
  terminalDress(body, glow, extra, benchGeometry(THREE));
  let chest, boardEnds = [0];
  for (const station of STATIONS) {
    if (station.kind === 'perk') sodaCabinet(body, glow, station);
    if (station.kind === 'upgrade') fieldBench(body, glow, station);
    if (station.kind === 'barricade') boardEnds = repairWindow(body, boards, station);
    if (station.kind === 'box') { chest = station; supplyChest(body, glow, lid, station); }
  }
  const main = body.finish(scene, matte);
  main.receiveShadow = true;
  glow.finish(scene, lit);
  const details = extra.finish(scene, matte);
  const shutter = boards.finish(scene, matte);
  const hinge = new THREE.Group();
  hinge.position.set(chest.x, 1.012, chest.z - .408);
  scene.add(hinge);
  lid.finish(hinge, matte);
  const prize = new THREE.Group();
  prize.position.set(chest.x, 1.49, chest.z + .066);
  scene.add(prize);
  let specId = '', prizeModel, previousTime = null, shownBoards = -1;
  function draw(game, quality, reduced) {
    const { box, time } = game;
    const dt = previousTime === null ? 0 : Math.min(.15, Math.max(0, time - previousTime));
    previousTime = time;
    const rolled = box.state === 'rolling' ? Math.max(0, 1 - box.timer / RULES.boxReveal) : 0;
    const open = box.state === 'prize' ? 1 : rolled;
    hinge.rotation.x += ((-1.54 * open) - hinge.rotation.x) * (reduced ? 1 : 1 - Math.exp(-12 * dt));
    prize.visible = box.state === 'prize' && !!box.prize;
    if (prize.visible) {
      if (specId !== box.prize.id) {
        if (prizeModel) prize.remove(prizeModel);
        prizeModel = makeWorldWeapon(THREE, box.prize);
        prize.add(prizeModel);
        specId = box.prize.id;
      }
      const drift = reduced ? 0 : time;
      prize.rotation.y = Math.PI / 2 + Math.sin(drift * .9) * .44;
      prize.position.y = 1.54 + Math.sin(drift * 3.0) * .065;
    }
    const count = game.barricade?.boards ?? 4;
    if (count !== shownBoards) {
      shutter.geometry.setDrawRange(0, boardEnds[Math.max(0, Math.min(4,count))] ?? 0);
      shownBoards = count;
    }
    details.visible = quality.details;
  }
  function reset() {
    previousTime = null;
    hinge.rotation.x = 0; prize.visible = false; shownBoards = -1;
  }
  return { draw, reset };
}

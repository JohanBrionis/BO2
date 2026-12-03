const threeResponse = await fetch(new URL('../vendor/three.module.js.gz', import.meta.url));
if (!threeResponse.ok) throw new Error('No se pudo cargar la biblioteca 3D local.');
const threeStream = threeResponse.body.pipeThrough(new DecompressionStream('gzip'));
const threeBundle = await new Response(threeStream).arrayBuffer();
const threeModuleURL = URL.createObjectURL(new Blob([threeBundle], { type: 'text/javascript' }));
const THREE = await import(threeModuleURL);
URL.revokeObjectURL(threeModuleURL);

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const isTouchDevice = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isTouchDevice ? 1.25 : 1.6));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = !isTouchDevice;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
} catch (error) {
  console.error('WebGL no está disponible en este navegador.', error);
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8d9998);
scene.fog = new THREE.FogExp2(0x7a8581, 0.022);
const camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, 0.08, 90);
const movementForward = new THREE.Vector3();
const clock = new THREE.Clock();
const world = new THREE.Group();
scene.add(world);
scene.add(camera);
scene.add(new THREE.HemisphereLight(0x9caaa9, 0x161715, 1.25));
const moon = new THREE.DirectionalLight(0x8da1a0, 1.35);
moon.position.set(-7, 15, 8);
moon.castShadow = true;
moon.shadow.mapSize.set(1024, 1024);
moon.shadow.camera.left = -18; moon.shadow.camera.right = 18; moon.shadow.camera.top = 18; moon.shadow.camera.bottom = -18;
scene.add(moon);

const mats = {
  asphalt: new THREE.MeshStandardMaterial({ color: 0x343a39, roughness: 0.98 }),
  concrete: new THREE.MeshStandardMaterial({ color: 0x77776e, roughness: 0.94 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x555750, roughness: 0.9 }),
  darkWall: new THREE.MeshStandardMaterial({ color: 0x292d2b, roughness: 0.86 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x444a47, metalness: 0.55, roughness: 0.62 }),
  rust: new THREE.MeshStandardMaterial({ color: 0x704a35, metalness: 0.35, roughness: 0.84 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xc28442, emissive: 0x6c310c, emissiveIntensity: 0.85 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x364441, roughness: 0.25, metalness: 0.35, transparent: true, opacity: 0.68 }),
  bus: new THREE.MeshStandardMaterial({ color: 0x62684f, roughness: 0.73 }),
  tarp: new THREE.MeshStandardMaterial({ color: 0x403f38, roughness: 1 }),
  bone: new THREE.MeshStandardMaterial({ color: 0xb3aa91, roughness: 0.95 }),
  enemy: new THREE.MeshStandardMaterial({ color: 0x54574a, roughness: 0.94 }),
  enemyDark: new THREE.MeshStandardMaterial({ color: 0x2d302a, roughness: 0.95 }),
  eyes: new THREE.MeshBasicMaterial({ color: 0xd06a36 })
};

// All art is loaded from the project so the game remains playable offline.
const localTextureLoader = new THREE.TextureLoader();
function applyLocalTexture(material, path, repeatX = 1, repeatY = 1, tint = 0xffffff) {
  localTextureLoader.load(new URL(path, import.meta.url).href, (texture) => {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.colorSpace = THREE.SRGBColorSpace;
    material.map = texture;
    material.color.set(tint);
    material.needsUpdate = true;
  });
}
const spriteTextures = {
  dust: localTextureLoader.load(new URL('../assets/sprites/dust.svg', import.meta.url).href),
  impact: localTextureLoader.load(new URL('../assets/sprites/impact.svg', import.meta.url).href),
  muzzle: localTextureLoader.load(new URL('../assets/sprites/muzzle-flash.svg', import.meta.url).href),
  ember: localTextureLoader.load(new URL('../assets/sprites/ember.svg', import.meta.url).href)
};
applyLocalTexture(mats.asphalt, '../assets/textures/asphalt.svg', 12, 10, 0xffffff);
applyLocalTexture(mats.concrete, '../assets/textures/concrete.svg', 5, 4, 0xffffff);
applyLocalTexture(mats.wall, '../assets/textures/concrete.svg', 2.5, 1.5, 0xd5d4c8);
applyLocalTexture(mats.rust, '../assets/textures/oxidized-metal.svg', 1.4, 1.5, 0xc3a28a);
applyLocalTexture(mats.bus, '../assets/textures/bus-paint.svg', 2.2, 1.4, 0xe7e5cf);

const viewGunMaterials={
 slide:new THREE.MeshStandardMaterial({color:0x242827,metalness:.82,roughness:.34}),
 edge:new THREE.MeshStandardMaterial({color:0x555a54,metalness:.76,roughness:.3}),
 frame:new THREE.MeshStandardMaterial({color:0x353a38,metalness:.65,roughness:.42}),
 grip:new THREE.MeshStandardMaterial({color:0x46352d,roughness:.9}),
 gripMark:new THREE.MeshStandardMaterial({color:0x201c1a,roughness:.92}),
 glove:new THREE.MeshStandardMaterial({color:0x252a27,roughness:.94}),
 sleeve:new THREE.MeshStandardMaterial({color:0x41473f,roughness:.95})
};
function viewBox(parent,size,position,material,rotation=[0,0,0]){
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),material);
 mesh.position.set(...position);mesh.rotation.set(...rotation);mesh.castShadow=false;mesh.receiveShadow=false;parent.add(mesh);return mesh;
}
const viewModel=new THREE.Group();camera.add(viewModel);
const pistol=new THREE.Group();viewModel.add(pistol);
// Original low-poly M1911-inspired first-person prop, made without extracted game assets.
viewBox(pistol,[.16,.12,.4],[0,.02,-.19],viewGunMaterials.slide);
viewBox(pistol,[.17,.026,.32],[0,-.058,-.16],viewGunMaterials.frame);
const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.027,.027,.31,12),viewGunMaterials.edge);
barrel.rotation.x=Math.PI/2;barrel.position.set(0,.025,-.29);pistol.add(barrel);
viewBox(pistol,[.12,.19,.12],[0,-.17,.035],viewGunMaterials.grip,[-.22,0,0]);
viewBox(pistol,[.012,.13,.082],[-.068,-.18,.04],viewGunMaterials.gripMark,[-.22,0,0]);
viewBox(pistol,[.012,.13,.082],[.068,-.18,.04],viewGunMaterials.gripMark,[-.22,0,0]);
for(const z of [-.32,-.27,-.22,-.17,-.12])viewBox(pistol,[.006,.073,.012],[.083,.025,z],viewGunMaterials.edge);
viewBox(pistol,[.045,.034,.05],[0,.095,-.1],viewGunMaterials.frame);
viewBox(pistol,[.026,.044,.025],[0,.105,-.34],viewGunMaterials.edge);
viewBox(pistol,[.04,.035,.07],[0,.102,.005],viewGunMaterials.frame,[-.18,0,0]);
viewBox(pistol,[.035,.035,.012],[0,-.09,-.12],viewGunMaterials.edge);
viewBox(pistol,[.12,.1,.12],[.006,-.2,.13],viewGunMaterials.glove,[-.22,0,0]);
viewBox(pistol,[.045,.13,.08],[.077,-.18,.09],viewGunMaterials.glove,[0,0,-.2]);
viewBox(pistol,[.17,.24,.2],[.085,-.36,.19],viewGunMaterials.sleeve,[.1,0,-.15]);
viewBox(pistol,[.08,.025,.22],[.085,-.27,.13],viewGunMaterials.edge);
const supportHand=new THREE.Group();pistol.add(supportHand);
viewBox(supportHand,[.15,.1,.17],[-.19,-.14,-.2],viewGunMaterials.glove,[.28,0,.2]);
viewBox(supportHand,[.14,.065,.22],[-.19,-.19,-.32],viewGunMaterials.sleeve,[.42,0,.12]);
const muzzleFlash=new THREE.Sprite(new THREE.SpriteMaterial({map:spriteTextures.muzzle,color:0xffd49a,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
muzzleFlash.position.set(0,.025,-.49);muzzleFlash.scale.set(.25,.25,1);muzzleFlash.visible=false;pistol.add(muzzleFlash);

const blockers = [];
const interactables = [];
const raycaster = new THREE.Raycaster();
const screenCenter = new THREE.Vector2(0, 0);
const zombies = [];
const particles = [];
const ambientSprites = [];
const ambientSparks = [];
const keys = new Set();
const settings = loadSettings();
let gameState = 'menu';
let yaw = 0, pitch = -0.04;
let firing = false, aiming = false, fireTimer = 0, reloadTimer = 0, damageTimer = 0, roundBannerTimer = 0;
let weaponKick=0,muzzleTimer=0,hitConfirmTimer=0,viewBob=0,jumpVelocity=0,crouching=false;const reloadDuration=1.16;
let reloadingWeapon = null;
let spawnTimer = 0, round = 0, pendingSpawns = 0, kills = 0, points = 500;
let health = 100, lastHit = 0, activeInteractable = null;
let audioContext = null, ambientGain = null, ambienceNodes = [];
let interactionNotice = '', noticeTimer = 0;
let navRefresh = 0;

const weaponCatalog = {
  sidearm: { name: 'M1911', category: 'PISTOLA INICIAL', damage: 32, rate: 0.34, magSize: 8, mag: 8, reserve: 24, spread: 0.012, price: 0 },
  scattergun: { name: 'MARTILLO-12', category: 'ESCOPETA TÁCTICA', damage: 18, pellets: 7, rate: 0.78, magSize: 6, mag: 6, reserve: 36, spread: 0.045, price: 350 },
  smg: { name: 'FARO-45', category: 'SUBFUSIL', damage: 25, rate: 0.105, magSize: 30, mag: 30, reserve: 150, spread: 0.014, price: 500 },
  rifle: { name: 'LÍNEA-6', category: 'FUSIL DE SERVICIO', damage: 58, rate: 0.5, magSize: 20, mag: 20, reserve: 120, spread: 0.008, price: 950 }
};
let currentWeapon = weaponCatalog.sidearm;
let weaponInventory = [{ ...weaponCatalog.sidearm }];

function loadSettings() {
  try { return { sensitivity: 0.002, master: 0.6, fog: true, reduced: false, ...JSON.parse(localStorage.getItem('ultima-guardia-settings') || '{}') }; }
  catch { return { sensitivity: 0.002, master: 0.6, fog: true, reduced: false }; }
}
function saveSettings() { localStorage.setItem('ultima-guardia-settings', JSON.stringify(settings)); }
function box(parent, x, y, z, w, h, d, material, options = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = options.shadow !== false;
  mesh.receiveShadow = true;
  if (options.rotation) mesh.rotation.set(...options.rotation);
  parent.add(mesh);
  if (options.block) blockers.push({ x, z, hx: w / 2, hz: d / 2, mesh });
  return mesh;
}
function cylinder(parent, x, y, z, radius, height, material, segments = 10) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.03, height, segments), material);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function makeLight(x, y, z, color, intensity, distance) {
  const light = new THREE.PointLight(color, intensity, distance, 1.8);
  light.position.set(x, y, z); light.castShadow = false; light.userData.base = intensity; scene.add(light);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color }));
  bulb.position.set(x, y, z); scene.add(bulb);
  return { light, bulb, phase: Math.random() * 10 };
}
const lamps = [];
function addInteractable(kind, label, x, z, price, mesh, extra = {}) {
  const item = { kind, label, x, z, price, mesh, ...extra, available: true };
  interactables.push(item);
  return item;
}

function animateViewModel(dt,time) {
  const playing=gameState==='playing';viewModel.visible=playing;
  if(!playing){weaponKick=Math.max(0,weaponKick-dt*5);muzzleFlash.visible=false;return;}
  const moving=keys.has('KeyW')||keys.has('KeyA')||keys.has('KeyS')||keys.has('KeyD');
  const sprinting=(keys.has('ShiftLeft')||keys.has('ShiftRight'))&&keys.has('KeyW')&&!aiming;
  viewBob+=((moving?1:0)-viewBob)*(1-Math.exp(-dt*9));
  weaponKick=Math.max(0,weaponKick-dt*5.8);muzzleTimer=Math.max(0,muzzleTimer-dt);muzzleFlash.visible=muzzleTimer>0;
  const aimBlend=aiming?1:0;
  const reloadProgress=reloadingWeapon?Math.min(1,Math.max(0,1-reloadTimer/reloadDuration)):1;
  const reloadDip=reloadingWeapon?Math.sin(reloadProgress*Math.PI):0;
  const walk=Math.sin(time*(sprinting?12:8))*viewBob;
  const baseX=.28*(1-aimBlend)+.025*aimBlend,baseY=-.24-.18*reloadDip,baseZ=-.61+.09*aimBlend+.13*weaponKick;
  viewModel.position.set(baseX+walk*.012,-.02+baseY+walk*.009,-.02+baseZ);
  viewModel.rotation.set(.025+weaponKick*.12+reloadDip*.34+walk*.018,-.035+walk*.014,.015+reloadDip*.62+walk*.024);
  supportHand.rotation.x=reloadingWeapon?-.45*reloadDip:0;
  muzzleFlash.material.opacity=muzzleTimer>0?Math.min(1,muzzleTimer/.075):0;
}
function buildStation() {
  box(world, 0, -0.32, 0, 34, 0.6, 32, mats.asphalt, { shadow: false });
  const floor = box(world, 0, -0.01, -5.5, 20, 0.16, 11, mats.concrete, { shadow: false });
  floor.receiveShadow = true;
  // Station shell and its open, readable entrance.
  box(world, 0, 3.25, -11, 20, 6.4, 0.55, mats.wall, { block: true });
  box(world, -10, 3.1, -6.4, 0.55, 6.2, 9.2, mats.wall, { block: true });
  box(world, 10, 3.1, -6.4, 0.55, 6.2, 9.2, mats.wall, { block: true });
  box(world, -5.55, 1.65, -2.0, 8.9, 3.3, 0.34, mats.darkWall, { block: true });
  box(world, 5.55, 1.65, -2.0, 8.9, 3.3, 0.34, mats.darkWall, { block: true });
  box(world, 0, 4.1, -6.2, 19.9, 0.38, 9.8, mats.darkWall, { shadow: false });
  localTextureLoader.load(new URL('../assets/sprites/station-sign.svg',import.meta.url).href,texture=>{
    texture.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(7.2,1.25),new THREE.MeshBasicMaterial({map:texture,transparent:true}));
    sign.position.set(0,4.85,-10.68);world.add(sign);
  });
  // Columns, beams, broken windows and service counter.
  for (const x of [-8.8, -5.2, 5.2, 8.8]) {
    box(world, x, 2.7, -2.5, 0.34, 5.4, 0.45, mats.rust, { block: true });
    box(world, x, 3.9, -2.5, 1.1, 0.13, 0.58, mats.amber);
  }
  for (const x of [-7.2, -3.5, 3.5, 7.2]) {
    box(world, x, 2.55, -10.66, 2.7, 1.4, 0.08, mats.glass, { shadow: false });
    box(world, x, 3.31, -10.59, 2.9, 0.12, 0.12, mats.metal);
    box(world, x, 1.78, -10.59, 2.9, 0.12, 0.12, mats.metal);
  }
  box(world, -5.4, 1.0, -7.5, 5.6, 1.3, 0.75, mats.darkWall, { block: true });
  box(world, -5.4, 1.72, -7.5, 5.8, 0.14, 0.9, mats.metal);
  // Bench and luggage.
  for (const x of [-3.5, 3.3]) {
    box(world, x, 0.56, -4.4, 2.8, 0.16, 0.5, mats.metal, { block: true });
    for (const dx of [-1.1, 1.1]) cylinder(world, x + dx, 0.27, -4.4, 0.06, 0.55, mats.rust, 8);
  }
  box(world, 2.4, 0.42, -8.6, 0.8, 0.8, 0.8, mats.rust, { block: true });
  box(world, 3.15, 0.32, -8.45, 0.6, 0.6, 0.62, mats.darkWall, { block: true });
  // Roadside canopy and broken stop sign.
  box(world, 0, 4.5, 3.8, 22, 0.26, 5.2, mats.metal);
  for (const x of [-10.4, -5.2, 5.2, 10.4]) {
    cylinder(world, x, 2.25, 3.8, 0.13, 4.5, mats.rust, 8);
  }
  // Abandoned bus: readable silhouette, original blockout.
  const bus = new THREE.Group(); world.add(bus); bus.position.set(7.2, 0, 7.4); bus.rotation.y = -0.07;
  box(bus, 0, 1.65, 0, 3.5, 3.25, 8.2, mats.bus);
  // Explicit world-space collider (the bus is a nested, rotated group).
  blockers.push({x:7.2,z:7.4,hx:2.05,hz:4.35,mesh:bus});
  box(bus, 0, 3.02, -0.4, 3.24, 0.18, 6.7, mats.rust);
  for (const z of [-3.15, -1.3, 0.7, 2.7]) {
    box(bus, 1.765, 2.12, z, 0.07, 0.85, 1.45, mats.glass);
    box(bus, -1.765, 2.12, z, 0.07, 0.85, 1.45, mats.glass);
  }
  for (const x of [-1.35, 1.35]) for (const z of [-2.6, 2.6]) {
    const wheel = cylinder(bus, x, 0.58, z, 0.62, 0.34, mats.darkWall, 12); wheel.rotation.z = Math.PI / 2;
  }
  // Rubble, concrete dividers, perimeter and visual navigation markers.
  for (const item of [
    [-8.5, .5, 6.5, 2.2, 1, 1.3], [-5.9, .34, 10.1, 1.2, .68, .8],
    [3.8, .4, 9.7, 1.2, .8, .8], [-9.7, .6, 1.7, 1.1, 1.2, 1.5],
    [10.8, .7, -1.5, 1.1, 1.4, 1.3], [11.8, .4, 10.4, 1.5, .8, 1.1]
  ]) box(world, ...item, mats.rust, { block: true });
  box(world, 0, 0.55, 15.7, 32, 1.1, .5, mats.darkWall, { block: true });
  box(world, -16.2, 1.7, 0, .5, 3.4, 32, mats.darkWall, { block: true });
  box(world, 16.2, 1.7, 0, .5, 3.4, 32, mats.darkWall, { block: true });
  // Road paint and puddles.
  for (const z of [5.2, 6.0]) box(world, -1.0, 0.012, z, 4.5, .018, .08, mats.bone, { shadow: false });
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x343f3d, roughness: .17, metalness: .35, transparent: true, opacity: .65 });
  for (const [x,z,sx,sz] of [[-7,4,2.3,1.2],[0,10,3.8,1.5],[5,-1,2.6,.8],[-2,-8,2.4,.7]]) {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 24), puddleMat); puddle.rotation.x=-Math.PI/2; puddle.scale.set(sx,sz,1); puddle.position.set(x,.012,z); world.add(puddle);
  }
  lamps.push(makeLight(-7.5, 3.6, -2.6, 0xffbd73, 8, 11));
  lamps.push(makeLight(6.8, 3.7, -2.6, 0xf0a553, 5, 9));
  lamps.push(makeLight(0, 4.1, 3.9, 0xb1c9bb, 7, 15));
  lamps.push(makeLight(8.3, 2.9, 7.5, 0xd98c4f, 5, 8));
  const haze=localTextureLoader.load(new URL('../assets/sprites/fog-wisp.svg',import.meta.url).href);
  for(const [x,y,z,s] of [[-7,.48,1.8,5.4],[2,.36,5.5,6.4],[10,.42,1.2,5.8],[-1,.3,-1.3,4.6]]){
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:haze,color:0xb9c4bd,transparent:true,opacity:.15,depthWrite:false,blending:THREE.AdditiveBlending}));
    sprite.position.set(x,y,z);sprite.scale.set(s,s*.38,1);scene.add(sprite);ambientSprites.push({sprite,baseX:x,baseY:y,baseZ:z,phase:Math.random()*6});
  }
  const emberSpots=[[-7.5,3.6,-2.6],[8.3,2.9,7.5],[0,4.1,3.9]];
  for(const [x,y,z] of emberSpots)for(let i=0;i<5;i++){
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:spriteTextures.ember,color:0xff9c4d,transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending}));
    const phase=Math.random()*4;sprite.position.set(x+(Math.random()-.5)*.8,y+phase*.48,z+(Math.random()-.5)*.55);sprite.scale.set(.12,.12,1);scene.add(sprite);ambientSparks.push({sprite,x,y,z,phase});
  }
  // Purchases sit beside the main loop, never across the center route.
  addBuy('MARTILLO-12', -8.1, -3.4, weaponCatalog.scattergun.price, weaponCatalog.scattergun);
  addBuy('FARO-45', -8.1, 6.4, weaponCatalog.smg.price, weaponCatalog.smg);
  addBoxMachine(8.2, -7.5);
  addPackMachine(8.2, -1.0);
}
function addDoor(x,z,label,price,side) {
  const gate = new THREE.Group(); world.add(gate); gate.position.set(x,0,z);
  box(gate,0,1.45,0,2.0,2.9,.3,mats.rust,{block:false});
  for(let i=-2;i<=2;i++) box(gate,i*.36,1.45,.19,.055,2.9,.06,mats.metal,{shadow:false});
  box(gate,0,2.95,0,2.5,.18,.45,mats.amber);
  const collider={x,z,hx:1.05,hz:.3,mesh:gate,door:true,open:false}; blockers.push(collider);
  addInteractable('door',label,x,z,price,gate,{collider,side});
}
function addBuy(name,x,z,price,weapon) {
  const group=new THREE.Group();world.add(group);group.position.set(x,0,z);
  box(group,0,1.05,0,.9,2,.25,mats.darkWall);
  box(group,0,1.55,.17,.78,.55,.07,mats.amber);
  const icon=box(group,0,1.05,.22,.55,.08,.11,mats.metal);icon.rotation.z=-.2;
  cylinder(group,0,.12,0,.36,.18,mats.rust,8);
  blockers.push({x,z,hx:.48,hz:.3,mesh:group});
  addInteractable('buy',name,x,z,price,group,{weapon});
}
function addBoxMachine(x,z) {
  const group=new THREE.Group();world.add(group);group.position.set(x,0,z);
  box(group,0,1.1,0,1.3,2.1,.95,mats.darkWall);
  box(group,0,1.63,.51,1.1,.7,.08,mats.amber);
  box(group,0,.48,.51,.6,.12,.08,mats.metal);
  cylinder(group,0,.12,0,.5,.18,mats.rust,10);
  blockers.push({x,z,hx:.72,hz:.58,mesh:group});
  addInteractable('box','CAJA DE SUMINISTROS',x,z,950,group);
}
function addPackMachine(x,z) {
  const group=new THREE.Group();world.add(group);group.position.set(x,0,z);
  box(group,0,1.15,0,1.4,2.3,1,mats.metal);
  box(group,0,1.6,.55,1.12,.72,.08,mats.amber);
  box(group,0,.55,.55,.82,.12,.08,mats.rust);
  cylinder(group,0,.12,0,.56,.18,mats.darkWall,10);
  blockers.push({x,z,hx:.76,hz:.64,mesh:group});
  addInteractable('upgrade','TALLER DE CAMPO',x,z,5000,group);
}
buildStation();

const player = new THREE.Vector3(0, 1.68, 8.7);
function syncCamera() {
  camera.position.copy(player);
  if(crouching)camera.position.y-=.42;
  camera.rotation.order='YXZ';
  camera.rotation.y=yaw;
  camera.rotation.x=pitch;
}
function collisionAt(x,z,r=.38) {
  for(const b of blockers){
    if(b.open) continue;
    if(x+r>b.x-b.hx&&x-r<b.x+b.hx&&z+r>b.z-b.hz&&z-r<b.z+b.hz) return b;
  }
  return null;
}
function moveWithCollision(pos,dx,dz,r=.38) {
  const nx=pos.x+dx,nz=pos.z+dz;
  if(!collisionAt(nx,pos.z,r)) pos.x=nx;
  if(!collisionAt(pos.x,nz,r)) pos.z=nz;
}

const navStep=.7,navMinX=-15.05,navMinZ=-14.05,navWidth=43,navHeight=41;
let navDistance=new Int16Array(navWidth*navHeight).fill(-1);
function navIndex(x,z){
  const cx=Math.max(0,Math.min(navWidth-1,Math.floor((x-navMinX)/navStep)));
  const cz=Math.max(0,Math.min(navHeight-1,Math.floor((z-navMinZ)/navStep)));
  return cz*navWidth+cx;
}
function rebuildNavigation(){
  navDistance.fill(-1);
  let start=navIndex(player.x,player.z);
  if(collisionAt(navMinX+(start%navWidth+.5)*navStep,navMinZ+(Math.floor(start/navWidth)+.5)*navStep,.25)){
    let found=-1;
    for(let radius=1;radius<5&&found<0;radius++)for(let dz=-radius;dz<=radius&&found<0;dz++)for(let dx=-radius;dx<=radius;dx++){
      const i=start+dz*navWidth+dx,x=navMinX+(i%navWidth+.5)*navStep,z=navMinZ+(Math.floor(i/navWidth)+.5)*navStep;
      if(i>=0&&i<navDistance.length&&!collisionAt(x,z,.25)){found=i;break;}
    }
    if(found>=0)start=found;
  }
  const queue=new Int32Array(navDistance.length),free=(i)=>{
    const x=navMinX+(i%navWidth+.5)*navStep,z=navMinZ+(Math.floor(i/navWidth)+.5)*navStep;
    return i>=0&&i<navDistance.length&&navDistance[i]<0&&!collisionAt(x,z,.25);
  };
  let head=0,tail=0;navDistance[start]=0;queue[tail++]=start;
  while(head<tail){const i=queue[head++],x=i%navWidth,z=(i/navWidth)|0;
    for(const n of [x>0?i-1:-1,x<navWidth-1?i+1:-1,z>0?i-navWidth:-1,z<navHeight-1?i+navWidth:-1])if(n>=0&&free(n)){navDistance[n]=navDistance[i]+1;queue[tail++]=n;}
  }
}
function navigationDirection(x,z){
  const i=navIndex(x,z),gx=i%navWidth,gz=(i/navWidth)|0;
  let best=i,bestD=navDistance[i];
  for(const n of [gx>0?i-1:-1,gx<navWidth-1?i+1:-1,gz>0?i-navWidth:-1,gz<navHeight-1?i+navWidth:-1])
    if(n>=0&&navDistance[n]>=0&&navDistance[n]<bestD){best=n;bestD=navDistance[n];}
  if(best===i||bestD<0)return{x:0,z:0};
  const tx=navMinX+(best%navWidth+.5)*navStep,tz=navMinZ+(Math.floor(best/navWidth)+.5)*navStep;
  const dx=tx-x,dz=tz-z,l=Math.hypot(dx,dz)||1;return{x:dx/l,z:dz/l};
}

function makeZombie(x,z) {
  const group=new THREE.Group();scene.add(group);group.position.set(x,0,z);
  const bones={};
  function joint(name,parent,position){const b=new THREE.Bone();b.name=name;b.position.set(...position);parent.add(b);bones[name]=b;return b;}
  function segment(parent,size,position,material,rotation=[0,0,0]){return viewBox(parent,size,position,material,rotation);}
  const hips=joint('hips',group,[0,.98,0]);
  const torso=segment(hips,[.55,.32,.35],[0,-.02,0],mats.enemy);
  const spine=joint('spine',hips,[0,.13,0]);segment(spine,[.62,.68,.38],[0,.31,0],mats.enemy);
  const chest=joint('chest',spine,[0,.52,0]),neck=joint('neck',chest,[0,.35,0]);
  const headBone=joint('head',neck,[0,.12,0]);
  const head=new THREE.Mesh(new THREE.IcosahedronGeometry(.28,1),mats.bone);head.position.set(0,.13,0);head.castShadow=true;headBone.add(head);
  segment(headBone,[.28,.11,.13],[0,.02,.19],mats.enemyDark);
  const eyeL=new THREE.Mesh(new THREE.SphereGeometry(.038,8,6),mats.eyes);eyeL.position.set(-.095,.16,.23);headBone.add(eyeL);
  const eyeR=eyeL.clone();eyeR.position.x=.095;headBone.add(eyeR);
  segment(spine,[.26,.32,.21],[-.39,.34,0],mats.tarp,[0,0,-.08]);
  segment(spine,[.26,.32,.21],[.39,.34,0],mats.enemyDark,[0,0,.08]);
  const armL=joint('upperArm.L',chest,[-.38,.24,0]);
  segment(armL,[.2,.43,.21],[0,-.21,0],mats.enemyDark,[0,0,-.12]);
  const foreL=joint('forearm.L',armL,[0,-.42,0]);segment(foreL,[.17,.4,.18],[0,-.19,.015],mats.tarp);
  const handL=joint('hand.L',foreL,[0,-.38,.02]);segment(handL,[.15,.16,.16],[0,-.04,.035],mats.enemyDark);
  const armR=joint('upperArm.R',chest,[.38,.24,0]);
  segment(armR,[.2,.43,.21],[0,-.21,0],mats.enemyDark,[0,0,.12]);
  const foreR=joint('forearm.R',armR,[0,-.42,0]);segment(foreR,[.17,.4,.18],[0,-.19,.015],mats.enemy);
  const handR=joint('hand.R',foreR,[0,-.38,.02]);segment(handR,[.15,.16,.16],[0,-.04,.035],mats.enemyDark);
  const legL=joint('thigh.L',hips,[-.16,-.08,0]);
  segment(legL,[.23,.48,.25],[0,-.24,0],mats.darkWall);
  const shinL=joint('shin.L',legL,[0,-.46,0]);segment(shinL,[.19,.44,.21],[0,-.22,0],mats.enemyDark);
  const footL=joint('foot.L',shinL,[0,-.42,.02]);segment(footL,[.21,.14,.33],[0,-.015,.08],mats.darkWall);
  const legR=joint('thigh.R',hips,[.16,-.08,0]);
  segment(legR,[.23,.48,.25],[0,-.24,0],mats.enemyDark);
  const shinR=joint('shin.R',legR,[0,-.46,0]);segment(shinR,[.19,.44,.21],[0,-.22,0],mats.tarp);
  const footR=joint('foot.R',shinR,[0,-.42,.02]);segment(footR,[.21,.14,.33],[0,-.015,.08],mats.darkWall);
  const skeleton=new THREE.Skeleton(Object.values(bones));
  group.traverse(o=>{if(o.isMesh)o.userData.zombie=group;});
  const hp=70+round*12;
  const zombie={group,x,z,hp,maxHp:hp,speed:1.18+Math.min(round*.035,.52),attack:0,phase:Math.random()*8,bones,skeleton,parts:{armL,armR,legL,legR,torso,head,hips,spine,chest,headBone},alive:true};
  group.userData.zombie=zombie;group.userData.skeleton=skeleton;zombies.push(zombie);
}
function spawnZombie() {
  // Spawn on the open perimeter loop. Avoids placing enemies behind walls or props.
  const spots=[[-14,12],[14,12],[-14,7],[14,6],[-14,-4],[14,-5],[-11,13],[2,13],[11,13],[-14,0],[14,0]];
  const candidates=spots.filter(([x,z])=>Math.hypot(player.x-x,player.z-z)>7&&!collisionAt(x,z,.45));
  const p=(candidates.length?candidates:spots)[Math.floor(Math.random()*(candidates.length||spots.length))];
  makeZombie(p[0],p[1]);
}
function startRound() {
  round++;
  pendingSpawns=Math.min(5+round*3,38);
  spawnTimer=.7;
  $('round-value').textContent=String(round).padStart(2,'0');
  $('banner-round').textContent=String(round).padStart(2,'0');
  $('round-banner').classList.remove('hidden');
  $('hud').classList.add('new-wave');setTimeout(()=>$('hud').classList.remove('new-wave'),650);
  roundBannerTimer=2.3;
  $('wave-status').textContent='OLEADA EN CURSO';
  sound(110,.18,'triangle',.08);
}
function beginGame() {
  if (!renderer) {
    showPanel('graphics');
    return;
  }
  resetGame();
  gameState='playing';
  $('mobile-controls').classList.toggle('active',isTouchDevice);
  $('main-menu').classList.add('hidden');$('subpanel').classList.add('hidden');$('pause-screen').classList.add('hidden');$('gameover-screen').classList.add('hidden');
  $('hud').classList.remove('hidden');$('corner-note').classList.remove('hidden');
  startRound();
  startAudio();
  if(!isTouchDevice)canvas.requestPointerLock?.();
}
function resetGame() {
  releaseAllTouch();
  for(const z of zombies) scene.remove(z.group);
  zombies.length=0;points=500;health=100;kills=0;round=0;pendingSpawns=0;spawnTimer=0;
  player.set(0,1.68,8.7);yaw=0;pitch=-.04;aiming=false;crouching=false;jumpVelocity=0;camera.fov=76;camera.updateProjectionMatrix();weaponKick=0;muzzleTimer=0;hitConfirmTimer=0;damageTimer=0;viewBob=0;$('hud').classList.remove('under-fire','aiming');weaponInventory=[{...weaponCatalog.sidearm}];currentWeapon=weaponInventory[0];reloadTimer=0;reloadingWeapon=null;
  for(const i of interactables){if(i.kind==='door'){i.collider.open=false;i.mesh.visible=true;if(!blockers.includes(i.collider))blockers.push(i.collider);}i.available=true;}
  syncHud();
}
function endGame() {
  gameState='gameover';firing=false;aiming=false;$('mobile-controls').classList.remove('active');camera.fov=76;camera.updateProjectionMatrix();
  document.exitPointerLock?.();
  $('hud').classList.add('hidden');$('corner-note').classList.add('hidden');
  $('result-round').textContent=String(round).padStart(2,'0');$('result-kills').textContent=String(kills).padStart(2,'0');$('result-points').textContent=String(points);
  $('gameover-screen').classList.remove('hidden');
  const best=Number(localStorage.getItem('ultima-guardia-best')||0);if(round>best)localStorage.setItem('ultima-guardia-best',String(round));
  sound(72,.7,'sawtooth',.11);
}
function updateHud() {
  const pointsNode=$('points-value'),shownPoints=points.toLocaleString('es-CO');
  if(pointsNode.textContent!==shownPoints){pointsNode.textContent=shownPoints;pointsNode.classList.remove('points-pop');void pointsNode.offsetWidth;pointsNode.classList.add('points-pop');}
  $('health-value').textContent=Math.max(0,Math.ceil(health));
  $('health-fill').style.width=Math.max(0,health)+'%';
  $('ammo-mag').textContent=currentWeapon.mag;$('ammo-reserve').textContent=currentWeapon.reserve;
  $('weapon-name').textContent=currentWeapon.name;$('weapon-class').textContent=currentWeapon.category;
}
function syncHud(){ updateHud(); }
function rayShoot() {
  if(gameState!=='playing'||reloadTimer>0||currentWeapon.mag<=0)return;
  currentWeapon.mag--;
  const pellets=currentWeapon.pellets||1;
  let awarded=0;
  for(let i=0;i<pellets;i++){
    raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*currentWeapon.spread,(Math.random()-.5)*currentWeapon.spread),camera);
    const targets=[];
    for(const z of zombies)if(z.alive)targets.push(z.group);
    const hits=raycaster.intersectObjects([...targets,...world.children],true);
    const hit=hits[0];
    if(hit){
      const z=hit.object.userData.zombie||hit.object.parent?.userData.zombie;
      if(z&&z.userData.zombie?.alive){
        const enemy=z.userData.zombie;
        enemy.hp-=currentWeapon.damage;
        if(!enemy.hitFlash){enemy.hitFlash=true;enemy.parts.torso.material=mats.bone;setTimeout(()=>{if(enemy.alive)enemy.parts.torso.material=mats.enemy;enemy.hitFlash=false;},75);}
        if(!enemy.scored){points+=10;awarded+=10;enemy.scored=true;}
        if(enemy.hp<=0)killZombie(enemy);
        hitConfirmTimer=.16;impact(hit.point);
      }
    }
  }
  weaponKick=1;muzzleTimer=.075;muzzleFlash.visible=true;
  sound(150+Math.random()*60,.065,'square',.045);
  updateHud();
}
function killZombie(z) {
  if(!z.alive)return;
  z.alive=false;kills++;points+=60;scene.remove(z.group);
  const n=zombies.indexOf(z);if(n>=0)zombies.splice(n,1);
  for(let i=0;i<3;i++)spawnDust(z.group.position);
  updateHud();
}
function impact(p) {
  if(settings.reduced)return;
  const mesh=new THREE.Sprite(new THREE.SpriteMaterial({map:spriteTextures.impact,color:0xd9b58e,transparent:true,depthWrite:false,opacity:.82}));
  mesh.position.copy(p);mesh.scale.set(.42,.42,1);scene.add(mesh);particles.push({mesh,life:.24,sprite:true});
}
function spawnDust(p) {
  if(settings.reduced)return;
  let m;
  m=new THREE.Sprite(new THREE.SpriteMaterial({map:spriteTextures.dust,color:0xc7b99c,transparent:true,opacity:.62,depthWrite:false}));
  m.position.set(p.x+(Math.random()-.5)*.4,.8+Math.random(),p.z+(Math.random()-.5)*.4);scene.add(m);
  m.scale.set(.5,.5,1);particles.push({mesh:m,life:.55,sprite:true,drift:new THREE.Vector3((Math.random()-.5)*.8,.3+Math.random(),(Math.random()-.5)*.8)});
}
function reload() {
  if(reloadTimer>0||currentWeapon.mag===currentWeapon.magSize||currentWeapon.reserve<=0)return;
  reloadTimer=reloadDuration;reloadingWeapon=currentWeapon;sound(260,.09,'triangle',.05);
}
function closestInteractable() {
  let best=null,dist=3.2;
  for(const i of interactables){if(!i.available)continue;const d=Math.hypot(player.x-i.x,player.z-i.z);if(d<dist){dist=d;best=i;}}
  return best;
}
function interact() {
  if(!activeInteractable||gameState!=='playing')return;
  const i=activeInteractable;
  if(points<i.price){notify('PUNTOS INSUFICIENTES');sound(90,.1,'square',.04);return;}
  if(i.kind==='door'){
    points-=i.price;i.collider.open=true;i.mesh.visible=false;i.available=false;
    // Clear the purchased doorway from the collision world.
    const idx=blockers.indexOf(i.collider);if(idx>=0)blockers.splice(idx,1);
    notify(i.label+' ABIERTA');sound(95,.32,'sawtooth',.09);
  }else if(i.kind==='buy'){
    points-=i.price;let owned=weaponInventory.find(w=>w.name===i.weapon.name);
    if(owned){owned.mag=owned.magSize;owned.reserve+=Math.floor(owned.magSize*2);currentWeapon=owned;notify('MUNICIÓN REPUESTA');}
    else{owned={...i.weapon};weaponInventory.push(owned);currentWeapon=owned;notify(i.weapon.name+' ADQUIRIDA');}
    sound(330,.13,'triangle',.07);
  }else if(i.kind==='box'){
    points-=i.price;
    const pool=[weaponCatalog.smg,weaponCatalog.rifle,weaponCatalog.scattergun];
    const w=pool[Math.floor(Math.random()*pool.length)];
    let owned=weaponInventory.find(a=>a.name===w.name);
    if(owned){owned.mag=owned.magSize;owned.reserve+=owned.magSize*2;currentWeapon=owned;}
    else{owned={...w};weaponInventory.push(owned);currentWeapon=owned;}
    notify('SUMINISTRO: '+w.name);sound(420,.45,'sine',.1);
  }else if(i.kind==='upgrade'){
    if(currentWeapon.upgraded){notify('ARMA YA REFORZADA');return;}
    points-=i.price;currentWeapon.damage=Math.round(currentWeapon.damage*1.65);currentWeapon.magSize=Math.round(currentWeapon.magSize*1.35);currentWeapon.mag=currentWeapon.magSize;currentWeapon.name='REFORJADA · '+currentWeapon.name;currentWeapon.upgraded=true;notify('ARMA REFORJADA');sound(620,.3,'triangle',.1);
  }
  activeInteractable=null;$('interact-prompt').classList.add('hidden');updateHud();
}
function notify(text) {
  interactionNotice=text;noticeTimer=2.1;
  $('interact-label').textContent=text;
  $('interact-prompt').classList.remove('hidden');
}
function damagePlayer(amount) {
  const now=performance.now();if(now-lastHit<900)return;
  lastHit=now;health-=amount;damageTimer=.22;
  $('damage-flash').style.opacity='.9';canvas.classList.remove('damage-shake');void canvas.offsetWidth;canvas.classList.add('damage-shake');
  sound(75,.11,'sawtooth',.08);
  setTimeout(()=>{$('damage-flash').style.opacity='0';canvas.classList.remove('damage-shake');},220);
  if(health<=0){health=0;updateHud();endGame();}else updateHud();
}

function update(dt,time) {
  if(gameState==='playing'){
    if(roundBannerTimer>0){roundBannerTimer-=dt;if(roundBannerTimer<=0)$('round-banner').classList.add('hidden');}
    if(reloadTimer>0){reloadTimer-=dt;if(reloadTimer<=0&&reloadingWeapon){const gun=reloadingWeapon;const need=gun.magSize-gun.mag;const take=Math.min(need,gun.reserve);gun.mag+=take;gun.reserve-=take;reloadingWeapon=null;updateHud();}}
    if(spawnTimer>0){spawnTimer-=dt;if(spawnTimer<=0&&pendingSpawns>0){spawnZombie();pendingSpawns--;spawnTimer=Math.max(.42,1.2-round*.018);}}
    if(pendingSpawns===0&&zombies.length===0&&round>0){$('wave-status').textContent='ZONA EN CALMA';spawnTimer=1.7;round=-Math.abs(round);}
    if(round<0&&spawnTimer<=0){round=Math.abs(round);startRound();}
    // Apply the latest mouse yaw before calculating movement for this frame.
    syncCamera();
    const forward=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0);
    const side=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
    if(forward||side){
      const speed=crouching?2.35:(keys.has('ShiftLeft')||keys.has('ShiftRight'))?6.6:4.4;
      const len=Math.hypot(forward,side)||1;
      // Use the camera's actual horizontal basis so movement follows what the
      // player sees, regardless of yaw. Camera forward points along local -Z.
      camera.getWorldDirection(movementForward);
      movementForward.y=0;
      movementForward.normalize();
      const rightX=-movementForward.z;
      const rightZ=movementForward.x;
      const dx=(movementForward.x*forward+rightX*side)*speed*dt/len;
      const dz=(movementForward.z*forward+rightZ*side)*speed*dt/len;
      moveWithCollision(player,dx,dz,.34);
    }
    if(jumpVelocity!==0||player.y>1.68){jumpVelocity-=15*dt;player.y+=jumpVelocity*dt;if(player.y<=1.68){player.y=1.68;jumpVelocity=0;}}
    syncCamera();
    const sprinting=(keys.has('ShiftLeft')||keys.has('ShiftRight'))&&forward>0&&!aiming;
    const targetFov=aiming?62:sprinting?81:76;
    camera.fov+=(targetFov-camera.fov)*(1-Math.exp(-dt*10));camera.updateProjectionMatrix();
    $('hud').classList.toggle('aiming',aiming);
    $('mobile-controls').classList.toggle('active',isTouchDevice&&gameState==='playing');
    $('rotate-hint').classList.toggle('visible',isTouchDevice&&gameState==='playing'&&matchMedia('(orientation: portrait)').matches);
    if(firing){fireTimer-=dt;if(fireTimer<=0){rayShoot();fireTimer=currentWeapon.rate;}}
    activeInteractable=closestInteractable();
    if(activeInteractable){
      $('interact-label').textContent=activeInteractable.label+' · '+activeInteractable.price;
      $('interact-prompt').classList.remove('hidden');
    }else if(noticeTimer<=0)$('interact-prompt').classList.add('hidden');
    if(noticeTimer>0){noticeTimer-=dt;if(noticeTimer<=0&&activeInteractable)$('interact-label').textContent=activeInteractable.label+' · '+activeInteractable.price;}
    if(damageTimer>0){damageTimer=Math.max(0,damageTimer-dt);$('hud').classList.toggle('under-fire',damageTimer>0);}
    if(hitConfirmTimer>0){hitConfirmTimer=Math.max(0,hitConfirmTimer-dt);$('crosshair').classList.add('hit-confirmed');}else $('crosshair').classList.remove('hit-confirmed');
    navRefresh-=dt;
    if(navRefresh<=0){rebuildNavigation();navRefresh=.3;}
    for(const z of [...zombies]){
      if(!z.alive)continue;
      z.attack=Math.max(0,z.attack-dt);z.phase+=dt*5;
      const dx=player.x-z.group.position.x,dz=player.z-z.group.position.z,d=Math.hypot(dx,dz)||.001;
      if(d>1.25){
        const desired=navigationDirection(z.group.position.x,z.group.position.z);
        let vx=desired.x, vz=desired.z;
        if(vx===0&&vz===0){vx=dx/d;vz=dz/d;}
        let mx=vx*z.speed*dt,mz=vz*z.speed*dt;
        if(collisionAt(z.group.position.x+mx,z.group.position.z+mz,.31)){
          // Tangential slide makes close corners and bus edges traversable.
          const a={x:-vz,z:vx},b={x:vz,z:-vx};
          const av=!collisionAt(z.group.position.x+a.x*z.speed*dt,z.group.position.z+a.z*z.speed*dt,.31);
          const bv=!collisionAt(z.group.position.x+b.x*z.speed*dt,z.group.position.z+b.z*z.speed*dt,.31);
          if(av){mx=a.x*z.speed*dt;mz=a.z*z.speed*dt;}else if(bv){mx=b.x*z.speed*dt;mz=b.z*z.speed*dt;}else{mx=0;mz=0;}
        }
        z.group.position.x+=mx;z.group.position.z+=mz;z.group.rotation.y=Math.atan2(dx,dz);
      }else if(z.attack<=0){damagePlayer(15);z.attack=1.05;}
      const stride=Math.sin(z.phase),reach=d<1.65?Math.max(0,(1.65-d)/.45):0;
      z.parts.armL.rotation.x=.12+stride*.32+reach*.75;z.parts.armR.rotation.x=-.12-stride*.32+reach*.75;
      z.parts.armL.rotation.z=-.10+reach*.18;z.parts.armR.rotation.z=.10-reach*.18;
      z.parts.legL.rotation.x=stride*.4;z.parts.legR.rotation.x=-stride*.4;
      z.parts.spine.rotation.x=-.06+Math.abs(stride)*.035;z.parts.chest.rotation.z=Math.sin(z.phase*.45)*.035;
      z.parts.headBone.rotation.z=Math.sin(z.phase*.3)*.06;z.parts.hips.position.y=.98+Math.abs(stride)*.025;
    }
  }
  for(const l of lamps){l.phase+=dt;const flicker=(Math.sin(l.phase*5.5)>0.93)?0.25:1;l.light.intensity=(l.light.userData.base||l.light.intensity)*flicker;}
  for(const haze of ambientSprites){haze.phase+=dt;haze.sprite.position.x=haze.baseX+Math.sin(haze.phase*.11)*.35;haze.sprite.position.y=haze.baseY+Math.sin(haze.phase*.32)*.12;haze.sprite.position.z=haze.baseZ+Math.cos(haze.phase*.09)*.22;haze.sprite.material.opacity=settings.fog?.15:0;}
  for(const spark of ambientSparks){spark.phase+=dt;spark.sprite.position.x=spark.x+Math.sin(spark.phase*1.4)*.26;spark.sprite.position.y=spark.y+.35+(spark.phase%2.1)*.48;spark.sprite.position.z=spark.z+Math.cos(spark.phase*1.1)*.18;spark.sprite.material.opacity=.12+.48*Math.max(0,Math.sin(spark.phase*3.2));if(spark.phase>2.1)spark.phase=0;}
  animateViewModel(dt,time);
  if(noticeTimer>0&&gameState!=='playing')noticeTimer=0;
  for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;if(p.drift)p.mesh.position.addScaledVector(p.drift,dt);p.mesh.material.opacity=Math.max(0,p.life*(p.sprite?1.8:2));if(p.life<=0){scene.remove(p.mesh);p.mesh.geometry?.dispose();p.mesh.material.dispose();particles.splice(i,1);}}
  if(gameState==='menu') { camera.position.set(5+Math.sin(time*.08)*.7,3.2,14); camera.lookAt(0,1.7,-3); }
}
function render() {
  requestAnimationFrame(render);
  const dt=Math.min(clock.getDelta(),.05),time=clock.elapsedTime;
  update(dt,time);
  if(gameState!=='playing'&&gameState!=='paused'&&gameState!=='gameover')camera.lookAt(0,1.7,-3);
  if(renderer)renderer.render(scene,camera);
}

function startAudio() {
  if(!audioContext){const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;audioContext=new Ctx();ambientGain=audioContext.createGain();ambientGain.gain.value=.018*settings.master;ambientGain.connect(audioContext.destination);
    const osc=audioContext.createOscillator();osc.type='sine';osc.frequency.value=47;const filter=audioContext.createBiquadFilter();filter.type='lowpass';filter.frequency.value=110;osc.connect(filter);filter.connect(ambientGain);osc.start();ambienceNodes.push(osc);
    const osc2=audioContext.createOscillator();osc2.type='triangle';osc2.frequency.value=56.2;const g=audioContext.createGain();g.gain.value=.34;osc2.connect(g);g.connect(ambientGain);osc2.start();ambienceNodes.push(osc2);
  }else audioContext.resume?.();
}
function sound(freq,duration,type='sine',volume=.05) {
  if(!audioContext||!settings.master)return;
  const osc=audioContext.createOscillator(),gain=audioContext.createGain();
  osc.type=type;osc.frequency.setValueAtTime(freq,audioContext.currentTime);
  gain.gain.setValueAtTime(volume*settings.master,audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+duration);
  osc.connect(gain);gain.connect(audioContext.destination);osc.start();osc.stop(audioContext.currentTime+duration);
}

function showPanel(type,fromPause=false) {
  const panel=$('subpanel'),title=$('panel-title'),content=$('panel-content'),kick=$('panel-kicker');
  kick.textContent=fromPause?'PAUSA · AJUSTES':'TERMINAL CERO';
  const closeLabel=fromPause?'Volver a pausa':'Volver';
  if(type==='options'){
    title.textContent='OPCIONES';
    content.innerHTML='<label class="setting-row"><span>VOLUMEN GENERAL</span><input id="volume-setting" type="range" min="0" max="1" step="0.05" value="'+settings.master+'"></label><label class="setting-row"><span>SENSIBILIDAD</span><input id="sensitivity-setting" type="range" min="0.0007" max="0.004" step="0.0001" value="'+settings.sensitivity+'"></label><label class="setting-row"><span>NIEBLA</span><input id="fog-setting" type="checkbox" '+(settings.fog?'checked':'')+'></label><label class="setting-row"><span>REDUCIR DESTELLOS</span><input id="reduced-setting" type="checkbox" '+(settings.reduced?'checked':'')+'></label><p class="panel-hint">Los ajustes se guardan en este dispositivo.</p><button class="menu-button primary" data-action="panel-back"><span>↩</span><strong>'+closeLabel.toUpperCase()+'</strong><b>→</b></button>';
    content.querySelector('#volume-setting').addEventListener('input',e=>{settings.master=Number(e.target.value);if(ambientGain)ambientGain.gain.value=.018*settings.master;saveSettings();});
    content.querySelector('#sensitivity-setting').addEventListener('input',e=>{settings.sensitivity=Number(e.target.value);saveSettings();});
    content.querySelector('#fog-setting').addEventListener('change',e=>{settings.fog=e.target.checked;scene.fog=settings.fog?new THREE.FogExp2(0x7a8581,.022):null;saveSettings();});
    content.querySelector('#reduced-setting').addEventListener('change',e=>{settings.reduced=e.target.checked;saveSettings();});
  }else if(type==='controls'){
    title.textContent='CONTROLES';content.innerHTML='<div class="panel-copy"><p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> mover &nbsp; <kbd>SHIFT</kbd> correr</p><p><kbd>RATÓN</kbd> mirar &nbsp; <kbd>CLIC IZQ.</kbd> disparar</p><p><kbd>CLIC DER.</kbd> apuntar &nbsp; <kbd>1–4</kbd> cambiar arma</p><p><kbd>R</kbd> recargar &nbsp; <kbd>E</kbd> comprar / interactuar</p><p><kbd>ESC</kbd> pausar</p><p>En móvil: usa el joystick izquierdo para moverte, arrastra la mitad derecha para mirar y toca los botones de acción para disparar, apuntar, saltar o interactuar. Juega con el teléfono en horizontal.</p><p>Apunta a la cabeza y administra la munición. Los puntos se obtienen al impactar y eliminar enemigos.</p></div><button class="menu-button primary" data-action="panel-back"><span>↩</span><strong>'+closeLabel.toUpperCase()+'</strong><b>→</b></button>';
  }else{
    if(type==='graphics'){
      title.textContent='WEBGL NO DISPONIBLE';
      content.innerHTML='<div class="panel-copy"><p>El navegador no pudo iniciar el motor gráfico 3D.</p><p>En Brave o Chrome abre la configuración del sistema y activa “Usar aceleración por hardware cuando esté disponible”; después reinicia el navegador.</p><p>El menú seguirá disponible, pero se necesita WebGL para iniciar una partida.</p></div><button class="menu-button primary" data-action="panel-back"><span>↩</span><strong>VOLVER AL MENÚ</strong><b>→</b></button>';
    }else{
      title.textContent='CRÉDITOS';content.innerHTML='<div class="panel-copy"><p>ÚLTIMA GUARDIA: TERMINAL CERO</p><p>Prototipo original de supervivencia FPS.<br>Desarrollado para juego local y sin conexión.</p><p>Motor 3D: Three.js 0.180.0<br>Audio: síntesis generativa Web Audio</p><p>Ilustración y texturas locales originales, con sprites de ambiente y combate.</p></div><button class="menu-button primary" data-action="panel-back"><span>↩</span><strong>VOLVER</strong><b>→</b></button>';
    }
  }
  panel.dataset.fromPause=String(fromPause);panel.classList.remove('hidden');
}
function closePanel() {
  const fromPause=$('subpanel').dataset.fromPause==='true';
  $('subpanel').classList.add('hidden');
  if(fromPause){$('pause-screen').classList.remove('hidden');gameState='paused';}
}
function resumeGame() {
  $('pause-screen').classList.add('hidden');gameState='playing';$('mobile-controls').classList.toggle('active',isTouchDevice);if(!isTouchDevice)canvas.requestPointerLock?.();
}
function backToMenu() {
  gameState='menu';firing=false;$('mobile-controls').classList.remove('active');document.exitPointerLock?.();$('hud').classList.add('hidden');$('pause-screen').classList.add('hidden');$('gameover-screen').classList.add('hidden');$('subpanel').classList.add('hidden');$('main-menu').classList.remove('hidden');$('corner-note').classList.add('hidden');camera.position.set(5,3.2,14);
}
function action(name) {
  switch(name){
    case 'play':beginGame();break;
    case 'options':showPanel('options');break;
    case 'controls':showPanel('controls');break;
    case 'credits':showPanel('credits');break;
    case 'pause-options':$('pause-screen').classList.add('hidden');gameState='paused';showPanel('options',true);break;
    case 'panel-back':closePanel();break;
    case 'resume':resumeGame();break;
    case 'restart':beginGame();break;
    case 'main-menu':backToMenu();break;
    case 'pause':if(gameState==='playing'){gameState='paused';firing=false;aiming=false;$('mobile-controls').classList.remove('active');releaseAllTouch();$('pause-screen').classList.remove('hidden');document.exitPointerLock?.();}break;
  }
}
document.addEventListener('click',e=>{const button=e.target.closest('[data-action]');if(button){action(button.dataset.action);return;}});
$('panel-close').addEventListener('click',closePanel);
document.addEventListener('keydown',e=>{
  if(e.repeat)return;
  keys.add(e.code);
  if(e.code==='Escape'){
    if(!$('subpanel').classList.contains('hidden')){closePanel();return;}
    if(gameState==='playing'){gameState='paused';firing=false;$('mobile-controls').classList.remove('active');releaseAllTouch();$('pause-screen').classList.remove('hidden');document.exitPointerLock?.();}
    else if(gameState==='paused')resumeGame();
  }
  if(e.code==='KeyE')interact();
  if(e.code==='KeyR'&&gameState==='playing')reload();
  if(e.code==='Space'&&gameState==='playing'&&player.y<=1.681)jumpVelocity=5.3;
  if(e.code==='KeyC'&&gameState==='playing')crouching=!crouching;
  if(gameState==='playing'&&/^Digit[1-4]$/.test(e.code)){
    const index=Number(e.code.slice(-1))-1;if(weaponInventory[index]){currentWeapon=weaponInventory[index];updateHud();}
  }
  if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
});
document.addEventListener('keyup',e=>keys.delete(e.code));
const movePad=$('move-pad'),moveStick=$('move-stick'),lookZone=$('touch-look-zone');
let movePointer=null,lookPointer=null,lastLookX=0,lastLookY=0;
function setStickPointer(e){
  const rect=movePad.getBoundingClientRect(),radius=rect.width*.34;
  const dx=e.clientX-(rect.left+rect.width/2),dy=e.clientY-(rect.top+rect.height/2),length=Math.hypot(dx,dy)||1;
  const scale=Math.min(1,radius/length),sx=dx*scale,sy=dy*scale;
  moveStick.style.setProperty('--stick-x',sx+'px');moveStick.style.setProperty('--stick-y',sy+'px');
  for(const code of ['KeyW','KeyA','KeyS','KeyD'])keys.delete(code);
  if(Math.abs(sy)>radius*.22)keys.add(sy<0?'KeyW':'KeyS');
  if(Math.abs(sx)>radius*.22)keys.add(sx<0?'KeyA':'KeyD');
}
function resetStick(){movePointer=null;for(const code of ['KeyW','KeyA','KeyS','KeyD'])keys.delete(code);moveStick.style.setProperty('--stick-x','0px');moveStick.style.setProperty('--stick-y','0px');}
movePad.addEventListener('pointerdown',e=>{e.preventDefault();movePointer=e.pointerId;movePad.setPointerCapture(e.pointerId);setStickPointer(e);});
movePad.addEventListener('pointermove',e=>{if(e.pointerId===movePointer){e.preventDefault();setStickPointer(e);}});
for(const type of ['pointerup','pointercancel','lostpointercapture'])movePad.addEventListener(type,e=>{if(e.pointerId===movePointer)resetStick();});
lookZone.addEventListener('pointerdown',e=>{e.preventDefault();lookPointer=e.pointerId;lastLookX=e.clientX;lastLookY=e.clientY;lookZone.setPointerCapture(e.pointerId);});
lookZone.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer)return;e.preventDefault();yaw-=(e.clientX-lastLookX)*settings.sensitivity*2.8;pitch-=(e.clientY-lastLookY)*settings.sensitivity*2.8;pitch=Math.max(-1.35,Math.min(1.35,pitch));lastLookX=e.clientX;lastLookY=e.clientY;});
for(const type of ['pointerup','pointercancel','lostpointercapture'])lookZone.addEventListener(type,e=>{if(e.pointerId===lookPointer)lookPointer=null;});
function releaseTouchAction(action){if(action==='fire')firing=false;if(action==='aim')aiming=false;if(action==='crouch')crouching=false;if(action==='sprint')keys.delete('ShiftLeft');}
document.querySelectorAll('[data-touch]').forEach(button=>{
  const actionName=button.dataset.touch;
  button.addEventListener('pointerdown',e=>{
    e.preventDefault();button.setPointerCapture?.(e.pointerId);button.classList.add('is-active');
    if(actionName==='fire'){firing=true;rayShoot();fireTimer=currentWeapon.rate;}
    if(actionName==='aim')aiming=true;
    if(actionName==='jump'&&player.y<=1.681)jumpVelocity=5.3;
    if(actionName==='crouch')crouching=true;
    if(actionName==='sprint')keys.add('ShiftLeft');
    if(actionName==='reload')reload();
    if(actionName==='interact')interact();
    if(actionName==='swap'&&weaponInventory.length>1){currentWeapon=weaponInventory[(weaponInventory.indexOf(currentWeapon)+1)%weaponInventory.length];updateHud();}
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>{releaseTouchAction(actionName);button.classList.remove('is-active');});
});
function releaseAllTouch(){resetStick();firing=false;aiming=false;crouching=false;keys.delete('ShiftLeft');}
window.addEventListener('blur',releaseAllTouch);
document.addEventListener('mousemove',e=>{
  if(gameState!=='playing'||document.pointerLockElement!==canvas)return;
  yaw-=e.movementX*settings.sensitivity;
  pitch-=e.movementY*settings.sensitivity;
  pitch=Math.max(-1.45,Math.min(1.45,pitch));
});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('mousedown',e=>{if(gameState!=='playing'||isTouchDevice)return;if(document.pointerLockElement!==canvas){canvas.requestPointerLock?.();return;}if(e.button===0){firing=true;fireTimer=0;}if(e.button===2)aiming=true;});
document.addEventListener('mouseup',e=>{if(e.button===0)firing=false;if(e.button===2)aiming=false;});
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement!==canvas&&gameState==='playing'){
    gameState='paused';firing=false;$('mobile-controls').classList.remove('active');$('pause-screen').classList.remove('hidden');
  }
});
window.addEventListener('blur',()=>{keys.clear();firing=false;if(gameState==='playing'){gameState='paused';$('mobile-controls').classList.remove('active');$('pause-screen').classList.remove('hidden');document.exitPointerLock?.();}});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(renderer){renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,isTouchDevice?1.25:1.6));}});
if(!settings.fog)scene.fog=null;
camera.position.set(5,3.2,14);
render();
if('serviceWorker' in navigator&&isSecureContext)navigator.serviceWorker.register(new URL('../service-worker.js',import.meta.url)).catch(error=>console.warn('No se pudo registrar el modo sin conexión.',error));

import * as THREE from '../../vendor/three.module.js';
import { makeCrowd, makeViewModel } from './meshes.js';
import { makeWorld } from './world.js';
import { makeBlood } from './blood.js';

export function createTerminal(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x33373b);
  const fog = new THREE.FogExp2(0x444449, .05);
  scene.fog = fog;
  scene.add(new THREE.HemisphereLight(0xd4e5ef, 0x70605b, 1.53));
  const sun = new THREE.DirectionalLight(0xffc688, 1.62);
  sun.position.set(-7, 14, 8);
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 42 });
  sun.shadow.normalBias = .02;
  sun.shadow.radius = 2.2;
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(65, 1, .07, 67);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const textureLoader = new THREE.TextureLoader();
  const load = (path, repeatX = 1, repeatY = 1) => {
    const url = new URL('../../assets/' + path, import.meta.url);
    const texture = textureLoader.load(url.href, undefined, undefined, () => {
      console.warn('No se pudo cargar el recurso local:', path);
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    if (repeatX !== 1 || repeatY !== 1) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeatX, repeatY);
    }
    return texture;
  };
  const world = makeWorld(THREE, scene, load, load('sprites/ember.svg'));
  const crowd = makeCrowd(THREE, scene);
  const blood = makeBlood(THREE, scene);
  const view = makeViewModel(THREE, camera, load('sprites/muzzle-flash.svg'));
  const viewProjection = new THREE.Matrix4(), frustum = new THREE.Frustum();
  const outdoorFog = new THREE.Color(0x524744), indoorFog = new THREE.Color(0x354547);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(51, 18, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { horizon: { value: fog.color }, zenith: { value: new THREE.Color(0x19252d) } },
    vertexShader: `varying vec3 vSlant;
      void main() {
        vSlant = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform vec3 horizon;
      uniform vec3 zenith;
      varying vec3 vSlant;
      void main() {
        vec3 d = normalize(vSlant);
        float height = smoothstep(0.01, 0.64, d.y);
        float haze = sin(d.x * 15.0 + d.z * 13.0) * sin(d.y * 25.0 + d.z * 6.0);
        vec3 c = mix(horizon, zenith, height) + haze * height * 0.012;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -5;
  sky.visible = false;
  scene.add(sky);
  const fixtures = [
    [0xff6328, 36, 10.5, 0, .46, 4.8], [0x86d7f6, 36, 9.6, 6.06, 3.62, .31],
    [0xffb46a, 37, 9.1, -6.9, 2.98, -6.36]
  ].map(([color, intensity, distance, x, y, z]) => {
    const light = new THREE.PointLight(color, intensity, distance, 2);
    light.position.set(x, y, z);
    return light;
  });
  let high = false;
  let debug = null, lastTime = 0, fov = 65, inside = 0, pixelRatio = 0;
  let width = 0, height = 0;

  function configure(budget, settings) {
    const w = Math.max(1, canvas.clientWidth || innerWidth), h = Math.max(1, canvas.clientHeight || innerHeight);
    const ratio = budget.scale(w, h, devicePixelRatio || 1);
    if (ratio !== pixelRatio || w !== width || h !== height) {
      pixelRatio = ratio;
      width = w;
      height = h;
      renderer.setDrawingBufferSize(w, h, ratio);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const shadows = settings.shadows && budget.profile.details;
    world.setDetails(budget.profile.details);
    if (shadows !== renderer.shadowMap.enabled) {
      renderer.shadowMap.enabled = sun.castShadow = shadows;
      renderer.shadowMap.needsUpdate = shadows;
      sun.shadow.needsUpdate = shadows;
    }
    const materialDetails = !!budget.profile.surfaces;
    if (materialDetails !== high) {
      high = materialDetails;
      world.surfaces(high);
      sky.visible = high;
      renderer.toneMapping = high ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
      renderer.toneMappingExposure = high ? 1.24 : 1;
      for (const light of fixtures) {
        if (high) scene.add(light);
        else scene.remove(light);
      }
    }
  }

  function draw(game, alpha, budget, settings, paused) {
    const p = game.player;
    const dt = Math.min(.15, Math.max(0, game.time - lastTime));
    lastTime = game.time;
    camera.position.set(p.previousX + (p.x - p.previousX) * alpha, p.previousY + (p.y - p.previousY) * alpha,
      p.previousZ + (p.z - p.previousZ) * alpha);
    camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    const baseFov = settings.fov;
    const targetFov = baseFov - (p.aim ? (game.weapon.spec.type === 'precision' ? 18 : 10) : 0) +
      (p.sprint && settings.cameraMotion ? 6 : 0);
    fov += (targetFov - fov) * Math.min(1, dt * 12);
    if (Math.abs(camera.fov - fov) >= .08) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const targetInside = p.z < -2.05 && p.z > -11 && Math.abs(p.x) < 9.95 ? 1 : 0;
    inside += (targetInside - inside) * Math.min(1, dt * 2.9);
    scene.fog = settings.fog ? fog : null;
    fog.color.copy(outdoorFog).lerp(indoorFog, inside);
    fog.density = .052 - inside * .021;
    scene.background.copy(fog.color);
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
    if (high) {
      sky.position.copy(camera.position);
      fixtures[0].intensity = 36 + (settings.reduced ? 0 : Math.sin(game.time * 3.2) * 3.8);
    }
    world.draw(game, budget.profile, settings, camera.position);
    crowd(game.enemies, game.time, alpha, camera, frustum, budget.profile.details);
    blood.draw(game.time, budget.profile, settings);
    view.draw(game, paused, settings.reduced || !settings.cameraMotion);
    renderer.render(scene, camera);
  }

  function event(event, game, budget, settings) {
    if (event.type === 'shot') view.shot(event.recoil);
    blood.event(event, game, budget.profile, settings);
    world.effects(event, game.time, budget.profile, settings.reduced);
  }

  function reset() {
    lastTime = 0;
    fov = 65;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    inside = 0;
    world.reset();
    blood.reset();
    view.reset();
  }

  function showDiagnostics(visible) {
    if (visible && !debug) debug = world.diagnostics();
    if (debug) debug.visible = visible;
  }

  function stats() {
    return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      width: canvas.width, height: canvas.height };
  }

  return { configure, draw, event, reset, showDiagnostics, stats };
}

import { PHASE } from './ai/horde.js';
import { makeAudio } from './core/audio.js';
import { bindInput } from './core/input.js';
import { GameLoop } from './core/loop.js';
import { loadRecord, loadSettings, readCheckpoint, saveCheckpoint, saveSettings, setRecord } from './core/settings.js';
import { resumeCheckpoint, validCheckpoint, waveCheckpoint } from './gameplay/checkpoint.js';
import { loadCapture, setCapture } from './ui/capture.js';
import { Session } from './gameplay/session.js';
import { FrameBudget } from './render/quality.js';
import { makeScreens } from './ui/screens.js';

const canvas = document.getElementById('game');
const touch = matchMedia('(pointer: coarse)').matches ||
  (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);
const lowPower = touch || (navigator.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4;
const settings = loadSettings();
const budget = new FrameBudget(lowPower);
budget.configure(settings.quality);
const audio = makeAudio(settings);
const screens = makeScreens(settings, touch, updatePreference);
const feedback = { hurt: 0, hit: 0, critical: false };
let state = 'menu', game = null, graphics = null, hadLock = false, installPrompt = null;
let debug = new URLSearchParams(location.search).get('debug') === '1';
let hudTime = -1;
let lostContext = false;
let checkpoint = readCheckpoint();
if (!validCheckpoint(checkpoint)) checkpoint = null;
screens.checkpoint(checkpoint);
loadCapture();

const controls = bindInput({
  canvas, touch, settings, playing: () => state === 'playing',
  look: (dx, dy, sensitivity, invert) => game?.look(dx, dy, sensitivity, invert),
  action
});

const loop = new GameLoop(step, draw);
screens.record(loadRecord(settings.difficulty), settings.difficulty);

function rememberRecord() {
  if (!game) return;
  setRecord(game.result(), game.difficulty);
  screens.record(loadRecord(settings.difficulty), settings.difficulty);
}

function rememberWave() {
  const save = game && waveCheckpoint(game);
  if (save) storeWave(save);
}

function storeWave(value) {
  checkpoint = value;
  saveCheckpoint(value);
  screens.checkpoint(value);
}

function show(next) {
  state = next;
  screens.showScreen(next);
}

function captureMouse() {
  if (touch || state !== 'playing' || !canvas.requestPointerLock) return;
  try {
    const request = canvas.requestPointerLock();
    request?.catch(() => screens.capture(state === 'playing' && !hadLock));
  } catch {
    screens.capture(state === 'playing');
  }
}

async function start(fromCheckpoint = false) {
  if (state === 'loading' || state === 'playing') return;
  audio.unlock();
  const saved = fromCheckpoint ? checkpoint : null;
  show('loading');
  // Let the browser paint the loading artwork before building the scene.
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (!graphics) {
    let module;
    try {
      module = await import('./render/scene.js');
    } catch (error) {
      console.error('Recursos del motor no disponibles.', error);
      show('menu');
      screens.openPanel('load', 'menu');
      return;
    }
    try {
      graphics = module.createTerminal(canvas);
    } catch (error) {
      console.warn('El navegador no pudo crear el contexto WebGL 2.', error);
      show('menu');
      screens.openPanel('graphics', 'menu');
      return;
    }
  }
  if (lostContext) { show('menu'); screens.openPanel('graphics', 'menu'); return; }
  rememberRecord();
  controls.clear();
  game = saved ? resumeCheckpoint(saved) : new Session(settings.difficulty);
  if (!saved) storeWave(null);
  feedback.hurt = feedback.hit = 0;
  feedback.critical = false;
  hudTime = -1;
  graphics.reset();
  show('playing');
  graphics.configure(budget, settings);
  graphics.showDiagnostics(debug);
  screens.fps(null);
  screens.readouts(game, feedback);
  screens.capture(!touch);
  audio.active(true);
  budget.reset();
  consumeEvents();
  loop.start();
  captureMouse();
}

function pause() {
  if (state !== 'playing') return;
  loop.stop();
  controls.clear();
  show('paused');
  hadLock = false;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  audio.active(false);
  rememberRecord();
  rememberWave();
  if (!lostContext) graphics.draw(game, 1, budget, settings, true);
}

function resume() {
  if (state !== 'paused' || lostContext) return;
  audio.unlock();
  show('playing');
  budget.reset();
  screens.fps(null);
  screens.capture(!touch);
  audio.active(true);
  loop.start();
  captureMouse();
}

function leave() {
  loop.stop();
  controls.clear();
  audio.active(false);
  rememberRecord();
  rememberWave();
  game = null;
  show('menu');
}

function defeat() {
  loop.stop();
  controls.clear();
  show('over');
  hadLock = false;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  audio.active(false, true);
  screens.result(game);
  rememberRecord();
  storeWave(null);
}

function updatePreference(key, value, persist) {
  if (!Object.hasOwn(settings, key)) return;
  settings[key] = value;
  if (persist) saveSettings(settings);
  audio.adjust();
  if (key === 'quality') budget.configure(value);
  if (key === 'difficulty') screens.record(loadRecord(value), value);
  if (graphics && game && ['quality', 'shadows', 'fog', 'reduced', 'blood', 'cameraMotion', 'fov'].includes(key)) {
    if (!lostContext) {
      graphics.configure(budget, settings);
      graphics.draw(game, 1, budget, settings, true);
    }
  }
}

function consumeEvents() {
  for (const event of game.events) {
    graphics.event(event, game, budget, settings);
    audio.play(event, game.player, game.weapon);
    if (event.type === 'hit') {
      feedback.hit = game.time + (event.eliminated ? .23 : .15);
      feedback.critical = event.head;
    }
    if (event.type === 'hurt') feedback.hurt = game.time + .24;
    if (event.type === 'round' || event.type === 'waveClear' || event.type === 'purchase' ||
        event.type === 'reload' || event.type === 'equip' || event.type === 'collect') hudTime = -1;
    if (event.type === 'waveClear') rememberRecord();
    if (game.intermission > 0 && ['waveClear', 'purchase', 'boxClaim', 'repair', 'collect', 'loaded', 'equip'].includes(event.type)) rememberWave();
  }
  game.events.length = 0;
  if (game.over && state === 'playing') defeat();
}

function step(dt) {
  game.step(dt, controls.read());
  if (game.events.length) consumeEvents();
}

function showStats(sample) {
  if (!debug) { screens.diagnostics(''); return; }
  const stats = graphics.stats();
  const counts = {};
  for (const enemy of game.enemies) counts[enemy.state] = (counts[enemy.state] || 0) + 1;
  const phases = Object.entries(counts).map(([key, count]) => PHASE[key] + ' ' + count).join(' · ');
  const p = game.player;
  screens.diagnostics(`${budget.profile.label} · ${stats.width}×${stats.height} · ${sample.fps} FPS
Dibujos ${stats.calls} · Triángulos ${stats.triangles} · P95 ${sample.p95} ms
Posición ${p.x.toFixed(1)}, ${p.z.toFixed(1)} · Activos ${game.alive} · Restan por salir ${game.pending}
${phases}`);
}

function draw(now, alpha) {
  graphics.draw(game, alpha, budget, settings, false);
  const sample = budget.frame(now);
  if (sample) {
    screens.fps(sample.fps);
    showStats(sample);
    if (sample.changed) graphics.configure(budget, settings);
  }
  if (game.time >= hudTime) {
    hudTime = game.time + .066;
    screens.readouts(game, feedback);
    audio.scene(game.player, game.time);
  } else {
    screens.frameFeedback(game, feedback);
  }
}

async function install() {
  if (!installPrompt) { screens.openPanel('install', 'menu'); return; }
  const prompt = installPrompt;
  installPrompt = null;
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice?.outcome === 'accepted') document.getElementById('install-app-button').hidden = true;
  } catch {
    screens.openPanel('install', 'menu');
  }
}

function action(name) {
  if (name === 'escape') {
    if (screens.closePanel()) return;
    if (state === 'playing') pause();
    else if (state === 'paused') resume();
    return;
  }
  if (state === 'loading') return;
  switch (name) {
    case 'play': if (checkpoint) screens.openPanel('confirmNew', 'menu'); else start(); break;
    case 'new-game': case 'restart': start(); break;
    case 'continue': if (checkpoint) start(true); break;
    case 'main-menu': leave(); break;
    case 'options': case 'controls': case 'credits': screens.openPanel(name, 'menu'); break;
    case 'pause-options': screens.openPanel('options', 'paused'); break;
    case 'pause-controls': screens.openPanel('controls', 'paused'); break;
    case 'confirm-restart': screens.openPanel('confirmRestart', 'paused'); break;
    case 'confirm-menu': screens.openPanel('confirmMenu', 'paused'); break;
    case 'panel-back': screens.closePanel(); break;
    case 'install': install(); break;
    case 'clear-capture': changeCapture(null); break;
    case 'pause': pause(); break;
    case 'resume': resume(); break;
    case 'capture': captureMouse(); break;
  }
  if (state !== 'playing') return;
  switch (name) {
    case 'reload': game.reload(); break;
    case 'slot0': game.equip(0); break;
    case 'slot1': game.equip(1); break;
    case 'swap': game.equip((game.equipped + 1) % game.weapons.length); break;
    case 'interact': game.interact(); hudTime = -1; break;
    case 'debug':
      debug = !debug;
      graphics.showDiagnostics(debug);
      if (!debug) screens.diagnostics('');
      break;
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest?.('[data-action]');
  if (button) action(button.dataset.action);
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) {
    hadLock = true;
    screens.capture(false);
  } else if (hadLock) {
    hadLock = false;
    pause();
  }
});
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => { rememberRecord(); rememberWave(); });
window.addEventListener('resize', () => {
  controls.resize();
  if (!graphics || !game || lostContext) return;
  graphics.configure(budget, settings);
  if (state !== 'playing') graphics.draw(game, 1, budget, settings, true);
});
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  lostContext = true;
  pause();
});
canvas.addEventListener('webglcontextrestored', () => {
  lostContext = false;
  if (game) graphics.configure(budget, settings);
});
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  document.getElementById('install-app-button').hidden = true;
});
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) {
  document.getElementById('install-app-button').hidden = true;
}
if ('serviceWorker' in navigator && isSecureContext) {
  navigator.serviceWorker.register(new URL('../service-worker.js', import.meta.url)).catch(error => {
    console.warn('No se activó el modo sin conexión de la app.', error);
  });
}

async function changeCapture(file) {
  const status = document.getElementById('capture-status');
  if (status) status.textContent = await setCapture(file);
}
document.addEventListener('change', event => {
  if (event.target.id === 'capture-file' && event.target.files.length) changeCapture(event.target.files[0]);
});

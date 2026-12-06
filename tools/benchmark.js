import { Session } from '../src/gameplay/session.js';
import { resetEnemy, switchPhase } from '../src/ai/horde.js';
import { createTerminal } from '../src/render/scene.js';
import { FrameBudget } from '../src/render/quality.js';
import { loadSettings } from '../src/core/settings.js';
import { GameLoop } from '../src/core/loop.js';

const button = document.querySelector('#run'), report = document.querySelector('#report');
const names = ['Inicio de ronda', 'Patio con 16 infectados y lava', 'Interior de la estación'];
const idle = { forward: 0, side: 0 };
let graphics;

button.addEventListener('click', () => {
  button.disabled = true;
  const started = performance.now();
  const duration = Number(document.querySelector('#duration').value) * 1000;
  const settings = loadSettings();
  const budget = new FrameBudget(matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory ?? 8) <= 4);
  budget.configure(settings.quality);
  try { graphics ??= createTerminal(document.querySelector('#view')); }
  catch { button.disabled = false; report.textContent = 'WebGL 2 no está disponible.'; return; }
  graphics.reset();
  graphics.configure(budget, settings);
  let game, phase = -1, last = null, firstFrame, firstRenderCost;
  const intervals = [[], [], []], counts = [0, 0, 0];
  let seed = 1974;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  function stage(index) {
    phase = index;
    game = new Session('normal', random);
    game.safeUntil = Infinity;
    if (phase === 2) Object.assign(game.player, { x: 0, previousX: 0, z: -7, previousZ: -7, yaw: Math.PI });
    if (phase === 1) {
      game.pending = 0;
      for (let i = 0; i < 16; i++) {
        const e = game.enemyPool.pop();
        resetEnemy(e, (i % 4 - 1.5) * 1.35, 2.4 + Math.floor(i / 4) * 1.3, 10, game.wave, game.player, random);
        switchPhase(e, 'chase');
        game.enemies.push(e);
      }
    }
    report.textContent = names[index];
  }
  stage(0);
  function step(dt) {
    if (phase === 1) {
      // Keep the group in view and exercise the same animation and effects each run.
      game.time += dt;
      for (const enemy of game.enemies) {
        enemy.walk = 1;
        enemy.stride += dt * 6;
        enemy.burn = enemy.id % 4 === 0 ? 3 : 0;
        enemy.heading = 0;
      }
      if (Math.floor(game.time * 4) !== Math.floor((game.time - dt) * 4)) {
        const e = game.enemies[Math.floor(game.time * 4) % 16];
        graphics.event({ type: 'shot', recoil: .4, impact: { x: e.x, y: 1.4, z: e.z, enemy: true } }, game, budget, settings);
      }
    } else {
      game.step(dt, idle);
      for (const event of game.events) graphics.event(event, game, budget, settings);
      game.events.length = 0;
    }
  }
  function finish(message) {
    loop.stop(); document.removeEventListener('visibilitychange', visibility);
    button.disabled = false;
    report.textContent = message;
  }
  function visibility() { if (document.hidden) finish('Prueba interrumpida al ocultar la pestaña.'); }
  function draw(now, alpha) {
    if (firstFrame === undefined) firstFrame = now;
    const elapsed = now - firstFrame;
    if (last !== null) intervals[phase].push(now - last);
    if (elapsed >= duration) {
      const lines = intervals.map((times, index) => {
        times.sort((a, b) => a - b);
        const median = times[Math.floor(times.length / 2)];
        const p95 = times[Math.ceil(times.length * .95) - 1];
        return names[index] + ' · ' + Math.round(1000 / median) + ' FPS mediana · P95 ' + Math.round(p95) + ' ms · ' + counts[index] + ' llamadas';
      });
      finish('Primer render tras pulsar · ' + Math.round(firstRenderCost) + ' ms\n' + lines.join('\n'));
      return;
    }
    const next = Math.floor(elapsed / duration * 3);
    if (next !== phase) stage(next);
    graphics.draw(game, alpha, budget, settings, false);
    firstRenderCost ??= performance.now() - started;
    counts[phase] = Math.max(counts[phase], graphics.stats().calls);
    if (budget.frame(now)?.changed) graphics.configure(budget, settings);
    last = now;
  }
  const loop = new GameLoop(step, draw);
  document.addEventListener('visibilitychange', visibility);
  loop.start();
});

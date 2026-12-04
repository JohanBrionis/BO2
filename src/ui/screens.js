import { DIFFICULTIES } from '../data/rules.js';
import { weaponStats } from '../data/weapons.js';
import { QUALITY } from '../render/quality.js';

const byId = id => document.getElementById(id);
const integer = new Intl.NumberFormat('es-CO');
const roundNumber = round => String(round).padStart(2, '0');
const labelNumber = value => integer.format(value);

function text(element, value) {
  const next = String(value);
  if (element.textContent !== next) element.textContent = next;
}

const controls = `<dl class="controls-list">
  <dt><kbd>W A S D</kbd></dt><dd>Moverse</dd>
  <dt><kbd>Ratón</kbd></dt><dd>Mirar</dd>
  <dt><kbd>Clic izquierdo / derecho</kbd></dt><dd>Disparar / apuntar</dd>
  <dt><kbd>Shift / Ctrl o C</kbd></dt><dd>Correr / agacharse</dd>
  <dt><kbd>Espacio</kbd></dt><dd>Saltar</dd>
  <dt><kbd>R / E</kbd></dt><dd>Recargar / usar</dd>
  <dt><kbd>1, 2 o rueda</kbd></dt><dd>Cambiar arma</dd>
  <dt><kbd>Esc</kbd></dt><dd>Pausa</dd>
</dl>
<p>En móvil, mueve el joystick para caminar y arrastra el lado derecho de la pantalla para mirar. Toca Mira, Correr o Agacha para activar o desactivar cada acción. Puedes jugar con el teléfono en horizontal o vertical.</p>`;

function settingRow(label, control) {
  return `<label class="setting-row"><span>${label}</span>${control}</label>`;
}

function options(settings, fromPause) {
  function range(key, label, min = '0', max = '1', step = '.05') {
    return settingRow(label, `<input type="range" data-pref="${key}" min="${min}" max="${max}" step="${step}" value="${settings[key]}">`);
  }
  function check(key, label) {
    return settingRow(label, `<input type="checkbox" data-pref="${key}" ${settings[key] ? 'checked' : ''}>`);
  }
  function select(key, label, values) {
    const choices = values.map(([value, name]) => `<option value="${value}" ${settings[key] === value ? 'selected' : ''}>${name}</option>`).join('');
    return settingRow(label, `<select data-pref="${key}">${choices}</select>`);
  }
  return `<h3 class="setting-heading">Partida</h3>
    ${select('difficulty', 'Dificultad', Object.entries(DIFFICULTIES).map(([id, value]) => [id, value.label]))}
    ${fromPause ? '<p class="panel-hint">La dificultad se aplica al iniciar otra partida.</p>' : ''}
    ${range('sensitivity', 'Sensibilidad', '.0007', '.004', '.0001')}
    ${check('invert', 'Invertir mirada vertical')}
    <h3 class="setting-heading">Gráficos</h3>
    ${select('quality', 'Calidad', [['auto', 'Automática'], ...Object.entries(QUALITY).map(([id, value]) => [id, value.label])])}
    ${check('fog', 'Niebla')}
    ${check('shadows', 'Sombras en calidad media y alta')}
    ${check('reduced', 'Reducir partículas y destellos')}
    <h3 class="setting-heading">Audio</h3>
    ${range('master', 'Volumen general')}${range('ambience', 'Ambiente')}${range('weapons', 'Armas')}
    ${range('ui', 'Avisos')}${range('music', 'Música')}`;
}

function installInstructions() {
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return '<p>En Safari, abre Compartir y elige <strong>Añadir a pantalla de inicio</strong>. Confirma con Añadir.</p>';
  }
  if (/Android/i.test(agent)) {
    return '<p>En el menú del navegador, elige <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.</p>';
  }
  return '<p>Busca <strong>Instalar aplicación</strong> en el menú del navegador o en la barra de direcciones.</p>';
}

const PANEL_CONTENT = {
  controls: ['Controles', controls],
  credits: ['Créditos', '<p>Última Guardia es un juego de supervivencia en la arena original de Terminal Cero.</p><p>Motor 3D: Three.js 0.180.0 con licencia MIT. Los modelos, la señalización y los efectos de sonido se crean para el proyecto.</p>'],
  graphics: ['Motor 3D no disponible', '<p>Para jugar, abre la página en un navegador con WebGL 2 y aceleración por hardware habilitada. En Chrome o Brave, el ajuste de aceleración está en Configuración → Sistema.</p>'],
  load: ['No se pudo cargar la terminal', '<p>Vuelve a abrir la página con conexión, o revisa que la copia local incluya las carpetas <strong>src</strong>, <strong>assets</strong> y <strong>vendor</strong>.</p>'],
  confirmRestart: ['¿Reiniciar la partida?', '<p>Empezarás desde la ronda 1. Se guardará el récord de esta partida.</p>'],
  confirmMenu: ['¿Volver al menú?', '<p>Se cerrará la partida actual y se guardará su récord.</p>']
};

export function makeScreens(settings, touch, onPreference) {
  const menu = byId('main-menu'), pause = byId('pause-screen'), defeat = byId('gameover-screen');
  const panel = byId('subpanel'), title = byId('panel-title'), content = byId('panel-content');
  const canvas = byId('game'), hud = byId('hud'), mobile = byId('mobile-controls'), capture = byId('capture-hint');
  const play = menu.querySelector('[data-action="play"]');
  let panelOrigin, returnFocus, dialog;
  const nodes = Object.fromEntries([
    'round-value', 'banner-round', 'round-banner', 'wave-status', 'wave-remaining', 'points-value',
    'health-value', 'health-fill', 'ammo-mag', 'ammo-reserve', 'weapon-name', 'weapon-status',
    'interact-prompt', 'interact-label', 'interact-key', 'crosshair', 'supply-bonus',
    'fps-value', 'diagnostics'
  ].map(id => [id, byId(id)]));
  nodes['interact-key'].textContent = touch ? 'USAR' : 'E';

  function focusButton(screen) { screen.querySelector('button:not([hidden])')?.focus({ preventScroll: true }); }

  function showScreen(state) {
    const menuVisible = state === 'menu' || state === 'loading';
    menu.hidden = !menuVisible;
    menu.inert = false;
    pause.hidden = state !== 'paused';
    defeat.hidden = state !== 'over';
    panel.hidden = true;
    panelOrigin = null;
    dialog = pause.hidden ? defeat.hidden ? null : defeat : pause;
    canvas.hidden = menuVisible;
    hud.hidden = state !== 'playing';
    mobile.hidden = state !== 'playing' || !touch;
    capture.hidden = true;
    document.body.classList.toggle('in-game', !menuVisible);
    document.body.classList.toggle('touch-game', touch && state === 'playing');
    play.disabled = state === 'loading';
    byId('boot-status').hidden = state !== 'loading';
    if (dialog) {
      dialog.scrollTop = 0;
      focusButton(dialog);
    } else if (state === 'menu') {
      menu.scrollTop = 0;
      play.focus({ preventScroll: true });
    }
  }

  function openPanel(name, origin) {
    panelOrigin = origin;
    returnFocus = document.activeElement;
    const fromPause = origin === 'paused';
    let entry = PANEL_CONTENT[name];
    if (name === 'options') entry = ['Opciones', options(settings, fromPause)];
    if (name === 'install') entry = ['Instalar aplicación', installInstructions()];
    const [heading, body] = entry;
    text(title, heading);
    const confirmation = name === 'confirmRestart' ? ['restart', 'Reiniciar partida'] :
      name === 'confirmMenu' ? ['main-menu', 'Salir al menú'] : null;
    content.innerHTML = body + `<div class="panel-actions">
      <button type="button" class="menu-button ${confirmation ? '' : 'primary'}" data-action="panel-back">${confirmation ? 'Cancelar' : 'Volver'}</button>
      ${confirmation ? `<button type="button" class="menu-button primary" data-action="${confirmation[0]}">${confirmation[1]}</button>` : ''}
    </div>`;
    menu.inert = !fromPause;
    if (fromPause) pause.hidden = true;
    panel.hidden = false;
    panel.scrollTop = 0;
    dialog = panel;
    title.focus({ preventScroll: true });
  }

  function closePanel() {
    if (panel.hidden) return false;
    const wasPaused = panelOrigin === 'paused';
    panel.hidden = true;
    menu.inert = false;
    pause.hidden = !wasPaused;
    dialog = wasPaused ? pause : null;
    if (returnFocus?.isConnected && returnFocus !== document.body) returnFocus.focus({ preventScroll: true });
    else focusButton(wasPaused ? pause : menu);
    panelOrigin = null;
    return true;
  }

  content.addEventListener('input', event => {
    if (event.target.type === 'range') onPreference(event.target.dataset.pref, Number(event.target.value), false);
  });
  content.addEventListener('change', event => {
    const input = event.target;
    const key = input.dataset.pref;
    if (!key) return;
    const value = input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
    onPreference(key, value, true);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || !dialog) return;
    const entries = [...dialog.querySelectorAll('button, input, select')].filter(node => !node.disabled && !node.hidden);
    if (entries.length === 0) return;
    const first = entries[0], last = entries[entries.length - 1], active = document.activeElement;
    if (event.shiftKey && (active === first || !entries.includes(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !entries.includes(active))) {
      event.preventDefault();
      first.focus();
    }
  });

  function readouts(game, times) {
    const { weapon } = game, stats = weaponStats(weapon);
    const danger = game.inLava;
    const banner = game.time < game.bannerUntil;
    const remaining = game.remaining;
    text(nodes['round-value'], roundNumber(game.round));
    text(nodes['banner-round'], roundNumber(game.round));
    nodes['round-banner'].hidden = !banner;
    text(nodes['wave-status'], danger ? 'Sal de la lava' : game.intermission > 0 ? 'Siguiente ronda' : 'Oleada en curso');
    text(nodes['wave-remaining'], danger ? '' : game.intermission > 0 ? Math.ceil(game.intermission) + ' s' : remaining + ' restantes');
    text(nodes['points-value'], labelNumber(game.points));
    text(nodes['health-value'], Math.ceil(game.health));
    const health = Math.max(0, Math.ceil(game.health)) + '%';
    if (nodes['health-fill'].style.width !== health) nodes['health-fill'].style.width = health;
    text(nodes['ammo-mag'], weapon.mag);
    text(nodes['ammo-reserve'], weapon.reserve);
    text(nodes['weapon-name'], stats.name);
    const ammoStatus = weapon.reserve ? 'Pulsa recargar' : 'Sin munición';
    text(nodes['weapon-status'], game.reloadLeft ? 'Recargando' : weapon.mag === 0 ? ammoStatus : '');
    const offer = game.offer();
    const notice = game.noticeUntil > game.time;
    nodes['interact-prompt'].hidden = !notice && !offer;
    nodes['interact-key'].hidden = notice || !offer;
    if (notice) text(nodes['interact-label'], game.notice);
    else if (offer) text(nodes['interact-label'], offer.label + (offer.price === null ? '' : ' · ' + labelNumber(offer.price)));
    hud.classList.toggle('under-lava', danger);
    hud.classList.toggle('aiming', game.player.aim);
    hud.classList.toggle('is-hit', game.time < times.hurt && !settings.reduced);
    nodes.crosshair.classList.toggle('hit', game.time < times.hit);
    nodes.crosshair.classList.toggle('critical', times.critical);
    const signal = game.bonusUntil > game.time;
    nodes['supply-bonus'].hidden = !signal;
    if (signal) text(nodes['supply-bonus'], 'Bono de guardia · ×2 · ' + Math.ceil(game.bonusUntil - game.time) + ' s');
  }

  function frameFeedback(game, times) {
    hud.classList.toggle('is-hit', game.time < times.hurt && !settings.reduced);
    nodes.crosshair.classList.toggle('hit', game.time < times.hit);
    nodes.crosshair.classList.toggle('critical', times.critical);
  }
  function fps(value) {
    text(nodes['fps-value'], value ?? '—');
    nodes['fps-value'].parentElement.classList.toggle('low', value !== null && value < 25);
  }
  function diagnostics(value) {
    nodes.diagnostics.hidden = !value;
    if (value) text(nodes.diagnostics, value);
  }
  function record(best) {
    byId('best-record').hidden = best.round === 0;
    text(byId('best-values'), 'Ronda ' + best.round + ' · ' + labelNumber(best.score) + ' puntos · ' + best.kills + ' bajas');
  }
  function result(game) {
    text(byId('result-round'), roundNumber(game.round));
    text(byId('result-kills'), game.kills);
    text(byId('result-points'), labelNumber(game.score));
  }
  return {
    showScreen, openPanel, closePanel, readouts, frameFeedback, fps, diagnostics, record, result,
    capture: visible => { capture.hidden = !visible; }
  };
}

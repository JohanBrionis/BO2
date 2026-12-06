import { DIFFICULTIES, PERKS } from '../data/rules.js';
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
<p>En móvil, mueve el joystick izquierdo. Llévalo hacia delante hasta el borde para correr. Arrastra el lado derecho o el botón de disparo derecho para mirar. El disparo auxiliar izquierdo deja libre el pulgar derecho.</p>
<p>Acércate a las máquinas y mira su frontal para ver el precio y el efecto. Usa la mano para comprar, recoger el premio de la caja o reponer un tablón de la ventana oeste.</p>`;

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
    ${range('fov', 'Campo de visión', '56', '82', '1')}
    <h3 class="setting-heading">Gráficos</h3>
    ${select('quality', 'Calidad', [['auto', 'Automática'], ...Object.entries(QUALITY).map(([id, value]) => [id, value.label])])}
    ${check('fog', 'Niebla')}
    ${check('shadows', 'Sombras en calidad media y alta')}
    ${check('reduced', 'Reducir partículas y destellos')}
    ${check('cameraMotion', 'Movimiento de cámara y balanceo')}
    ${check('blood', 'Sangre y huellas de impacto')}
    <h3 class="setting-heading">Audio</h3>
    ${range('master', 'Volumen general')}${range('ambience', 'Ambiente')}${range('weapons', 'Armas')}
    ${range('ui', 'Avisos')}${range('music', 'Música')}
    <h3 class="setting-heading">Pantalla de carga</h3>
    <label class="capture-picker">Usar una captura propia<input type="file" id="capture-file" accept="image/png,image/jpeg,image/webp"></label>
    <button type="button" class="menu-button" data-action="clear-capture">Usar imagen de la terminal</button>
    <p id="capture-status" class="panel-hint" role="status">La imagen se guarda en este dispositivo.</p>`;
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
  credits: ['Créditos', '<p>Última Guardia · Terminal Cero. Supervivencia en solitario, con sonido original sintetizado y motor Three.js 0.180.0 (MIT).</p><p>Manos de para (OpenGameArt), infectados adaptados de MakeHuman, materiales de Poly Haven y banco de Kirill Sannikov. Estos recursos se distribuyen bajo CC0.</p>'],
  graphics: ['Motor 3D no disponible', '<p>Para jugar, abre la página en un navegador con WebGL 2 y aceleración por hardware habilitada. En Chrome o Brave, el ajuste de aceleración está en Configuración → Sistema.</p>'],
  load: ['No se pudo cargar la terminal', '<p>Vuelve a abrir la página con conexión, o revisa que la copia local incluya las carpetas <strong>src</strong>, <strong>assets</strong> y <strong>vendor</strong>.</p>'],
  confirmRestart: ['¿Reiniciar la partida?', '<p>Empezarás desde la ronda 1. Se guardará el récord de esta partida.</p>'],
  confirmMenu: ['¿Volver al menú?', '<p>Tu récord se conserva. Cuando completas una ronda puedes continuar desde el comienzo de la siguiente.</p>'],
  confirmNew: ['¿Empezar desde la ronda 1?', '<p>Al iniciar la partida nueva se sustituirá el último punto de guardado.</p>']
};

export function makeScreens(settings, touch, onPreference) {
  const menu = byId('main-menu'), pause = byId('pause-screen'), defeat = byId('gameover-screen');
  const panel = byId('subpanel'), title = byId('panel-title'), content = byId('panel-content');
  const canvas = byId('game'), hud = byId('hud'), mobile = byId('mobile-controls'), capture = byId('capture-hint');
  const play = menu.querySelector('[data-action="play"]');
  const resumeSave = byId('continue-game'), touchUse = mobile.querySelector('[data-touch="interact"]');
  const tray = byId('perk-tray');
  const badges = Object.entries(PERKS).map(([id, perk]) => {
    const badge = document.createElement('span');
    badge.title = perk.name + ' · ' + perk.effect;
    badge.setAttribute('aria-label', badge.title);
    badge.style.setProperty('--perk', perk.color);
    badge.textContent = perk.symbol;
    tray.append(badge);
    return [id, badge];
  });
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
    resumeSave.disabled = state === 'loading';
    menu.classList.toggle('is-loading', state === 'loading');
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
    if (name === 'install') entry = ['Instalar aplicación', installInstructions() +
      '<p role="status" id="offline-ready">' + (navigator.serviceWorker?.controller
        ? 'La terminal está guardada para jugar sin conexión.' : 'Abre la página con conexión para guardar la primera descarga.') + '</p>'];
    const [heading, body] = entry;
    text(title, heading);
    const confirmation = name === 'confirmNew' ? ['new-game', 'Iniciar partida'] : name === 'confirmRestart' ? ['restart', 'Reiniciar partida'] :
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
    const health = Math.ceil(game.health / game.maxHealth * 100) + '%';
    if (nodes['health-fill'].style.width !== health) nodes['health-fill'].style.width = health;
    text(nodes['ammo-mag'], weapon.mag);
    text(nodes['ammo-reserve'], weapon.reserve);
    text(nodes['weapon-name'], stats.name);
    const ammoStatus = weapon.reserve ? 'Pulsa recargar' : 'Sin munición';
    text(nodes['weapon-status'], game.reloadLeft ? 'Recargando' : weapon.mag === 0 ? ammoStatus : '');
    const offer = game.offer();
    touchUse.hidden = !offer;
    tray.hidden = game.perks.size === 0;
    for (const [id, badge] of badges) badge.hidden = !game.perks.has(id);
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
  function checkpoint(save) {
    resumeSave.hidden = !save;
    play.classList.toggle('primary', !save);
    if (save) text(resumeSave, 'Continuar · Ronda ' + roundNumber(save.round));
  }
  function record(best, difficulty) {
    byId('best-record').hidden = best.round === 0;
    text(byId('best-values'), (DIFFICULTIES[difficulty]?.label ?? '') + ' · Ronda ' + best.round + ' · ' + labelNumber(best.score) + ' puntos · ' + best.kills + ' bajas');
  }
  function result(game) {
    text(byId('result-round'), roundNumber(game.round));
    text(byId('result-kills'), game.kills);
    text(byId('result-points'), labelNumber(game.score));
  }
  return {
    showScreen, openPanel, closePanel, readouts, frameFeedback, fps, diagnostics, record, result, checkpoint,
    capture: visible => { capture.hidden = !visible; }
  };
}

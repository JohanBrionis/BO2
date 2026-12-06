const TOUCH_TOGGLES = new Set(['aim', 'sprint', 'crouch']);

export function bindInput({ canvas, touch, settings, playing, look, action }) {
  const keys = new Set();
  const toggles = { aim: false, sprint: false, crouch: false };
  const gestures = new Map();
  const state = { forward: 0, side: 0, sprint: false, aim: false, crouch: false, trigger: false, pressed: false, jump: false };
  const pad = document.getElementById('move-pad'), stick = document.getElementById('move-stick');
  const lookArea = document.getElementById('touch-look-zone');
  const touchButtons = [...document.querySelectorAll('[data-touch]')];
  let movePointer = null, lookPointer = null, padRect;
  let fireFingers = 0, stickSprint = false;
  let touchScale = turnScale();
  let forward = 0, side = 0, mouseFire = false, mouseAim = false, crouch = false;
  let pressing = false, jumping = false;

  function holdTrigger() { pressing = true; }
  function read() {
    const w = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
    const s = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    state.forward = Math.max(-1, Math.min(1, forward + w));
    state.side = Math.max(-1, Math.min(1, side + s));
    state.sprint = toggles.sprint || stickSprint || keys.has('ShiftLeft') || keys.has('ShiftRight');
    state.aim = toggles.aim || mouseAim;
    state.crouch = toggles.crouch || crouch || keys.has('ControlLeft') || keys.has('ControlRight');
    state.trigger = fireFingers > 0 || mouseFire;
    state.pressed = pressing;
    state.jump = jumping;
    pressing = jumping = false;
    return state;
  }
  function paintToggled(button, on) {
    button.classList.toggle('is-active', on);
    if (button.hasAttribute('aria-pressed')) button.setAttribute('aria-pressed', String(on));
  }
  function parkStick() {
    movePointer = null;
    stickSprint = false;
    forward = side = 0;
    stick.style.transform = '';
  }
  function clear() {
    keys.clear();
    resetGestures();
    mouseFire = mouseAim = crouch = jumping = pressing = false;
    for (const key of Object.keys(toggles)) toggles[key] = false;
    for (const button of touchButtons) paintToggled(button, false);
  }

  document.addEventListener('keydown', event => {
    if (event.code === 'Escape') {
      if (!event.repeat) action('escape');
      return;
    }
    if (event.code === 'F3' && !event.repeat && playing()) {
      event.preventDefault();
      action('debug');
      return;
    }
    if (!playing()) return;
    keys.add(event.code);
    if (event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    if (event.code === 'KeyE') action('interact');
    if (event.code === 'KeyR') action('reload');
    if (event.code === 'Space') jumping = true;
    if (event.code === 'KeyC') crouch = !crouch;
    if (event.code === 'Digit1') action('slot0');
    if (event.code === 'Digit2') action('slot1');
  });
  document.addEventListener('keyup', event => keys.delete(event.code));
  document.addEventListener('mousemove', event => {
    if (playing() && document.pointerLockElement === canvas) {
      look(event.movementX, event.movementY, settings.sensitivity, settings.invert);
    }
  });
  canvas.addEventListener('mousedown', event => {
    if (!playing() || touch) return;
    if (document.pointerLockElement !== canvas) { action('capture'); return; }
    if (event.button === 0) { mouseFire = true; holdTrigger(); }
    if (event.button === 2) mouseAim = true;
  });
  canvas.addEventListener('wheel', event => {
    if (!playing() || touch) return;
    event.preventDefault();
    if (event.deltaY) action('swap');
  }, { passive: false });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  document.addEventListener('mouseup', event => {
    if (event.button === 0) mouseFire = false;
    if (event.button === 2) mouseAim = false;
  });

  function turnScale() {
    // The same swipe across a phone's short edge should turn roughly the same angle.
    const shortEdge = Math.min(window.innerWidth, window.innerHeight);
    return 2.7 * Math.max(.65, Math.min(1.35, 390 / Math.max(1, shortEdge)));
  }

  function moveStick(event) {
    const radius = padRect.width * .32;
    const dx = event.clientX - padRect.left - padRect.width / 2;
    const dy = event.clientY - padRect.top - padRect.height / 2;
    const length = Math.hypot(dx, dy) || 1;
    const displacement = Math.min(1, length / radius);
    const strength = Math.max(0, (displacement - .13) / .87);
    side = dx / length * strength;
    forward = -dy / length * strength;
    stickSprint = -dy > radius * 1.36 && Math.abs(dx) < -dy * .62;
    stick.style.transform = `translate(${dx / length * displacement * radius}px, ${dy / length * displacement * radius}px)`;
  }

  function beginGesture(event, kind) {
    if (!playing() || gestures.has(event.pointerId)) return;
    const target = event.currentTarget;
    // Each surface can hold one finger. Both fire buttons can be held independently.
    for (const gesture of gestures.values()) if (gesture.target === target) return;
    const id = event.pointerId;
    target.setPointerCapture(id);
    gestures.set(id, { kind, target, x: event.clientX, y: event.clientY });
    if (kind === 'move') {
      movePointer = id;
      padRect = pad.getBoundingClientRect();
      moveStick(event);
    } else {
      if (kind === 'fire' || kind === 'fire-alt') {
        fireFingers++;
        holdTrigger();
        paintToggled(target, true);
      }
      if ((kind === 'look' || kind === 'fire') && lookPointer === null) lookPointer = id;
    }
  }

  function drag(event) {
    const id = event.pointerId, gesture = gestures.get(id);
    if (!gesture || !playing()) return;
    if (id === movePointer) {
      moveStick(event);
      return;
    }
    if (gesture.kind !== 'look' && gesture.kind !== 'fire') return;
    if (lookPointer === null) lookPointer = id;
    if (id === lookPointer) {
      const fine = toggles.aim ? .66 : 1;
      look(event.clientX - gesture.x, event.clientY - gesture.y,
        settings.sensitivity * touchScale * fine, settings.invert);
    }
    gesture.x = event.clientX;
    gesture.y = event.clientY;
  }

  function endGesture(event) {
    const id = event.pointerId, gesture = gestures.get(id);
    if (!gesture) return;
    gestures.delete(id);
    if (id === movePointer) parkStick();
    if (id === lookPointer) lookPointer = null;
    if (gesture.kind === 'fire' || gesture.kind === 'fire-alt') {
      fireFingers--;
      paintToggled(gesture.target, false);
    }
  }

  function resetGestures() {
    for (const [id, gesture] of gestures) {
      if (gesture.target.hasPointerCapture(id)) gesture.target.releasePointerCapture(id);
      if (gesture.kind === 'fire' || gesture.kind === 'fire-alt') paintToggled(gesture.target, false);
    }
    gestures.clear();
    fireFingers = 0;
    lookPointer = null;
    parkStick();
  }

  function bindGesture(target, kind) {
    target.addEventListener('pointerdown', event => beginGesture(event, kind));
    target.addEventListener('pointermove', drag);
    for (const type of ['pointercancel', 'pointerup', 'lostpointercapture']) {
      target.addEventListener(type, endGesture);
    }
  }

  bindGesture(pad, 'move');
  bindGesture(lookArea, 'look');
  for (const button of touchButtons) {
    const name = button.dataset.touch;
    if (name === 'fire' || name === 'fire-alt') {
      bindGesture(button, name);
      continue;
    }
    button.addEventListener('pointerdown', () => {
      if (!playing()) return;
      if (TOUCH_TOGGLES.has(name)) {
        toggles[name] = !toggles[name];
        paintToggled(button, toggles[name]);
        if (toggles[name] && (name === 'sprint' || name === 'crouch')) {
          const other = name === 'sprint' ? 'crouch' : 'sprint';
          toggles[other] = false;
          paintToggled(touchButtons.find(item => item.dataset.touch === other), false);
        }
      } else if (name === 'jump') {
        jumping = true;
      } else {
        action(name);
      }
    });
  }

  function resize() {
    resetGestures();
    touchScale = turnScale();
  }
  return { read, clear, resize };
}

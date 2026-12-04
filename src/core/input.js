const TOUCH_ACTIONS = { fire: 'trigger', aim: 'aim', sprint: 'sprint', crouch: 'crouch' };

export function bindInput({ canvas, touch, settings, playing, look, action }) {
  const keys = new Set();
  const toggles = { trigger: false, aim: false, sprint: false, crouch: false };
  const state = { forward: 0, side: 0, sprint: false, aim: false, crouch: false, trigger: false, pressed: false, jump: false };
  const pad = document.getElementById('move-pad'), stick = document.getElementById('move-stick');
  const lookArea = document.getElementById('touch-look-zone');
  const touchButtons = [...document.querySelectorAll('[data-touch]')];
  let movePointer = null, lookPointer = null, padRect, lastX, lastY;
  let forward = 0, side = 0, mouseFire = false, mouseAim = false, crouch = false;
  let pressing = false, jumping = false;

  function holdTrigger() { pressing = true; }
  function read() {
    const w = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
    const s = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    state.forward = Math.max(-1, Math.min(1, forward + w));
    state.side = Math.max(-1, Math.min(1, side + s));
    state.sprint = toggles.sprint || keys.has('ShiftLeft') || keys.has('ShiftRight');
    state.aim = toggles.aim || mouseAim;
    state.crouch = toggles.crouch || crouch || keys.has('ControlLeft') || keys.has('ControlRight');
    state.trigger = toggles.trigger || mouseFire;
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
    forward = side = 0;
    stick.style.transform = '';
  }
  function clear() {
    keys.clear();
    parkStick();
    lookPointer = null;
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

  function moveStick(event) {
    const radius = padRect.width * .32;
    const dx = event.clientX - padRect.left - padRect.width / 2;
    const dy = event.clientY - padRect.top - padRect.height / 2;
    const length = Math.hypot(dx, dy) || 1;
    const displacement = Math.min(1, length / radius);
    const strength = Math.max(0, (displacement - .15) / .85);
    side = dx / length * strength;
    forward = -dy / length * strength;
    stick.style.transform = `translate(${dx / length * displacement * radius}px, ${dy / length * displacement * radius}px)`;
  }
  pad.addEventListener('pointerdown', event => {
    if (!playing() || movePointer !== null) return;
    movePointer = event.pointerId;
    padRect = pad.getBoundingClientRect();
    pad.setPointerCapture(event.pointerId);
    moveStick(event);
  });
  pad.addEventListener('pointermove', event => { if (event.pointerId === movePointer) moveStick(event); });
  lookArea.addEventListener('pointerdown', event => {
    if (!playing() || lookPointer !== null) return;
    lookPointer = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    lookArea.setPointerCapture(event.pointerId);
  });
  lookArea.addEventListener('pointermove', event => {
    if (event.pointerId !== lookPointer) return;
    look(event.clientX - lastX, event.clientY - lastY, settings.sensitivity * 2.7, settings.invert);
    lastX = event.clientX;
    lastY = event.clientY;
  });
  for (const type of ['pointercancel', 'pointerup', 'lostpointercapture']) {
    pad.addEventListener(type, event => { if (event.pointerId === movePointer) parkStick(); });
    lookArea.addEventListener(type, event => { if (event.pointerId === lookPointer) lookPointer = null; });
  }
  for (const button of touchButtons) {
    const name = button.dataset.touch;
    const flag = TOUCH_ACTIONS[name];
    // One finger can keep firing while the other operates the joystick.
    let firePointer = null;
    button.addEventListener('pointerdown', event => {
      if (!playing()) return;
      if (name === 'fire') {
        if (toggles.trigger) return;
        firePointer = event.pointerId;
        button.setPointerCapture(event.pointerId);
        toggles.trigger = true;
        holdTrigger();
        paintToggled(button, true);
      } else if (flag) {
        toggles[flag] = !toggles[flag];
        paintToggled(button, toggles[flag]);
      } else if (name === 'jump') {
        jumping = true;
      } else {
        action(name);
      }
    });
    if (name === 'fire') {
      for (const type of ['pointercancel', 'pointerup', 'lostpointercapture']) {
        button.addEventListener(type, event => {
          if (event.pointerId !== firePointer) return;
          firePointer = null;
          toggles.trigger = false;
          paintToggled(button, false);
        });
      }
    }
  }
  return { read, clear, resize: parkStick };
}

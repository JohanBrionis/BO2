const SOUNDS = {
  light: [.083, 190, 71, .63, .41], medium: [.111, 159, 66, .65, .5],
  heavy: [.152, 138, 47, .76, .49], pulse: [.138, 425, 108, .18, .7],
  reload: [.1, 455, 190, .57, .31], loaded: [.070, 518, 230, .32, .37],
  empty: [.062, 263, 155, .44, .34], equip: [.092, 236, 111, .28, .25],
  purchase: [.24, 336, 567, .12, .33], reveal: [.41, 305, 680, .11, .38], collect: [.36, 388, 609, .07, .41],
  round: [.43, 183, 260, .037, .30], waveClear: [.35, 350, 530, .025, .31],
  warning: [.31, 139, 53, .46, .54], groan: [.53, 90, 44, .28, .33],
  hurt: [.175, 108, 48, .32, .54], kill: [.19, 95, 53, .66, .33],
  step: [.105, 74, 37, .56, .24], denied: [.146, 142, 89, .075, .24], defeat: [.75, 114, 39, .14, .45]
};

export function makeAudio(settings) {
  let context, channels, scenery, tension;
  const buffers = new Map();
  let voices = 0;

  function sample(key, synth) {
    if (buffers.has(key)) return buffers.get(key);
    const [duration, start, end, noiseLevel, level] = synth;
    const sampleRate = context.sampleRate;
    const length = Math.ceil(duration * sampleRate);
    const buffer = context.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let phase = 0, noise = 0, random = 3180381;
    for (let index = 0; index < length; index++) {
      const t = index / length;
      phase += (start + (end - start) * t) / sampleRate * Math.PI * 2;
      random = (Math.imul(random, 1664525) + 1013904223) | 0;
      noise = noise * .5 + random / 2147483648 * .5;
      const wave = Math.sin(phase) + .22 * Math.sin(phase * 2.16 + t * 3);
      const envelope = Math.min(1, t * 85) * (1 - t) ** 2.2;
      data[index] = (wave * (1 - noiseLevel) + noise * 1.5 * noiseLevel) * envelope * level;
    }
    buffers.set(key, buffer);
    return buffer;
  }

  function sceneHum() {
    let buffer = buffers.get('ambience');
    if (!buffer) {
      const length = context.sampleRate * 4;
      buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      let gust = 0, random = 57121;
      for (let index = 0; index < length; index++) {
        const phase = index / length * Math.PI * 2;
        random = (Math.imul(random, 1664525) + 1013904223) | 0;
        gust = gust * .992 + random / 2147483648 * .008;
        data[index] = (.18 * Math.sin(phase * 192) + .15 * Math.sin(phase * 227) +
          gust * 1.4 * (.8 + .2 * Math.cos(phase * 3))) * .19;
      }
      buffers.set('ambience', buffer);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(channels.ambience);
    source.start();
    return source;
  }

  function adjust() {
    if (!channels) return;
    const now = context.currentTime;
    channels.master.gain.setTargetAtTime(settings.master, now, .045);
    for (const key of ['ambience', 'music', 'weapons', 'ui']) {
      channels[key].gain.setTargetAtTime(settings[key], now, .045);
    }
  }

  function unlock() {
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        channels = Object.fromEntries(['master', 'ambience', 'music', 'weapons', 'ui'].map(key => [key, context.createGain()]));
        channels.master.connect(context.destination);
        for (const key of ['ambience', 'music', 'weapons', 'ui']) channels[key].connect(channels.master);
        adjust();
      }
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch { /* Silence is a valid fallback. */ }
  }

  function active(playing) {
    if (!context) return;
    if (!playing) {
      scenery?.stop();
      tension?.stop();
      scenery = tension = null;
      return;
    }
    if (!scenery && settings.ambience > 0) scenery = sceneHum();
    if (settings.music > 0 && !tension) {
      tension = context.createOscillator();
      tension.frequency.value = 55.25;
      const gain = context.createGain();
      gain.gain.value = .026;
      tension.connect(gain);
      gain.connect(channels.music);
      tension.start();
    }
  }

  function play(event, player) {
    if (context?.state !== 'running' || voices >= 9 || settings.master === 0) return;
    const key = event.type === 'shot' ? event.profile : event.type;
    const synth = SOUNDS[key];
    if (!synth) return;
    const category = ['step', 'groan', 'warning', 'kill'].includes(event.type) ? 'ambience' :
      ['shot', 'reload', 'empty', 'loaded', 'equip'].includes(event.type) ? 'weapons' : 'ui';
    if (!settings[category]) return;
    let volume = event.soft ? .31 : .79;
    let pan = 0;
    if (event.x !== undefined) {
      const dx = event.x - player.x, dz = event.z - player.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 15) return;
      volume *= 1 / (1 + distance * .25);
      pan = (Math.cos(player.yaw) * dx - Math.sin(player.yaw) * dz) / Math.max(1, distance);
    }
    voices++;
    const source = context.createBufferSource();
    source.buffer = sample(key, synth);
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    let panner;
    if (context.createStereoPanner && pan) {
      panner = context.createStereoPanner();
      panner.pan.value = pan;
      gain.connect(panner);
      panner.connect(channels[category]);
    } else {
      gain.connect(channels[category]);
    }
    source.onended = () => {
      voices--;
      source.disconnect();
      gain.disconnect();
      panner?.disconnect();
    };
    source.start();
  }
  return { unlock, adjust, active, play };
}

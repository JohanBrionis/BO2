// All sounds are original mono buffers. The browser mixes and resamples them.
// Repeated impacts and automatic fire reuse the same PCM and a bounded voice pool.
const SAMPLE_RATE = 22050;
const TAU = Math.PI * 2;
const CHANNELS = ['ambience', 'music', 'weapons', 'ui'];

const SHOTS = {
  compact: { length: .20, start: 233, end: 78, weight: .52, snap: .67, brightness: .46 },
  smg: { length: .14, start: 282, end: 93, weight: .42, snap: .59, brightness: .60 },
  rifle: { length: .26, start: 194, end: 66, weight: .62, snap: .65, brightness: .50 },
  shotgun: { length: .35, start: 162, end: 51, weight: .72, snap: .55, brightness: .36 },
  lmg: { length: .23, start: 176, end: 70, weight: .65, snap: .63, brightness: .42 },
  precision: { length: .42, start: 228, end: 54, weight: .67, snap: .71, brightness: .61 },
  special: { length: .31, start: 474, end: 109, weight: .46, snap: .24, brightness: .45 }
};
const LEGACY_FAMILY = { light: 'compact', medium: 'rifle', heavy: 'shotgun', pulse: 'special' };
const VARIANT_RATES = [1, 1.075, .912, 1.035, .955, 1.12, .985, .867];
const SODA = {
  vigor: [233, 294, 349], pulso: [349, 311, 466],
  brisa: [392, 494, 587], retorno: [330, 247, 392]
};
const LENGTHS = {
  reload: .31, loaded: .14, empty: .07, equip: .20,
  reveal: .86, boxOpen: .70, boxClaim: .43, purchase: .25,
  gate: .56, upgrade: .59, collect: .47, denied: .15, revive: 1.05,
  round: .76, waveClear: .68, defeat: 1.10, warning: .34, groan: .76,
  kill: .32, burn: .44, hurt: .19, lavaHurt: .25, step: .16, tile: .18,
  wall: .15, hit: .16, repair: .40, boardBreak: .42, creak: .78, debris: .33
};

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return seed / 2147483648;
  };
}

function bakeSound(context, key) {
  const shot = SHOTS[key];
  const soda = SODA[key];
  const duration = shot?.length ?? (soda ? .80 : LENGTHS[key]);
  if (!duration) return null;
  const buffer = context.createBuffer(1, Math.ceil(duration * SAMPLE_RATE), SAMPLE_RATE);
  const out = buffer.getChannelData(0);
  let seed = 92173;
  for (let i = 0; i < key.length; i++) seed = Math.imul(seed, 31) + key.charCodeAt(i);
  const random = seeded(seed);

  // The envelope and phase increments are multiplicative, so even multi-layer
  // sounds can be baked once without allocating oscillators during combat.
  function tone(at, seconds, from, to, level, harmonics = .14, decay = 4.3) {
    const start = Math.round(at * SAMPLE_RATE);
    const total = Math.min(out.length - start, Math.ceil(seconds * SAMPLE_RATE));
    const attack = Math.min(total / 4, SAMPLE_RATE * .004);
    const release = Math.min(total / 4, SAMPLE_RATE * .014);
    const fall = Math.exp(-decay / total);
    let phase = 0, step = TAU * from / SAMPLE_RATE, amplitude = level;
    const glide = (to / from) ** (1 / total);
    for (let n = 0; n < total; n++) {
      phase += step;
      step *= glide;
      const edge = Math.min(1, n / attack, (total - 1 - n) / release);
      out[start + n] += (Math.sin(phase) + harmonics * Math.sin(phase * 2.03)) * amplitude * edge;
      amplitude *= fall;
    }
  }

  function noise(at, seconds, brightness, level, attackSeconds = .003, decay = 3.6) {
    const start = Math.round(at * SAMPLE_RATE);
    const total = Math.min(out.length - start, Math.ceil(seconds * SAMPLE_RATE));
    const attack = Math.min(total / 2, SAMPLE_RATE * attackSeconds);
    const release = Math.min(total / 3, SAMPLE_RATE * .011);
    const fall = Math.exp(-decay / total);
    let low = 0, bass = 0, amplitude = level;
    for (let n = 0; n < total; n++) {
      low += brightness * (random() - low);
      bass += .027 * (low - bass);
      const edge = Math.min(1, n / attack, (total - 1 - n) / release);
      out[start + n] += (low - bass * .75) * amplitude * edge;
      amplitude *= fall;
    }
  }

  function knock(at, pitch, strength) {
    tone(at, .090, pitch, pitch * .72, strength, .30);
    noise(at, .06, .61, strength * 1.35);
  }

  // A rough, uneven breath drives a pair of resonant bands, like a hoarse vowel.
  // The bands move with the attack animation, making the warning distinct from
  // the longer, lower wandering call.
  function throat(warning) {
    const total = out.length;
    const seconds = total / SAMPLE_RATE;
    let cycle = 0, breath = 0, first = 0, previousFirst = 0, second = 0, previousSecond = 0;
    const r1 = .973, r2 = .965;
    let band1 = 0, band2 = 0;
    for (let n = 0; n < total; n++) {
      const t = n / SAMPLE_RATE, progress = t / seconds;
      const shape = Math.sin(Math.PI * progress);
      if ((n & 63) === 0) {
        band1 = 2 * r1 * Math.cos(TAU * ((warning ? 440 : 319) + shape * 105) / SAMPLE_RATE);
        band2 = 2 * r2 * Math.cos(TAU * ((warning ? 1090 : 845) - progress * 115) / SAMPLE_RATE);
      }
      cycle += ((warning ? 113 : 81) + shape * (warning ? 35 : 11) + 4 * Math.sin(t * 61)) / SAMPLE_RATE;
      const pulse = cycle >= 1;
      if (pulse) cycle -= 1;
      breath += .35 * (random() - breath);
      const air = breath * (warning ? .074 : .056);
      const input = air + (pulse ? .30 + random() * .09 : 0);
      const a = band1 * first - r1 * r1 * previousFirst + input;
      const b = band2 * second - r2 * r2 * previousSecond + input;
      previousFirst = first; first = a;
      previousSecond = second; second = b;
      const edge = Math.min(1, progress * (warning ? 13 : 5), (1 - progress) * 5);
      out[n] += edge * (.48 + shape * .46) * (a * .124 + b * .10 + air);
    }
    noise(0, warning ? .092 : .20, .40, warning ? .53 : .25, .011);
  }

  function motif(notes, start = 0, spacing = .105, level = .22) {
    notes.forEach((pitch, index) => {
      const at = start + spacing * index;
      tone(at, .27, pitch, pitch * .992, level, .18, 3.2);
      tone(at, .17, pitch * 1.49, pitch * 1.48, level * .22, .08);
    });
  }

  if (shot) {
    const { length, start, end, weight, snap, brightness } = shot;
    tone(0, length * .91, start, end, weight, .27, 5);
    noise(0, length * .68, brightness, snap * 2.1);
    noise(.014, length * .83, .14, .46, .008, 4);
    if (key === 'special') {
      tone(.012, .24, 685, 151, .24, .32);
      tone(.043, .24, 395, 91, .16);
    } else if (key === 'shotgun') {
      noise(.014, .14, .44, .82);
      noise(.032, .13, .26, .49);
      knock(.20, 128, .090);
    } else if (key === 'precision') {
      noise(.058, .24, .18, .65, .007);
      tone(.089, .28, 104, 59, .15);
    } else if (key === 'lmg' || key === 'smg') {
      knock(key === 'lmg' ? .049 : .029, key === 'lmg' ? 259 : 393, .18);
    } else if (key === 'rifle') {
      noise(.047, .11, .34, .40);
    } else {
      knock(.040, 343, .12);
    }
  } else if (soda) {
    knock(0, 566, .22);
    noise(.052, .56, .55, .44, .055, 2.7);
    motif(soda, .12, .13);
    knock(.59, 263, .15);
  } else {
    switch (key) {
      case 'groan': case 'warning': throat(key === 'warning'); break;
      case 'step': case 'tile':
        tone(0, .14, key === 'tile' ? 139 : 102, 49, .35, .20);
        noise(.009, .14, key === 'tile' ? .43 : .26, .51);
        if (key === 'tile') knock(.042, 233, .06);
        break;
      case 'reload':
        noise(0, .17, .31, .37);
        knock(.042, 356, .14);
        knock(.188, 234, .19);
        break;
      case 'loaded': knock(0, 310, .30); knock(.051, 447, .14); break;
      case 'empty': knock(0, 617, .17); break;
      case 'equip': noise(0, .13, .20, .29); knock(.12, 259, .15); break;
      case 'wall': knock(0, 566, .31); noise(.032, .094, .62, .37); break;
      case 'hit': tone(0, .12, 149, 51, .32); noise(.008, .12, .35, .35); break;
      case 'kill': case 'burn':
        tone(.016, .25, 125, 48, .35);
        noise(0, .25, key === 'burn' ? .50 : .27, .65);
        if (key === 'burn') noise(.069, .34, .41, .58, .015);
        break;
      case 'hurt': case 'lavaHurt':
        tone(0, .18, 130, 51, .40, .25);
        noise(0, duration * .91, key === 'lavaHurt' ? .52 : .28, .65);
        break;
      case 'boxOpen':
        knock(0, 169, .31);
        noise(.08, .39, .19, .46, .04);
        for (let i = 0; i < 4; i++) knock(.13 + .075 * i, 248 + i * 41, .125);
        tone(.42, .25, 102, 172, .22);
        break;
      case 'reveal': motif([262, 330, 392, 523], .018, .117, .26); break;
      case 'boxClaim': knock(0, 237, .28); motif([466, 349], .06, .105); break;
      case 'repair': knock(0, 179, .34); knock(.170, 213, .30); noise(.18, .14, .25, .39); break;
      case 'boardBreak':
        noise(0, .14, .59, 1.09); knock(.042, 138, .33);
        knock(.10, 228, .19); noise(.13, .26, .28, .46);
        break;
      case 'gate': case 'upgrade':
        knock(0, 209, .24); noise(.038, .38, .22, .47, .035);
        tone(.08, .42, key === 'gate' ? 171 : 106, key === 'gate' ? 89 : 330, .24, .35);
        knock(.43, 195, .19);
        break;
      case 'denied': tone(0, .15, 164, 130, .24, .32); break;
      case 'purchase': motif([294, 392], 0, .078); break;
      case 'collect': motif([330, 440, 523], 0, .082); break;
      case 'revive':
        tone(0, .37, 74, 122, .35, .25);
        motif([196, 294, 370, 494], .12, .14, .25);
        break;
      case 'round': case 'waveClear': case 'defeat':
        if (key === 'round') motif([147, 185, 165], .04, .17, .28);
        if (key === 'waveClear') motif([220, 262, 330], .02, .13, .25);
        if (key === 'defeat') motif([185, 147, 110, 82], .04, .18, .28);
        tone(0, duration * .95, key === 'waveClear' ? 98 : 74, 55, .26, .22, 2.9);
        break;
      case 'creak':
        noise(0, .63, .12, .50, .11, 1.9);
        tone(.10, .43, 207, 163, .20, .48, 2.1);
        knock(.60, 178, .17);
        break;
      case 'debris':
        knock(0, 383, .26); knock(.078, 267, .15); knock(.187, 315, .11); break;
    }
  }
  // Leave headroom for voices coinciding with a shot. This soft knee is baked
  // into PCM once and has no per-frame cost.
  for (let n = 0; n < out.length; n++) out[n] /= 1 + Math.abs(out[n]) * .59;
  return buffer;
}

function bakeLoop(context, name) {
  const rate = 12000;
  const length = Math.round((name === 'music' ? 5.8 : name === 'air' ? 3.73 : 2.47) * rate);
  const buffer = context.createBuffer(1, length, rate), data = buffer.getChannelData(0);
  const random = seeded(name === 'air' ? 57462 : 99183);
  let breeze = 0, low = 0, crust = 0;
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    const white = random();
    breeze += .063 * (white - breeze);
    low += .008 * (breeze - low);
    if (name === 'air') {
      const gust = .73 + .23 * Math.cos(t * 1.92);
      data[i] = (breeze * .20 + low * .64) * gust + .031 * Math.sin(TAU * 97 * t) + .010 * Math.sin(TAU * 146 * t);
    } else if (name === 'lava') {
      crust = white > .996 ? .34 : crust * .983;
      data[i] = low * 1.3 + breeze * .48 + white * crust * .55 + .030 * Math.sin(TAU * 56 * t);
    } else {
      const swell = .70 + .30 * Math.cos(t * 1.21);
      data[i] = (.040 * Math.sin(TAU * 55 * t) + .027 * Math.sin(TAU * 82.31 * t) +
        .017 * Math.sin(TAU * 138.45 * t)) * swell + low * .074;
    }
  }
  // At wrap, the last sample meets the next sample after this overlap.
  const overlap = Math.round(.16 * rate);
  for (let i = 0; i < overlap; i++) {
    const mix = i / overlap;
    data[length - overlap + i] = data[length - overlap + i] * (1 - mix) + data[i] * mix;
  }
  return buffer;
}

// This same cached module is also the short-lived synthesis worker. Transfer
// PCM once and release the worker when the bank is ready, including offline.
const LOOP_KEYS = ['air', 'lava', 'music'];
if (typeof DedicatedWorkerGlobalScope !== 'undefined' && globalThis instanceof DedicatedWorkerGlobalScope) {
  const builder = {
    createBuffer(channels, length, sampleRate) {
      const pcm = new Float32Array(length);
      return { pcm, sampleRate, getChannelData: () => pcm };
    }
  };
  globalThis.onmessage = ({ data: keys }) => {
    for (const key of keys) {
      const clip = LOOP_KEYS.includes(key) ? bakeLoop(builder, key) : bakeSound(builder, key);
      globalThis.postMessage({ key, rate: clip.sampleRate, pcm: clip.pcm }, [clip.pcm.buffer]);
    }
    globalThis.close();
  };
}

function indoors(player) {
  return Math.abs(player.x) < 10 && player.z < -2 && player.z > -11;
}

// Project sound onto the listener's right vector. In this arena yaw=0 faces -Z.
function place(player, x, z, range) {
  const dx = x - player.x, dz = z - player.z;
  const distance = Math.hypot(dx, dz);
  const pan = (Math.cos(player.yaw) * dx - Math.sin(player.yaw) * dz) / Math.max(1, distance);
  const fade = Math.max(0, Math.min(1, (range - distance) / 3));
  return { gain: fade / (1 + .16 * distance), pan: Math.max(-.94, Math.min(.94, pan)) };
}

export function makeAudio(settings) {
  let context, channels, room, worker, prepared = false, playing = false;
  let lastScene = -1, nextDistant = null, previousGroan = -1, previousImpact = -1, sequence = 0;
  const buffers = new Map(), loops = new Map(), voices = new Set(), deferred = new Map();
  const small = globalThis.matchMedia?.('(pointer: coarse)').matches ||
    (globalThis.navigator?.hardwareConcurrency ?? 8) <= 4;
  const voiceLimit = small ? 7 : 12;

  function prepare() {
    if (prepared || !settings.master || !globalThis.Worker) return;
    prepared = true;
    try {
      worker = new Worker(import.meta.url, { type: 'module', name: 'terminal-audio' });
      const keys = new Set(['compact', 'round', 'step', 'warning', 'air', 'lava', 'reload',
        ...Object.keys(SHOTS), ...Object.keys(LENGTHS), ...Object.keys(SODA), ...LOOP_KEYS]);
      worker.onmessage = ({ data }) => {
        const { key, pcm, rate } = data;
        const clip = context.createBuffer(1, pcm.length, rate);
        clip.copyToChannel(pcm, 0);
        buffers.set(key, clip);
        keys.delete(key);
        if (LOOP_KEYS.includes(key)) syncBeds();
        const request = deferred.get(key);
        if (request) {
          deferred.delete(key);
          if ((playing || key === 'defeat') && context.currentTime < request.until) sound(...request.args);
        }
        if (!keys.size) {
          worker.terminate();
          worker = null;
        }
      };
      worker.onerror = () => {
        // Older hosts can have Worker but reject module workers or prohibit them.
        worker.terminate();
        worker = null;
        const requests = [...deferred.values()];
        deferred.clear();
        if (playing) syncBeds();
        for (const { args, until } of requests) {
          if ((playing || args[0] === 'defeat') && context.currentTime < until) sound(...args);
        }
      };
      worker.postMessage([...keys]);
    } catch {
      worker?.terminate();
      worker = null;
    }
  }

  function sample(key, loop = false) {
    if (buffers.has(key)) return buffers.get(key);
    if (worker) return null;
    const clip = loop ? bakeLoop(context, key) : bakeSound(context, key);
    if (clip) buffers.set(key, clip);
    return clip;
  }

  function wire(source, category, volume, spatial) {
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    const pan = spatial && context.createStereoPanner ? context.createStereoPanner() : null;
    if (pan) {
      gain.connect(pan);
      pan.connect(channels[category]);
    } else gain.connect(channels[category]);
    const voice = { source, gain, pan, retired: false };
    source.onended = () => {
      voices.delete(voice);
      source.onended = null;
      source.disconnect();
      gain.disconnect();
      pan?.disconnect();
    };
    return voice;
  }

  function stop(voice, fade) {
    if (voice.retired) return;
    voice.retired = true;
    voices.delete(voice);
    const now = context.currentTime;
    if (fade) {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setTargetAtTime(0, now, .004);
    }
    voice.source.stop(now + (fade ? .025 : 0));
  }

  function syncLoop(key, channel, audible, volume, spatial = false) {
    const current = loops.get(key);
    if (!audible) {
      if (current) { stop(current, true); loops.delete(key); }
      return;
    }
    if (current) return;
    const clip = sample(key, true);
    if (!clip) return;
    const source = context.createBufferSource();
    source.buffer = clip;
    source.loop = true;
    source.loopStart = .16;
    source.loopEnd = source.buffer.duration;
    const voice = wire(source, channel, 0, spatial);
    voice.gain.gain.setTargetAtTime(volume, context.currentTime, .05);
    loops.set(key, voice);
    source.start(0, .16);
  }

  function syncBeds() {
    const audible = playing && settings.master > 0;
    syncLoop('air', 'ambience', audible && settings.ambience > 0, .67);
    syncLoop('lava', 'ambience', audible && settings.ambience > 0, 0, true);
    syncLoop('music', 'music', audible && settings.music > 0, .77);
  }

  function adjust() {
    if (!channels) return;
    prepare();
    const now = context.currentTime;
    channels.master.gain.setTargetAtTime(settings.master * .84, now, .025);
    for (const key of CHANNELS) channels[key].gain.setTargetAtTime(settings[key], now, .035);
    syncBeds();
  }

  function unlock() {
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio({ latencyHint: 'interactive' });
        channels = Object.fromEntries(['master', ...CHANNELS].map(key => [key, context.createGain()]));
        channels.master.gain.value = settings.master * .84;
        channels.master.connect(context.destination);
        for (const name of CHANNELS) {
          channels[name].gain.value = settings[name];
          channels[name].connect(channels.master);
        }
        // One quiet, filtered early reflection for the terminal hall.
        const echo = context.createDelay(.15), wall = context.createBiquadFilter();
        echo.delayTime.value = .069;
        wall.type = 'lowpass';
        wall.frequency.value = 1850;
        wall.Q.value = .58;
        room = context.createGain();
        room.gain.value = 0;
        channels.weapons.connect(echo);
        echo.connect(wall);
        wall.connect(room);
        room.connect(channels.master);
      }
      prepare();
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch { /* Audio is optional on hosts which disable Web Audio. */ }
  }

  function active(value, keepDefeat = false) {
    if (!context || !channels) return;
    if (value !== playing) {
      lastScene = -1; nextDistant = null; previousGroan = previousImpact = -1;
    }
    playing = value;
    if (!value) {
      for (const key of deferred.keys()) if (!keepDefeat || key !== 'defeat') deferred.delete(key);
      for (const voice of voices) if (!keepDefeat || voice.key !== 'defeat') stop(voice, true);
      room?.gain.setTargetAtTime(0, context.currentTime, .014);
    } else {
      deferred.delete('defeat');
      for (const voice of voices) if (voice.key === 'defeat') stop(voice, true);
    }
    syncBeds();
  }

  function sound(key, channel, level, priority, rate = 1, pan = null) {
    if (!settings.master || !settings[channel] || level < .005) return;
    const buffer = sample(key);
    if (!buffer) {
      if (worker) deferred.set(key, { args: [key, channel, level, priority, rate, pan],
        until: context.currentTime + (priority >= 3 ? .5 : .20) });
      return;
    }
    if (voices.size >= voiceLimit) {
      let victim;
      for (const voice of voices) {
        if (voice.priority >= priority) continue;
        if (!victim || voice.priority < victim.priority ||
            (voice.priority === victim.priority && voice.level < victim.level)) victim = voice;
      }
      if (!victim) return;
      stop(victim, false);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const voice = wire(source, channel, level, pan !== null);
    if (voice.pan) voice.pan.pan.value = pan;
    Object.assign(voice, { priority, key, level });
    voices.add(voice);
    source.start();
  }

  function play(event, player, weapon) {
    if (!playing || context?.state !== 'running' || !settings.master) return;
    const spec = weapon?.spec || weapon;
    const family = spec?.type || LEGACY_FAMILY[event.profile] || 'compact';
    const now = context.currentTime;
    let key = event.type, category = 'ui', priority = 2, gain = .75, rate = 1;
    switch (event.type) {
      case 'shot': {
        key = family; category = 'weapons'; priority = 3;
        rate = (VARIANT_RATES[spec?.variant] ?? 1) * (weapon?.upgraded ? 1.045 : 1);
        break;
      }
      case 'warning': case 'groan': case 'kill':
        category = 'ambience'; priority = event.type === 'warning' ? 4 : 1;
        if (event.type === 'groan') {
          if (now - previousGroan < .24) return;
          previousGroan = now;
        }
        if (event.type === 'kill' && event.burning) key = 'burn';
        rate = [.92, 1.08, .99][event.variant] ?? (.91 + (++sequence % 5) * .041);
        gain = event.type === 'warning' ? 1.18 : event.type === 'groan' ? .97 : .73;
        break;
      case 'step':
        category = 'ambience'; priority = 0; gain = event.soft ? .28 : .61;
        key = indoors(player) ? 'tile' : 'step';
        rate = .95 + (++sequence % 3) * .048;
        break;
      case 'reload': case 'loaded': case 'empty': case 'equip':
        category = 'weapons'; gain = .73; rate = (family === 'lmg' || family === 'shotgun' ? .85 : 1.03);
        break;
      case 'hurt': key = event.source === 'lava' ? 'lavaHurt' : 'hurt'; priority = 3; break;
      case 'purchase':
        if (event.kind === 'perk') key = SODA[event.perkId] ? event.perkId : 'purchase';
        else if (event.kind === 'box') key = 'boxOpen';
        else if (event.kind === 'gate' || event.kind === 'upgrade') key = event.kind;
        break;
      case 'repair': case 'boardBreak': category = 'ambience'; priority = 2; break;
      case 'defeat': case 'revive': priority = 5; break;
      case 'round': case 'waveClear': case 'reveal': case 'boxClaim': priority = 3; break;
      case 'collect': case 'denied': break;
      default: return;
    }
    let pan = null;
    if (Number.isFinite(event.x) && Number.isFinite(event.z)) {
      const position = place(player, event.x, event.z, 20);
      gain *= position.gain;
      pan = position.pan;
    }
    sound(key, category, gain, priority, rate, pan);
    if (event.type === 'shot' && event.impact && now - previousImpact > .095) {
      previousImpact = now;
      const impact = event.impact;
      const position = place(player, impact.x, impact.z, 17);
      sound(impact.enemy ? 'hit' : 'wall', 'weapons', position.gain * .48, 0, 1, position.pan);
    }
  }

  function scene(player, time) {
    if (!playing || context?.state !== 'running' || time - lastScene < .10) return;
    lastScene = time;
    const now = context.currentTime;
    const inside = indoors(player);
    room.gain.setTargetAtTime(inside ? .22 : .048, now, .12);
    const air = loops.get('air');
    if (air) air.gain.gain.setTargetAtTime(inside ? .46 : .79, now, .20);
    const lava = loops.get('lava');
    if (lava) {
      const position = place(player, 0, 4.8, 12);
      lava.gain.gain.setTargetAtTime(position.gain * 1.20, now, .09);
      lava.pan?.pan.setTargetAtTime(position.pan, now, .08);
    }
    if (nextDistant === null) nextDistant = time + 6.1;
    if (time >= nextDistant && settings.ambience > 0 && settings.master > 0) {
      const west = (++sequence & 1) === 0;
      const position = place(player, west ? -8.9 : 9.7, west ? -4.1 : 3.6, 25);
      sound(west ? 'creak' : 'debris', 'ambience', position.gain * .73, 0, 1, position.pan);
      nextDistant = time + 6.8 + (sequence % 5) * .91;
    }
  }

  return { unlock, adjust, active, play, scene };
}

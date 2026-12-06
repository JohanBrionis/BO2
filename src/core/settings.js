import { DIFFICULTIES } from '../data/rules.js';

const OPTIONS_KEY = 'ultima-guardia-settings';
const RECORD_KEY = 'ultima-guardia-record';
const CHECKPOINT_KEY = 'ultima-guardia-checkpoint';
const defaults = Object.freeze({
  sensitivity: .002, invert: false,
  master: .65, ambience: .68, music: 0, weapons: .8, ui: .7,
  fog: true, reduced: false, shadows: true, blood: true, cameraMotion: true, fov: 65, quality: 'auto', difficulty: 'normal'
});

function read(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); }
  catch { return null; }
}

function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* The session still works when storage is unavailable. */ }
}

export function loadSettings() {
  const saved = read(OPTIONS_KEY) || {};
  const settings = { ...defaults };
  for (const key of ['master', 'ambience', 'music', 'weapons', 'ui']) {
    if (Number.isFinite(saved[key])) settings[key] = Math.max(0, Math.min(1, saved[key]));
  }
  for (const key of ['invert', 'fog', 'reduced', 'shadows', 'blood', 'cameraMotion']) {
    if (typeof saved[key] === 'boolean') settings[key] = saved[key];
  }
  if (Number.isFinite(saved.sensitivity)) settings.sensitivity = Math.max(.0007, Math.min(.004, saved.sensitivity));
  if (Number.isFinite(saved.fov)) settings.fov = Math.max(56, Math.min(82, saved.fov));
  if (['auto', 'low', 'medium', 'high'].includes(saved.quality)) settings.quality = saved.quality;
  if (Object.hasOwn(DIFFICULTIES, saved.difficulty)) settings.difficulty = saved.difficulty;
  return settings;
}

export function saveSettings(settings) { write(OPTIONS_KEY, settings); }

export function loadRecord(difficulty) {
  const record = (difficulty && read(RECORD_KEY + '-' + difficulty)) || ((!difficulty || difficulty === 'normal') && read(RECORD_KEY));
  if (record && ['round', 'score', 'kills'].every(key => Number.isSafeInteger(record[key]) && record[key] >= 0)) {
    return { round: record.round, score: record.score, kills: record.kills };
  }
  const previous = (!difficulty || difficulty === 'normal') && read('ultima-guardia-best');
  return { round: Number.isSafeInteger(previous) && previous > 0 ? previous : 0, score: 0, kills: 0 };
}

export function setRecord(result, difficulty = 'normal') {
  const best = loadRecord(difficulty);
  const firstDifference = result.round - best.round || result.score - best.score || result.kills - best.kills;
  if (firstDifference <= 0) return best;
  write(RECORD_KEY + '-' + difficulty, result);
  return result;
}

export const readCheckpoint = () => read(CHECKPOINT_KEY);
export const saveCheckpoint = value => write(CHECKPOINT_KEY, value);

import { DIFFICULTIES } from '../data/rules.js';

const OPTIONS_KEY = 'ultima-guardia-settings';
const RECORD_KEY = 'ultima-guardia-record';
const defaults = Object.freeze({
  sensitivity: .002, invert: false,
  master: .65, ambience: .68, music: 0, weapons: .8, ui: .7,
  fog: true, reduced: false, shadows: true, quality: 'auto', difficulty: 'normal'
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
  for (const key of ['invert', 'fog', 'reduced', 'shadows']) {
    if (typeof saved[key] === 'boolean') settings[key] = saved[key];
  }
  if (Number.isFinite(saved.sensitivity)) settings.sensitivity = Math.max(.0007, Math.min(.004, saved.sensitivity));
  if (['auto', 'low', 'medium', 'high'].includes(saved.quality)) settings.quality = saved.quality;
  if (Object.hasOwn(DIFFICULTIES, saved.difficulty)) settings.difficulty = saved.difficulty;
  return settings;
}

export function saveSettings(settings) { write(OPTIONS_KEY, settings); }

export function loadRecord() {
  const record = read(RECORD_KEY);
  if (record && ['round', 'score', 'kills'].every(key => Number.isSafeInteger(record[key]) && record[key] >= 0)) {
    return { round: record.round, score: record.score, kills: record.kills };
  }
  const previous = read('ultima-guardia-best');
  return { round: Number.isSafeInteger(previous) && previous > 0 ? previous : 0, score: 0, kills: 0 };
}

export function setRecord(result) {
  const best = loadRecord();
  const firstDifference = result.round - best.round || result.score - best.score || result.kills - best.kills;
  if (firstDifference <= 0) return best;
  write(RECORD_KEY, result);
  return result;
}

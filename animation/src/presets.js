// Every preset this project installs, keyed by WLED preset ID.
import { classicHold, livingHold, livingPlaylist, surgeStages } from './holds.js';
import { openings } from './openings.js';

const nights = [1, 2, 3, 4, 5, 6, 7, 8];
const byNight = id => Object.fromEntries(nights.map(n => [n, id(n)]));

// Opening frames: Night 8 keeps 23-29; Nights 2-7 take 60-80 in order (Night 1 has none).
const frameIds = (() => {
  const ids = { 1: [], 8: [23, 24, 25, 26, 27, 28, 29] };
  let next = 60;
  for (let n = 2; n <= 7; n++) ids[n] = Array.from({ length: n - 1 }, () => next++);
  return ids;
})();

export const PRESET_IDS = {
  classic: byNight(n => 10 + n),               // 11-18
  living: byNight(n => 40 + n),                // 41-48: the calm hold with surges, looping
  calm: byNight(n => 80 + n),                  // 81-88
  surge: { rise: 91, spread: 92, glow: 93, settle: 94 },
  opening: { rise: 21, shamash: 22, frames: frameIds,
    playlist: byNight(n => (n === 1 ? 30 : n === 8 ? 31 : 50 + n)) },  // 30, 52-57, 31; end on Living
};

const EFFECTS = { solid: 'Solid', wipe: 'Wipe', breathe: 'Breathe', candle: 'Candle',
  colorwaves: 'Colorwaves', running: 'Running', saw: 'Saw' };

// `effectNames` is the controller's effect list (GET /json/eff); IDs can differ between builds.
export function effectIds(effectNames) {
  return Object.fromEntries(Object.entries(EFFECTS).map(([key, name]) => {
    const id = effectNames.indexOf(name);
    if (id < 0) throw new Error(`This WLED build has no "${name}" effect`);
    return [key, id];
  }));
}

export function buildPresets(effectNames) {
  const fx = effectIds(effectNames);
  const presets = {};
  for (const n of nights) {
    presets[PRESET_IDS.classic[n]] = classicHold(n, fx);
    presets[PRESET_IDS.calm[n]] = livingHold(n, fx);
    presets[PRESET_IDS.living[n]] = livingPlaylist(n, { calm: PRESET_IDS.calm[n], ...PRESET_IDS.surge });
  }
  const stages = surgeStages(fx);
  for (const [stage, id] of Object.entries(PRESET_IDS.surge)) presets[id] = stages[stage];
  const hold8 = presets[PRESET_IDS.classic[8]];
  Object.assign(presets, openings(hold8, fx, { ...PRESET_IDS.opening, hold: PRESET_IDS.living }));
  return presets;
}

// Lays the generated presets over an existing presets.json, keeping everything else.
// Refuses to overwrite a preset of the user's that happens to sit on one of our IDs.
export function mergePresets(existing, generated) {
  const ours = /^(Classic|Living) Night \d|^Night \d · Opening$|^Opening · |^Living · surge /;
  for (const [id, preset] of Object.entries(generated)) {
    const current = existing[id];
    if (current?.n && current.n !== preset.n && !ours.test(current.n)) {
      throw new Error(`Preset ${id} ("${current.n}") is in the way; move it or delete it first`);
    }
  }
  return { ...existing, ...generated };
}

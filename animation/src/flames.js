// Flame brightness and colour per bowl (viewer's left to right), as RGBW.
import { blend, clamp, drift, smooth } from './math.js';
import { COLORS, TIMING } from './evening.js';
import { RIGHT_TO_LEFT, SHAMASH, VESSELS } from './layout.js';

const IGNITION_SPACING = [0.34, 0.43, 0.31, 0.39, 0.36, 0.45, 0.33];
const { apricot, gold, cream } = COLORS;

// Which of tonight's bowls a renewal refills: sometimes all, often one or two.
function fedVessels(night, cycle) {
  const count = cycle.size > 0.84 ? night : Math.min(night, cycle.size > 0.5 ? 2 : 1);
  const first = Math.floor(cycle.targetRank * (night - count + 1));
  return RIGHT_TO_LEFT.slice(first, first + count);
}

function flameLevels(evening, night, time) {
  const levels = Array(VESSELS.length).fill(0);
  const shamashAge = time - TIMING.catch;
  let ignition = TIMING.firstVessel;
  let shamashSwell = 0;
  // Kindle newest first; each flame settles into its own slow drift.
  RIGHT_TO_LEFT.slice(0, night).reverse().forEach((vessel, order) => {
    const age = time - ignition;
    const individual = drift(time / 1.4 + vessel * 0.79, 2200 + vessel * 511);
    const longDrift = drift(time / 5.6, 4000 + vessel * 713);
    const draft = Math.max(0, (drift((time - vessel * 0.29) / 4, 8000) - 0.75) * 4);
    levels[vessel] = smooth(age / 0.42) * (0.53 + 0.13 * individual + 0.12 * longDrift + 0.08 * draft);
    shamashSwell += 0.055 * smooth((age + 0.15) / 0.15) * (1 - smooth(age / 0.38));
    ignition += IGNITION_SPACING[order] ?? 0;
  });
  levels[SHAMASH] = smooth(shamashAge / 0.28) *
    (0.64 + 0.1 * drift(time / 2.7, 731) + 0.16 * (1 - smooth(shamashAge / 1.1)) + shamashSwell);

  // During a renewal the fed flames dip, then recover as the colour arrives.
  const cycle = evening.renewalAt(time);
  const targets = fedVessels(night, cycle);
  const elapsed = time - cycle.start;
  const fading = smooth((elapsed - cycle.rest) / cycle.fade);
  return levels.map((level, vessel) => {
    if (vessel !== SHAMASH && !targets.includes(vessel)) return level;
    const arrival = cycle.rest + cycle.fade + cycle.climb + Math.abs(vessel - SHAMASH) * cycle.spread;
    const recovery = smooth((elapsed - arrival) / 1.25);
    const depth = vessel === SHAMASH ? 0.18 : cycle.depth;
    return level * (1 - depth * fading * (1 - recovery));
  });
}

export function flameColors(evening, night, time) {
  const cycle = evening.renewalAt(time);
  const targets = fedVessels(night, cycle);
  return flameLevels(evening, night, time).map((level, vessel) => {
    if (!level) return [0, 0, 0, 0];
    const field = evening.colorAt(time, (vessel - SHAMASH) / SHAMASH, true);
    const warm = blend(apricot, gold, drift(time / 6, 14300 + vessel * 277));
    const arrival = cycle.start + cycle.rest + cycle.fade + cycle.climb + Math.abs(vessel - SHAMASH) * cycle.spread;
    const age = time - arrival;
    const fed = vessel === SHAMASH || targets.includes(vessel);
    const transfer = fed ? smooth(age / 0.42) * (1 - smooth((age - 0.45) / 1.3)) : 0;
    const openingWarmth = vessel === SHAMASH ? 0.72 * (1 - smooth((time - TIMING.catch) / 1.3)) : 0;
    const base = blend(warm, cream, openingWarmth);
    const color = blend(blend(base, field.color, field.strength * 0.29), cycle.color, transfer * 0.68);
    const white = Math.round(Math.min(...color) * 0.32);
    return [...color.map(channel => channel - white), white].map(channel => Math.round(channel * clamp(level)));
  });
}

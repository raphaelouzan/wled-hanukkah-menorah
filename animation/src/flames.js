// Flame light per bowl as RGBW crown pixels. Lit flames flicker on their own, lean as a
// draught moves the pixels of a bowl unevenly, and flare when a pulse arrives under them;
// the steady flow of pulses keeps them high. Unlit bowls hold an ember that swells as
// energy passes beneath them.
import { blend, clamp, drift, smooth } from './math.js';
import { CROWN_LENGTH, EMBER, EMBER_SURGE, SHAMASH, VESSELS, isLit } from './layout.js';
import { vesselArm } from './geometry.js';
import { TIMING, armArrival, branchWeight, ignitionTimes, topArrival } from './pump.js';

const APRICOT = [255, 130, 66], GOLD = [255, 183, 77], CREAM = [255, 238, 192];
const noise = (time, seed) => 2 * drift(time, seed) - 1;

// Recent pulses arriving under a bowl: a short flare and a slower sustaining charge.
function feed(pulses, vessel, night, time) {
  let flare = 0, charge = 0;
  const tint = [0, 0, 0];
  for (const pulse of pulses) {
    let weight, arrival;
    if (vessel === SHAMASH) {
      weight = pulse.kind === 'kindle' ? 0 : 1;
      arrival = topArrival(pulse);
    } else {
      const { arch, side } = vesselArm(vessel);
      weight = branchWeight(pulse, arch, side, night, isLit);
      arrival = armArrival(pulse, arch);
    }
    const age = time - arrival;
    if (!weight || age < 0) continue;
    const burst = weight * pulse.strength * Math.exp(-age / 0.7);
    flare += burst;
    charge += weight * pulse.strength * Math.exp(-age / 5);
    for (let i = 0; i < 3; i++) tint[i] += burst * pulse.color[i];
  }
  return { flare: Math.min(1, flare), charge: Math.min(1, charge / 2), tint: flare ? tint.map(v => v / flare) : CREAM };
}

function litBowl(vessel, age, { flare, charge, tint }, time) {
  const calm = vessel === SHAMASH ? 0.6 : 1;      // the shamash burns steadier
  const level = smooth(age / 0.42) * clamp(0.5 + 0.18 * charge + 0.3 * flare + 0.25 * Math.exp(-age / 0.5) +
    calm * (0.1 * noise(time * 9, 500 + vessel * 97) + 0.1 * noise(time / 1.1, 900 + vessel * 53) +
    0.08 * noise(time / 6, 4000 + vessel * 713)), 0.32, 1);
  const warm = blend(APRICOT, GOLD, drift(time / 6, 14300 + vessel * 277));
  const color = blend(vessel === SHAMASH ? blend(warm, CREAM, 0.35) : warm, tint, 0.35 * flare);
  const white = Math.round(Math.min(...color) * 0.32);
  const rgbw = [...color.map(channel => channel - white), white];
  const lean = 0.28 * noise(time * 1.7, 7000 + vessel * 31) * calm;
  const [start, stop] = VESSELS[vessel];
  return Array.from({ length: stop - start }, (_, k) => {
    const side = stop - start > 1 ? (2 * k) / (stop - start - 1) - 1 : 0;
    return rgbw.map(channel => Math.round(channel * level * (1 + lean * side)));
  });
}

export function crownPixels(pump, night, time) {
  const pulses = pump.pulses(night, time - 25, time);
  const ignitions = { ...ignitionTimes(night), [SHAMASH]: TIMING.catch };
  const shamashGlow = smooth((time - TIMING.catch) / 0.3);
  const crown = Array.from({ length: CROWN_LENGTH }, () => [0, 0, 0, 0]);
  VESSELS.forEach(([start, stop], vessel) => {
    const fed = feed(pulses, vessel, night, time);
    const age = time - (ignitions[vessel] ?? Infinity);
    const ember = EMBER.map(channel => Math.round(channel * shamashGlow * (1 + (EMBER_SURGE - 1) * fed.flare)));
    const pixels = age >= 0 ? litBowl(vessel, age, fed, time) : Array(stop - start).fill(ember);
    pixels.forEach((color, k) => { crown[start + k] = color; });
  });
  return crown;
}

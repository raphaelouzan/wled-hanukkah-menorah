// The heartbeat that drives the show. Each pulse climbs the trunk and, at every arch it
// crosses, sends a packet up the arms toward the candles above them. The opening speeds
// the pump up until the shamash catches; then one pulse kindles each candle in turn.
// Through the evening the beat swells into surges and calms again.
import { blend, drift, random, smooth } from './math.js';
import { TRUNK_LENGTH, armLength, armVessel, crossing, vesselArm } from './geometry.js';
import { kindlingOrder } from './layout.js';

export const TRUNK_SPEED = 110;     // mm/s
export const ARM_SPEED = 120;       // mm/s
export const TIMING = { catch: 3.2, firstCandle: 4.13, hold: 7.6 };
const CHARGING = [[0.2, 0.45], [0.95, 0.6], [1.6, 0.75], [2.2, 1]];   // [launch s, strength]
const KINDLING_GAPS = [0.34, 0.43, 0.31, 0.39, 0.36, 0.45, 0.33];
const CREAM = [255, 238, 192];
const IDLE_FLOW = 0.45;
const SURGE_EVERY = 28;

// When each of tonight's candles catches, newest (leftmost) first.
export function ignitionTimes(night) {
  const times = {};
  let time = TIMING.firstCandle;
  kindlingOrder(night).forEach((vessel, i) => { times[vessel] = time; time += KINDLING_GAPS[i] ?? 0; });
  return times;
}

export const branchStart = (pulse, arch) => pulse.launch + crossing(arch) / TRUNK_SPEED;
export const armArrival = (pulse, arch) => branchStart(pulse, arch) + armLength(arch) / ARM_SPEED;
export const topArrival = pulse => pulse.launch + TRUNK_LENGTH / TRUNK_SPEED;

// Share of a pulse that runs up one arm. Arms under lit candles carry the full flow;
// the others carry enough to show the menorah gathering energy for more lights.
// The shamash, on top of the trunk, takes every pulse except the kindling ones.
// During a surge the idle arms fill up too.
export function branchWeight(pulse, arch, side, night, isLit) {
  if (pulse.kind === 'kindle') return pulse.arch === arch && pulse.side === side ? 1 : 0;
  const idle = IDLE_FLOW + (1 - IDLE_FLOW) * 0.6 * pulse.surge;
  return pulse.kind === 'beat' && isLit(night, armVessel(arch, side)) ? 1 : idle;
}

export function createPump(palette, rand = Math.random) {
  let seed = Math.floor(rand() * 10000);
  const beats = [];

  // Opening pulses carry a little cream; evening beats carry the palette at full colour.
  const colorOf = (index, time, cream = 0) => blend(palette.at(0.37 * index, time), CREAM, cream);
  // About every 28 beats the pump surges: it builds over a few beats, holds, and eases.
  // Noise nudges when each surge comes, and each has its own strength.
  function surgeAt(k) {
    const cycle = (k + 8 * drift(k / 13, seed + 500)) / SURGE_EVERY;
    const phase = cycle - Math.floor(cycle);
    const height = 0.6 + 0.4 * random(seed + 900 + Math.floor(cycle));
    return height * smooth(phase / 0.08) * (1 - smooth((phase - 0.2) / 0.12));
  }
  function beat(index) {
    while (beats.length <= index) {
      const k = beats.length;
      const surge = surgeAt(k);
      const gap = 2.6 + 1.0 * random(seed + k * 13) - 1.7 * surge;
      const launch = k ? beats[k - 1].launch + gap : TIMING.hold;
      const strength = 0.7 + 0.15 * random(seed + k * 7) + 0.15 * surge;
      beats.push({ kind: 'beat', launch, strength, surge, color: colorOf(k + 4, launch) });
    }
    return beats[index];
  }

  // Pulses launched between `from` and `to` seconds, opening ones included.
  function pulses(night, from, to) {
    const list = CHARGING.map(([launch, strength], i) => ({ kind: 'charge', launch, strength, surge: 0, color: colorOf(i, 0, 0.3) }));
    for (const [vessel, time] of Object.entries(ignitionTimes(night))) {
      const { arch, side } = vesselArm(Number(vessel));
      const launch = time - crossing(arch) / TRUNK_SPEED - armLength(arch) / ARM_SPEED;
      list.push({ kind: 'kindle', launch, strength: 1, surge: 0, arch, side, color: colorOf(Number(vessel), 0, 0.3) });
    }
    for (let k = 0; beat(k).launch <= to; k++) list.push(beat(k));
    return list.filter(p => p.launch >= from && p.launch <= to);
  }

  return { pulses, vary() { seed += 37; beats.length = 0; } };
}


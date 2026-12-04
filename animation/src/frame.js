// Renders one full frame for the controller: 160 RGB body pixels and 33 RGBW crown pixels.
import { smooth } from './math.js';
import { createEvening } from './evening.js';
import { veinFrame } from './vein.js';
import { flameColors } from './flames.js';
import { ARCH_START, BODY_LENGTH, CROWN_LENGTH, EMBER, HIDDEN, SHAMASH, VESSELS, innerEdge, isLit } from './layout.js';

const WARM_BOWL = [255, 145, 28, 150];
const WARM_SHAMASH = [255, 168, 35, 230];
const ARCH_COLORS = [[205, 178, 61], [108, 178, 77], [43, 183, 157],
  [100, 113, 198], [187, 91, 137], [246, 153, 74]];

const archPhase = (time, x) => time / 16 - x * 2.8 + 0.48 * Math.sin(time / 8 + x * 6);

function archColor(phase) {
  const base = Math.floor(phase);
  const index = (base % ARCH_COLORS.length + ARCH_COLORS.length) % ARCH_COLORS.length;
  const next = ARCH_COLORS[(index + 1) % ARCH_COLORS.length];
  const mix = smooth(phase - base);
  return ARCH_COLORS[index].map((v, i) => v + mix * (next[i] - v));
}

// Trunk: resample the 22-sample vein onto the visible trunk addresses.
function trunkPixel(vein, pixel) {
  const sample = (pixel - HIDDEN) / (ARCH_START - HIDDEN - 1) * (vein.length - 1);
  const first = Math.floor(sample);
  const second = Math.min(first + 1, vein.length - 1);
  return vein[first].map((channel, i) => Math.round((channel + (vein[second][i] - channel) * (sample - first)) * 0.90));
}

// Arches: broad gradients drift along the wired path; each renewal sends an echo outward.
function archPixel(evening, time, pixel) {
  const x = (pixel - ARCH_START) / (BODY_LENGTH - ARCH_START - 1);
  const arrival = time - 3.2 - x * 6;
  const firstWave = smooth(arrival / 0.65) * (1 - smooth((arrival - 0.75) / 2.3));
  const drift = 0.5 + 0.5 * Math.sin(time * 0.51 - x * 11);
  const level = smooth(arrival / 1.8) * (0.22 + 0.22 * drift) + firstWave * 0.21;
  const output = archColor(archPhase(time, x)).map(channel => channel * level);
  const current = evening.renewalAt(time);
  const recent = evening.renewalAt(Math.max(0, time - 9));
  for (const cycle of current === recent ? [current] : [recent, current]) {
    const echoAge = time - (cycle.start + cycle.rest + cycle.fade + cycle.climb) - x * 5.6;
    const echo = smooth(echoAge / 0.65) * (1 - smooth((echoAge - 0.8) / 2.2));
    const gradient = archColor(time / 15 - x * 2.2 + 0.7);
    for (let i = 0; i < output.length; i++) output[i] += (cycle.color[i] * 0.45 + gradient[i] * 0.55) * echo * 0.34;
  }
  return output.map(channel => Math.min(255, Math.round(channel)));
}

function crownPixels(evening, night, time) {
  const flames = flameColors(evening, night, time);
  const crown = Array.from({ length: CROWN_LENGTH }, () => [0, 0, 0, 0]);
  const shamashGlow = Math.min(1, Math.max(...flames[SHAMASH]) / 145);
  VESSELS.forEach(([start, stop], vessel) => {
    const source = flames[vessel];
    const strength = Math.min(1, Math.max(...source) / 145);
    if (!strength) {
      if (!isLit(night, vessel) && shamashGlow) {
        const ember = EMBER.map(channel => Math.round(channel * shamashGlow));
        for (let pixel = start; pixel < stop; pixel++) crown[pixel] = ember;
      }
      return;
    }
    // A bright white-assisted flame with some of the animated hue showing through.
    const base = vessel === SHAMASH ? WARM_SHAMASH : WARM_BOWL;
    const color = base.map((channel, i) => Math.min(255, Math.round(channel * strength * 0.84 + source[i] * 0.36)));
    for (let pixel = start; pixel < stop; pixel++) crown[pixel] = color;
    const hue = archColor(archPhase(time, 0.15 + Math.abs(vessel - SHAMASH) * 0.17));
    crown[innerEdge(vessel)] = color.map((value, i) =>
      i === 3 ? value : Math.round(0.82 * value + 0.18 * hue[i] * strength));
  });
  return crown;
}

// One evening's show. Pass a seeded `random` for repeatable output.
export function createShow({ random = Math.random } = {}) {
  const evening = createEvening(random);
  return {
    frame(night, time) {
      const vein = veinFrame(evening, night, time)
        .map(({ color, light }) => color.map(channel => Math.round(channel * Math.min(1, Math.max(0, light)))));
      const body = Array.from({ length: BODY_LENGTH }, (_, pixel) =>
        pixel < HIDDEN ? [0, 0, 0] : pixel < ARCH_START ? trunkPixel(vein, pixel) : archPixel(evening, time, pixel));
      return { body, crown: crownPixels(evening, night, time) };
    },
    // Seconds from the opening to the end of the first renewal.
    duration: () => evening.renewalAt(0).end,
    vary: () => evening.vary(),
  };
}

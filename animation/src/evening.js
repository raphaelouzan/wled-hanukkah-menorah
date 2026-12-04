// The evening's colour story: a slowly turning pigment palette, colour passages that
// travel through the menorah, and recurring renewals that refill the flames.
import { blend, clamp, drift, random, smooth } from './math.js';

export const TIMING = { catch: 3.2, firstVessel: 4.13, hold: 7.6 };
export const COLORS = {
  olive: [128, 150, 68], moss: [76, 134, 100], gold: [255, 183, 77],
  apricot: [255, 130, 66], cream: [255, 238, 192],
};
const pigments = [COLORS.moss, COLORS.olive, COLORS.gold, COLORS.cream, COLORS.apricot, [203, 88, 45]];

export function createEvening(rand = Math.random) {
  let origin = rand() * pigments.length;
  let variation = Math.floor(rand() * 10000);
  const renewals = [];

  function pigmentAt(offset) {
    const whole = Math.floor(offset);
    const index = ((whole % pigments.length) + pigments.length) % pigments.length;
    return blend(pigments[index], pigments[(index + 1) % pigments.length], smooth(offset - whole));
  }

  const passageStart = index => index * 38 + (index === 0 ? 0 : 12 * random(variation + index * 11));
  function passageAt(age) {
    const candidate = Math.floor(age / 38);
    return Math.max(0, candidate - Number(age < passageStart(candidate)));
  }

  // A renewal dims some flames, sends a colour up the trunk and refills them.
  function renewalAt(time) {
    let last = renewals[renewals.length - 1];
    while (!last || time >= last.end) {
      const seed = variation + renewals.length * 47;
      const start = last ? last.end : TIMING.hold;
      const rest = 8 + 16 * random(seed + 401);
      const fade = 18 + 30 * random(seed + 402);
      const climb = 3 + 2 * random(seed + 403);
      const spread = 0.22 + 0.23 * random(seed + 404);
      const depth = 0.28 + 0.14 * random(seed + 405);
      const targetRank = random(seed + 406);
      const size = random(seed + 407);
      const color = pigmentAt(origin + 0.58 * passageAt(start) + random(seed + 408));
      const end = start + rest + fade + climb + 4 * spread + 1.9;
      last = { targetRank, size, color, start, end, rest, fade, climb, spread, depth };
      renewals.push(last);
    }
    if (time >= last.start) return last;
    return renewals.find(cycle => time < cycle.end);
  }

  // Colour and strength of the current passage at a position. Trunk positions run
  // 0 (root) to 1 (top); crown positions run -1 (left bowl) to 1 (right bowl).
  function colorAt(time, position, crown) {
    const age = Math.max(0, time - TIMING.hold);
    const passage = passageAt(age);
    const local = age - passageStart(passage);
    const seed = variation + passage * 19;
    const phase = clamp((local - 2) / (16 + 8 * random(seed + 53)));
    const mode = Math.floor(3 * random(seed + 304));
    const paletteTime = origin + (passage + smooth(phase)) * 0.58;
    const tail = pigmentAt(paletteTime);
    const head = pigmentAt(paletteTime + 1.1 + 0.45 * drift(age / 100, variation + 85));
    let distance, color;
    if (mode === 0) {          // rises through the trunk, then moves out from the shamash
      distance = (crown ? 1 + Math.abs(position) : position) - 2.35 * phase;
      color = blend(tail, head, smooth(1 - Math.abs(distance) * 4));
    } else if (mode === 1) {   // travels in from the outer bowls, then sinks to the root
      distance = (crown ? 1 - Math.abs(position) : 2 - position) - 2.25 * phase;
      color = blend(tail, head, smooth(1 - Math.abs(distance) * 3));
    } else {                   // two colours approach, meet and separate
      const axis = crown ? position : 2 * position - 1;
      const crossing = 1.16 - 2.32 * phase;
      distance = Math.min(Math.abs(axis - crossing), Math.abs(axis + crossing));
      color = blend(tail, head, smooth(0.5 + 2 * axis * crossing));
    }
    const envelope = smooth(phase / 0.12) * (1 - smooth((phase - 0.81) / 0.19));
    return { color, strength: envelope * Math.exp(-0.5 * (distance / 0.26) ** 2) };
  }

  // Start a fresh performance: new renewal timings and a shifted palette.
  function vary() {
    origin += 0.48 + 0.32 * random(variation);
    variation += 37;
    renewals.length = 0;
  }

  return {
    pigmentAt, renewalAt, colorAt, vary,
    get origin() { return origin; },
    get variation() { return variation; },
  };
}

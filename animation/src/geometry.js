// Where the body addresses sit on the menorah, in millimetres (x right, z up), from the
// Rev J CAD. The strip runs up the trunk, turns left into the innermost arch (A1) and
// snakes outward, alternating direction. The four arches share one centre and are one
// candle pitch apart, so each arm top sits under a candle.
import { ARCH_START, BODY_LENGTH, HIDDEN, SHAMASH } from './layout.js';

export const CENTER_Z = 171, OUTER_R = 123.4, BODY_TOP = 208.5, SHAMASH_TOP = 220.5;
export const TRUNK = { bottom: 58.5, top: 167.5, halfWidth: 8.4 };
export const TRUNK_LENGTH = TRUNK.top - TRUNK.bottom;
export const MARBLE = [[17.5, 34.8], [43.5, 60.8], [69.5, 86.8], [95.5, 112.8]];   // A1..A4 windows
export const ARCH_RADIUS = MARBLE.map(([inner, outer]) => (inner + outer) / 2);   // ~26, 52, 78, 104
export const CANDLE_PITCH = 26;
export const candleX = vessel => (vessel - SHAMASH) * CANDLE_PITCH;

// Addresses per arch, shared by the length of the wall the strip runs on in each arch.
// An estimate: the short U-turns between arches are not measured.
const STRIP_RADIUS = [18.2, 60.1, 70.3, 112.1];
export const ARCH_PIXELS = (() => {
  const total = STRIP_RADIUS.reduce((a, b) => a + b, 0);
  const counts = STRIP_RADIUS.map(r => Math.round(r / total * (BODY_LENGTH - ARCH_START)));
  counts[3] += BODY_LENGTH - ARCH_START - counts.reduce((a, b) => a + b, 0);
  return counts;
})();

// The bowl (viewer's left to right, 0-8) above an arch's left (-1) or right (+1) arm.
export const armVessel = (arch, side) => (side < 0 ? 3 - arch : 5 + arch);
// The arch arm under a bowl (not the shamash, which sits on the trunk).
export const vesselArm = vessel => (vessel < SHAMASH ? { arch: 3 - vessel, side: -1 } : { arch: vessel - 5, side: 1 });

// Height up the trunk where it crosses the bottom of an arch.
export const crossing = arch => CENTER_Z - ARCH_RADIUS[arch] - TRUNK.bottom;

// Arc length from an arch's bottom to the top of either arm.
export const armLength = arch => Math.PI * ARCH_RADIUS[arch] / 2;

// A body address as { trunk: mm up the trunk } or { arch, side, along: mm up the arm
// from the arch bottom }. Pedestal addresses return null.
export function place(pixel) {
  if (pixel < HIDDEN) return null;
  if (pixel < ARCH_START) return { trunk: (pixel - HIDDEN + 0.5) / (ARCH_START - HIDDEN) * TRUNK_LENGTH };
  let first = ARCH_START;
  for (let arch = 0; arch < ARCH_PIXELS.length; arch++) {
    const count = ARCH_PIXELS[arch];
    if (pixel < first + count) {
      const t = (pixel - first + 0.5) / count;
      const u = arch % 2 === 0 ? t : 1 - t;     // 0 = left arm top, 1 = right arm top
      return { arch, side: u < 0.5 ? -1 : 1, along: Math.abs(u - 0.5) * Math.PI * ARCH_RADIUS[arch] };
    }
    first += count;
  }
  return null;
}

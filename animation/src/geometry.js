// Where the body addresses sit on the menorah, in millimetres (x right, z up), from the
// Rev J CAD and the measured address map in layout.js. The four arches (0 = innermost)
// share one centre and are one candle pitch apart, so each arm top sits under a candle.
import { ARCH_START, ARCHES, HIDDEN, SHAMASH } from './layout.js';

export const CENTER_Z = 171, OUTER_R = 123.4, BODY_TOP = 208.5, SHAMASH_TOP = 220.5;
export const TRUNK = { bottom: 58.5, top: 167.5, halfWidth: 8.4 };
export const TRUNK_LENGTH = TRUNK.top - TRUNK.bottom;
export const MARBLE = [[17.5, 34.8], [43.5, 60.8], [69.5, 86.8], [95.5, 112.8]];   // A1..A4 windows
export const ARCH_RADIUS = MARBLE.map(([inner, outer]) => (inner + outer) / 2);   // ~26, 52, 78, 104
export const CANDLE_PITCH = 26;
export const candleX = vessel => (vessel - SHAMASH) * CANDLE_PITCH;

// The bowl (viewer's left to right, 0-8) above an arch's left (-1) or right (+1) arm.
export const armVessel = (arch, side) => (side < 0 ? 3 - arch : 5 + arch);
// The arch arm under a bowl (not the shamash, which sits on the trunk).
export const vesselArm = vessel => (vessel < SHAMASH ? { arch: 3 - vessel, side: -1 } : { arch: vessel - 5, side: 1 });

// Height up the trunk where it crosses the bottom of an arch.
export const crossing = arch => CENTER_Z - ARCH_RADIUS[arch] - TRUNK.bottom;

// Arc length from an arch's bottom to the top of either arm.
export const armLength = arch => Math.PI * ARCH_RADIUS[arch] / 2;

// A body address as { trunk: mm up the trunk } or { arch, side, along: mm up the arm
// from the arch bottom }. The innermost arch has no addresses of its own (the trunk's
// top pixels curl into its left arm), so arches here are 1-3. Addresses between arch
// ranges sit at the top of the arm where the previous arch ends. Pedestal: null.
export function place(pixel) {
  if (pixel < HIDDEN) return null;
  if (pixel < ARCH_START) return { trunk: (pixel - HIDDEN + 0.5) / (ARCH_START - HIDDEN) * TRUNK_LENGTH };
  let previous = null;
  for (let j = 0; j < ARCHES.length; j++) {
    const [first, end] = ARCHES[j], arch = j + 1, leftToRight = j % 2 === 0;
    if (pixel >= first && pixel < end) {
      const t = (pixel - first + 0.5) / (end - first);
      const u = leftToRight ? t : 1 - t;    // 0 = left arm top, 1 = right arm top
      return { arch, side: u < 0.5 ? -1 : 1, along: Math.abs(u - 0.5) * Math.PI * ARCH_RADIUS[arch] };
    }
    if (pixel >= end) previous = { arch, side: leftToRight ? 1 : -1, along: armLength(arch) };
  }
  return previous;
}

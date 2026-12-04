// Address map of the walnut-and-marble menorah as wired to one WLED controller.
// GPIO 16 drives 160 FCOB addresses: 0-9 sit inside the pedestal, 10-27 climb the trunk
// and the innermost arch's left arm, and 28-159 run through the 2nd, 3rd and outer arches.
// GPIO 2 drives the 32-LED SK6812 RGBW candle strip at 160-191, plus one reserved
// address (192) that stays dark.

export const BODY_LENGTH = 160;
export const HIDDEN = 10;
export const ARCH_START = 28;
export const CROWN_START = 160;
export const CROWN_LENGTH = 33;
export const TOTAL = CROWN_START + CROWN_LENGTH;
export const MAX_SEGMENTS = 32;

// The 2nd, 3rd and outer arch as [first, end) addresses, each centred on its arch's
// bottom and running left to right, right to left, left to right. The addresses between
// them cross from one arch top to the next. Measured with test patterns on the mounted
// menorah (December 2026); if your strip sits differently, re-measure these.
export const ARCHES = [[28, 55], [63, 97], [97, 152]];

// WLED bus config as [data pin, start, length, LED type].
export const BUSES = [[16, 0, BODY_LENGTH, 22], [2, CROWN_START, CROWN_LENGTH, 30]];

// Bowls from the viewer's left to right as [first, end) crown indices.
// Crown index 0 sits under the rightmost bowl, so the ranges run right to left.
export const VESSELS = [[29, 32], [26, 29], [22, 25], [18, 21], [14, 18],
  [11, 14], [7, 10], [3, 6], [0, 3]];
export const SHAMASH = 4;

// Unlit bowls glow this faintly (RGBW) once the shamash burns, like light carried
// along the top bar from the lit ones. In the streamed show the ember swells up to
// EMBER_SURGE times as energy passes beneath, still far below a lit flame.
export const EMBER = [6, 2, 0, 0];
export const EMBER_SURGE = 3;

// Night 1 lights the rightmost bowl; each night adds the next one to its left.
export const RIGHT_TO_LEFT = [8, 7, 6, 5, 3, 2, 1, 0];

export function isLit(night, vessel) {
  return vessel === SHAMASH || RIGHT_TO_LEFT.slice(0, night).includes(vessel);
}

// Candles are kindled newest first: the leftmost of tonight's bowls, moving right.
export function kindlingOrder(night) {
  return RIGHT_TO_LEFT.slice(0, night).reverse();
}

// The pixel of each bowl nearest the shamash carries the palette accent.
export function innerEdge(vessel) {
  const [start, stop] = VESSELS[vessel];
  return start <= VESSELS[SHAMASH][0] ? stop - 1 : start;
}

// Addresses that must never light: pedestal, crown dividers and the reserved pixel.
export function darkAddresses() {
  const crown = new Set(VESSELS.flatMap(([start, stop]) =>
    Array.from({ length: stop - start }, (_, i) => CROWN_START + start + i)));
  const dark = Array.from({ length: HIDDEN }, (_, i) => i);
  for (let a = CROWN_START; a < TOTAL; a++) if (!crown.has(a)) dark.push(a);
  return dark;
}

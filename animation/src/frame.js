// One evening's show for the controller: 160 RGB body pixels and 33 RGBW crown pixels.
// A pump beats in the trunk; its pulses flow out through the arches to the candles, and
// the colours drift through a sequence of palettes.
import { createPalette } from './palette.js';
import { createPump } from './pump.js';
import { bodyPixels } from './energy.js';
import { crownPixels } from './flames.js';

const PERFORMANCE = 90;   // seconds: the opening, then beats and a palette change

// Pass a seeded `random` for repeatable output.
export function createShow({ random = Math.random } = {}) {
  const palette = createPalette(random);
  const pump = createPump(palette, random);
  return {
    frame: (night, time) => ({ body: bodyPixels(pump, palette, night, time), crown: crownPixels(pump, night, time) }),
    duration: () => PERFORMANCE,
    vary() { palette.vary(); pump.vary(); },
  };
}

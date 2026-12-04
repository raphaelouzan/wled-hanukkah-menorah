// The evening's colour: a sequence of small palettes that the show drifts through,
// crossfading from one to the next.
import { blend, smooth } from './math.js';

const PALETTES = [
  [[76, 134, 100], [128, 150, 68], [205, 178, 61]],    // olive grove
  [[255, 183, 77], [255, 238, 192], [255, 130, 66]],   // candlelight
  [[246, 153, 74], [203, 88, 45], [187, 91, 137]],     // dusk
  [[43, 183, 157], [100, 113, 198], [187, 91, 137]],   // Galilee night
];
const SECONDS = 75, CROSSFADE = 20;

const wrap = (value, size) => ((value % size) + size) % size;

// A colour between neighbouring pigments of one palette; offsets wrap around.
function within(palette, offset) {
  const whole = Math.floor(offset);
  const first = palette[wrap(whole, palette.length)];
  return blend(first, palette[wrap(whole + 1, palette.length)], smooth(offset - whole));
}

export function createPalette(rand = Math.random) {
  let start = rand() * PALETTES.length * SECONDS;
  return {
    // The colour at a position within the current palette, `time` seconds into the show.
    at(offset, time) {
      const stage = (start + Math.max(0, time)) / SECONDS;
      const index = Math.floor(stage);
      const mix = smooth(((stage - index) * SECONDS - (SECONDS - CROSSFADE)) / CROSSFADE);
      return blend(within(PALETTES[wrap(index, PALETTES.length)], offset),
        within(PALETTES[wrap(index + 1, PALETTES.length)], offset), mix);
    },
    vary() { start += SECONDS * (1 + rand()); },
  };
}

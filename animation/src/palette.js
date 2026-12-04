// The evening's colour: a sequence of palettes that the show drifts through, crossfading
// from one to the next. Each has several distinct hues, so neighbouring arches differ.
// Every show opens on the spectrum.
import { blend, smooth } from './math.js';

const PALETTES = [
  [[205, 178, 61], [108, 178, 77], [43, 183, 157], [100, 113, 198], [187, 91, 137], [246, 153, 74]],   // spectrum
  [[128, 150, 68], [205, 178, 61], [255, 160, 50], [76, 134, 100], [43, 183, 157]],                    // olive grove
  [[246, 153, 74], [203, 88, 45], [187, 91, 137], [120, 70, 170], [255, 183, 77]],                     // dusk
  [[43, 183, 157], [60, 120, 200], [100, 113, 198], [187, 91, 137], [108, 178, 77]],                   // Galilee night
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
  let start = 0;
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

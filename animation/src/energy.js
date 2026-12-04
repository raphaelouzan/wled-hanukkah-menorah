// Light in the trunk and arches. Every pulse is a bright head with a trailing tail; where
// it passes it leaves a glow that fades over several seconds, so the marble fills up
// beat by beat and never sits empty.
import { clamp, gaussian, smooth } from './math.js';
import { BODY_LENGTH, isLit } from './layout.js';
import { crossing, place } from './geometry.js';
import { ARM_SPEED, TRUNK_SPEED, branchStart, branchWeight } from './pump.js';

const GLOW_FADE = 7;          // seconds for a deposit to fall to 1/e
const DEPOSIT = 0.16;
const MEMORY = 6 * GLOW_FADE;
const AMBIENT = 0.2;
const GOLD = [255, 183, 77];
const SATURATION = 1.5;

// Push a colour away from its own grey, so the marble glows in colour rather than beige.
function saturate(color) {
  const grey = (color[0] + color[1] + color[2]) / 3;
  return color.map(v => clamp(grey + (v - grey) * SATURATION, 0, 255));
}

// Bright head, then a tail that trails 30 mm behind it.
const packet = behind => (behind < 0 ? gaussian(behind, 6) : Math.exp(-behind / 30));

// Head light and leftover glow from one pulse along one path, `distance` mm from its start.
function pulseLight(pulse, start, speed, distance, time) {
  const front = (time - start) * speed;
  if (front < distance - 20) return { head: 0, glow: 0 };
  const passed = time - start - distance / speed;
  return { head: packet(front - distance), glow: passed > 0 ? DEPOSIT * Math.exp(-passed / GLOW_FADE) : 0 };
}

function pixelLight(spot, pulses, night, time) {
  let head = 0, glow = 0;
  const tint = [0, 0, 0];
  for (const pulse of pulses) {
    let weight = pulse.strength, light;
    if (spot.trunk !== undefined) {
      // Kindling pulses leave the trunk at their arch; the rest climb to the shamash.
      if (pulse.kind === 'kindle' && spot.trunk > crossing(pulse.arch)) continue;
      light = pulseLight(pulse, pulse.launch, TRUNK_SPEED, spot.trunk, time);
    } else {
      weight *= branchWeight(pulse, spot.arch, spot.side, night, isLit);
      if (!weight) continue;
      light = pulseLight(pulse, branchStart(pulse, spot.arch), ARM_SPEED, spot.along, time);
    }
    head += weight * light.head;
    glow += weight * light.glow;
    for (let i = 0; i < 3; i++) tint[i] += weight * light.head * pulse.color[i];
  }
  return { head, glow, tint };
}

export function bodyPixels(pump, palette, night, time) {
  const pulses = pump.pulses(night, time - MEMORY, time);
  const ambient = AMBIENT * smooth((time - 3) / 3);
  return Array.from({ length: BODY_LENGTH }, (_, pixel) => {
    const spot = place(pixel);
    if (!spot) return [0, 0, 0];
    const { head, glow, tint } = pixelLight(spot, pulses, night, time);
    // The resting glow takes the palette, its colours drifting outward along the arms.
    const flow = time / 14;
    const rest = spot.trunk !== undefined
      ? saturate(palette.at(flow, time)).map((v, i) => 0.5 * GOLD[i] + 0.5 * v)
      : saturate(palette.at(flow - spot.along / 120 - spot.arch * 0.5, time));
    const level = Math.min(1, ambient + glow * 1.2 + head * 0.4);
    return rest.map((v, i) => Math.min(255, Math.round(v * level + tint[i] * 0.75)));
  });
}

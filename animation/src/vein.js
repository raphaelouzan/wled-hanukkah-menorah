// The trunk "vein": the opening rise that carries light to the shamash, then slow
// pools, pulses and refills for the rest of the evening. Returns 22 samples from
// root to top as { color, light }.
import { blend, clamp, drift, gaussian, random, smooth } from './math.js';
import { COLORS, TIMING } from './evening.js';

const SAMPLES = 22;
const { olive, gold, cream } = COLORS;

export function veinFrame(evening, night, time) {
  const { catch: catchTime, hold } = TIMING;
  // Two passes charge the lower vein before the last rise reaches the shamash.
  const front = 0.46 * smooth((time - 0.20) / 0.84)
    - 0.31 * smooth((time - 1.04) / 0.63)
    + 0.85 * smooth((time - 1.67) / (catchTime - 1.67));
  const charged = smooth(time / 0.44);
  const passage = charged * (1 - smooth((time - catchTime) / 0.78));
  const finalRise = smooth((time - 1.67) / (catchTime - 1.67));

  const pulseAge = time - hold;
  const segment = Math.floor(Math.max(0, pulseAge) / 39);
  const start = segment * 39 + 7 + 12 * random(segment + 92);
  const phase = (pulseAge - start) / (6 + 8 * random(segment + 781));
  const reach = (0.31 + 0.32 * random(segment + 162)) * smooth(phase / 0.72);
  const pulse = smooth(phase / 0.23) * (1 - smooth((phase - 0.52) / 0.48));

  // Two broad pools glide at different speeds between colour passages.
  const { variation, origin } = evening;
  const holdAge = Math.max(0, time - catchTime);
  const flow = smooth(holdAge / 2);
  const lowerPool = 0.35 + 0.28 * Math.sin(holdAge / 5.9 + 1.8 * drift(holdAge / 19, variation));
  const upperPool = 0.65 + 0.23 * Math.sin(holdAge / 8.3 + 2.2 * drift(holdAge / 24, variation + 31));
  const waterColor = evening.pigmentAt(origin + 0.58 * Math.max(0, pulseAge) / 38 + 0.4 * drift(holdAge / 22, variation));

  const cycle = evening.renewalAt(time);
  const loading = (time - cycle.start - cycle.rest - cycle.fade) / cycle.climb;
  const wave = smooth(loading / 0.13) * (1 - smooth((loading - 1) / 0.22));
  const crest = 0.35 * smooth(loading / 0.32) - 0.21 * smooth((loading - 0.32) / 0.19)
    + 0.86 * smooth((loading - 0.51) / 0.49);

  return Array.from({ length: SAMPLES }, (_, index) => {
    const position = index / (SAMPLES - 1);
    const climb = passage * gaussian(position - front, position < front ? 0.22 : 0.075);
    const gathered = 0.12 * passage * Math.exp(-5 * position);
    const ember = 0.060 * Math.exp(-4 * position) * charged;
    const swell = pulse * (0.24 - night * 0.014) * gaussian(position - reach, 0.16);
    const headColor = blend(gold, cream, finalRise * 0.65);
    const tailColor = blend(olive, evening.pigmentAt(origin), 0.38);
    const openingColor = blend(tailColor, headColor, smooth((position - front + 0.26) / 0.26));
    const current = evening.colorAt(time, position, false);
    const refill = wave * gaussian(position - crest, 0.16);
    const accent = Math.max(0.58 * current.strength * (1 - wave), refill);
    const baseColor = blend(gold, current.color, pulse * smooth(position / 0.34));
    const lower = gaussian(position - lowerPool, 0.15);
    const upper = gaussian(position - upperPool, 0.19);
    const underglow = flow * (0.20 * lower + 0.11 * upper) * (1 - accent);
    const poolColor = blend(waterColor, cream, 0.24 * upper);
    const ambientColor = blend(blend(baseColor, poolColor, clamp(underglow * 7)), current.color, accent);
    const holdColor = blend(ambientColor, cycle.color, refill);
    const opening = climb * 0.77 + gathered;
    return {
      light: Math.max(opening, ember + swell + underglow + 0.57 * accent),
      color: blend(holdColor, openingColor, opening / Math.max(0.001, opening + ember + swell)),
    };
  });
}

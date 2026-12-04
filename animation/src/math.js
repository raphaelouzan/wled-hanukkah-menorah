export const clamp = (value, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, value));

export function smooth(value) {
  const x = clamp(value);
  return x * x * (3 - 2 * x);
}

export function blend(a, b, weight) {
  return a.map((channel, i) => Math.round(channel + (b[i] - channel) * clamp(weight)));
}

// Deterministic hash noise in [0, 1).
export function random(seed) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

// Smoothly interpolated noise: one new random target per unit of time.
export function drift(time, seed) {
  const step = Math.floor(time);
  const weight = smooth(time - step);
  return random(seed + step) * (1 - weight) + random(seed + step + 1) * weight;
}

export const gaussian = (x, width) => Math.exp(-0.5 * (x / width) ** 2);

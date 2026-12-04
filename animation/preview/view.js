// Draws one frame onto a canvas using the menorah's real proportions (millimetres,
// x to the right, z up). The arch addresses follow the strip's serpentine A1 → A4: from
// the top of the trunk it turns to the viewer's left, runs A1 left to right, then alternates.
import { ARCH_START, BODY_LENGTH, HIDDEN, SHAMASH, VESSELS } from '../src/layout.js';

const CENTER_Z = 171, OUTER_R = 123.4, BODY_TOP = 208.5, SHAMASH_TOP = 220.5;
const MARBLE = [[17.5, 34.8], [43.5, 60.8], [69.5, 86.8], [95.5, 112.8]];
const STRIP_RADIUS = [18.2, 60.1, 70.3, 112.1];   // where the strip runs in each arch
const TRUNK = { halfWidth: 8.4, bottom: 58.5, top: 167.5 };
const SCALE = 4.1, ORIGIN_X = 560, ORIGIN_Z = 1075;
const X = x => ORIGIN_X + x * SCALE, Z = z => ORIGIN_Z - z * SCALE;
const armPad = radius => Math.asin(Math.min(0.9, 3.5 / radius));

// Share the arch addresses between A1..A4 in proportion to arch length.
const ARCH_PIXELS = (() => {
  const total = STRIP_RADIUS.reduce((a, b) => a + b, 0);
  const counts = STRIP_RADIUS.map(r => Math.round(r / total * (BODY_LENGTH - ARCH_START)));
  counts[3] += BODY_LENGTH - ARCH_START - counts.reduce((a, b) => a + b, 0);
  return counts;
})();

const toRgb = ([r, g, b, w = 0]) => [r + w, g + w * 0.86, b + w * 0.7].map(v => Math.min(255, v));  // ~4000 K white die
const lift = color => color.map(v => 255 * Math.sqrt(v / 255));   // closer to how the eye sees dim light
const css = color => `rgb(${color.map(Math.round).join(',')})`;

function outline() {
  const p = new Path2D();
  p.moveTo(X(-OUTER_R), Z(BODY_TOP));
  for (const [x, z] of [[-14.5, BODY_TOP], [-12.4, SHAMASH_TOP], [12.4, SHAMASH_TOP], [14.5, BODY_TOP], [OUTER_R, BODY_TOP], [OUTER_R, CENTER_Z]]) p.lineTo(X(x), Z(z));
  p.arc(X(0), Z(CENTER_Z), OUTER_R * SCALE, 0, Math.PI);
  p.closePath();
  return p;
}

function windows() {
  const p = new Path2D();
  for (const [inner, outer] of MARBLE) {
    p.arc(X(0), Z(CENTER_Z), outer * SCALE, armPad(outer), Math.PI - armPad(outer));
    p.arc(X(0), Z(CENTER_Z), inner * SCALE, Math.PI - armPad(outer), armPad(outer), true);
    p.closePath();
  }
  p.rect(X(-TRUNK.halfWidth), Z(TRUNK.top), 2 * TRUNK.halfWidth * SCALE, (TRUNK.top - TRUNK.bottom) * SCALE);
  return p;
}

function marbleGlow(ctx, body) {
  ctx.save();
  ctx.filter = 'blur(7px)';
  let pixel = ARCH_START;
  ARCH_PIXELS.forEach((count, arch) => {
    const [inner, outer] = MARBLE[arch];
    const leftToRight = arch % 2 === 0;
    ctx.lineWidth = (outer - inner) * SCALE;
    for (let i = 0; i < count; i++, pixel++) {
      const along = t => (leftToRight ? t : 1 - t);
      const angle = t => Math.PI + armPad(outer) + along(t) * (Math.PI - 2 * armPad(outer));
      const [a, b] = [angle(i / count), angle((i + 1) / count)].sort((p, q) => p - q);
      ctx.strokeStyle = css(lift(body[pixel]));
      ctx.beginPath();
      ctx.arc(X(0), Z(CENTER_Z), (inner + outer) / 2 * SCALE, -a, -b, true);
      ctx.stroke();
    }
  });
  const step = (TRUNK.top - TRUNK.bottom) / (ARCH_START - HIDDEN);
  for (let i = 0; i < ARCH_START - HIDDEN; i++) {
    ctx.fillStyle = css(lift(body[HIDDEN + i]));
    ctx.fillRect(X(-TRUNK.halfWidth), Z(TRUNK.bottom + (i + 1) * step + 1), 2 * TRUNK.halfWidth * SCALE, (step + 2) * SCALE);
  }
  ctx.restore();
}

function flame(ctx, x, base, rgbw) {
  const color = lift(toRgb(rgbw)), level = Math.max(...toRgb(rgbw)) / 255;
  const top = base + 30, w = 9.5, ivory = [64, 60, 53];
  const shape = new Path2D();
  shape.moveTo(X(x), Z(top));
  shape.bezierCurveTo(X(x + 2), Z(top - 9), X(x + w), Z(base + 14), X(x + w), Z(base + 7));
  shape.bezierCurveTo(X(x + w), Z(base - 1), X(x - w), Z(base - 1), X(x - w), Z(base + 7));
  shape.bezierCurveTo(X(x - w), Z(base + 14), X(x - 2), Z(top - 9), X(x), Z(top));
  const fill = ctx.createRadialGradient(X(x), Z(base + 6), 2, X(x), Z(base + 10), 26 * SCALE);
  fill.addColorStop(0, css(color.map((v, i) => ivory[i] + v * 0.8)));
  fill.addColorStop(1, css(color.map((v, i) => ivory[i] * 0.6 + v * 0.35)));
  ctx.fillStyle = fill;
  ctx.fill(shape);
  if (level < 0.02) return;
  ctx.save();
  ctx.filter = 'blur(18px)';
  ctx.globalAlpha = Math.min(0.85, level);
  ctx.fillStyle = css(color);
  ctx.beginPath();
  ctx.ellipse(X(x), Z(base + 12), 13 * SCALE, 18 * SCALE, 0, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
}

function pedestal(ctx) {
  ctx.fillStyle = '#3b2a1c';
  ctx.beginPath();
  for (const [x, z] of [[-88, 1], [88, 1], [80, 30], [62, 48], [-62, 48], [-80, 30]]) ctx.lineTo(X(x), Z(z));
  ctx.fill();
  ctx.fillStyle = '#24190f';
  ctx.font = `${12 * SCALE}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('מעוז צור', X(0), Z(9));
}

export function draw(ctx, { body, crown }) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  pedestal(ctx);
  ctx.fillStyle = '#4a3423';
  ctx.fill(outline());
  ctx.save();
  ctx.clip(windows());
  ctx.fillStyle = '#2a2826';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  marbleGlow(ctx, body.map(toRgb));
  ctx.restore();
  VESSELS.forEach(([start, stop], vessel) => {
    const pixels = crown.slice(start, stop);
    const mean = [0, 1, 2, 3].map(i => pixels.reduce((sum, c) => sum + c[i], 0) / pixels.length);
    flame(ctx, (vessel - SHAMASH) * 26, vessel === SHAMASH ? SHAMASH_TOP : BODY_TOP, mean);
  });
}

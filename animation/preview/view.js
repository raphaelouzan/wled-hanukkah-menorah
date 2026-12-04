// Draws one frame onto a canvas using the menorah's real proportions (millimetres,
// x to the right, z up), with every address where the measured map puts it.
import { ARCH_START, BODY_LENGTH, HIDDEN, SHAMASH, VESSELS } from '../src/layout.js';
import { ARCH_RADIUS, BODY_TOP, CENTER_Z, MARBLE, OUTER_R, SHAMASH_TOP, TRUNK, TRUNK_LENGTH, candleX, place }
  from '../src/geometry.js';

const SCALE = 4.1, ORIGIN_X = 560, ORIGIN_Z = 1075;
const X = x => ORIGIN_X + x * SCALE, Z = z => ORIGIN_Z - z * SCALE;
const armPad = radius => Math.asin(Math.min(0.9, 3.5 / radius));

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

// Each body pixel is drawn where place() puts it. The innermost arch has no pixels of its
// own; the trunk's top pixels curl into it, so it takes their colour.
function marbleGlow(ctx, body) {
  ctx.save();
  ctx.filter = 'blur(7px)';
  const step = TRUNK_LENGTH / (ARCH_START - HIDDEN);
  // Draws the window band of an arch between two angles (from < to, both in [π, 2π]).
  const band = (arch, from, to, color) => {
    const [inner, outer] = MARBLE[arch];
    ctx.lineWidth = (outer - inner) * SCALE;
    ctx.strokeStyle = css(lift(color));
    ctx.beginPath();
    ctx.arc(X(0), Z(CENTER_Z), (inner + outer) / 2 * SCALE, -from, -to, true);
    ctx.stroke();
  };
  band(0, Math.PI, 2 * Math.PI, body[ARCH_START - 1]);
  for (let pixel = HIDDEN; pixel < BODY_LENGTH; pixel++) {
    const spot = place(pixel);
    if (spot.trunk !== undefined) {
      ctx.fillStyle = css(lift(body[pixel]));
      ctx.fillRect(X(-TRUNK.halfWidth), Z(TRUNK.bottom + spot.trunk + step / 2 + 1), 2 * TRUNK.halfWidth * SCALE, (step + 2) * SCALE);
      continue;
    }
    const radius = ARCH_RADIUS[spot.arch];
    const angle = 1.5 * Math.PI + spot.side * spot.along / radius;
    const half = 3.6 / radius;     // a little over half the 6.25 mm pixel pitch
    band(spot.arch, Math.max(angle - half, Math.PI), Math.min(angle + half, 2 * Math.PI), body[pixel]);
  }
  ctx.restore();
}

// A bowl's pixels run right to left (crown index 0 is the rightmost), so a brighter first
// pixel leans the flame to the right. Brightness also sets the flame's height.
function flame(ctx, x, base, pixels) {
  const rgb = pixels.map(toRgb);
  const strength = rgb.map(c => Math.max(...c));
  const mean = [0, 1, 2].map(i => rgb.reduce((sum, c) => sum + c[i], 0) / rgb.length);
  const color = lift(mean), level = Math.max(...mean) / 255;
  const total = strength.reduce((a, b) => a + b, 0);
  const lean = total ? (strength[0] - strength[strength.length - 1]) / total : 0;
  const top = base + 18 + 16 * level, tip = x + 14 * lean, w = 9.5, ivory = [64, 60, 53];
  const shape = new Path2D();
  shape.moveTo(X(tip), Z(top));
  shape.bezierCurveTo(X(tip + 2), Z(top - 9), X(x + w), Z(base + 14), X(x + w), Z(base + 7));
  shape.bezierCurveTo(X(x + w), Z(base - 1), X(x - w), Z(base - 1), X(x - w), Z(base + 7));
  shape.bezierCurveTo(X(x - w), Z(base + 14), X(tip - 2), Z(top - 9), X(tip), Z(top));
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
  ctx.ellipse(X((x + tip) / 2), Z(base + 12), 13 * SCALE, (10 + 10 * level) * SCALE, 0, 0, 2 * Math.PI);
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
    flame(ctx, candleX(vessel), vessel === SHAMASH ? SHAMASH_TOP : BODY_TOP, crown.slice(start, stop));
  });
}

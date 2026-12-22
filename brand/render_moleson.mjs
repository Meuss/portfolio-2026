// Draws the homepage's mountain (src/components/islands/fx/hero-moleson.ts) as a
// still, transparent PNG of any size, for the link previews and the LinkedIn
// banner. Same heights, viewpoint, light and lines as the website; if you change
// the look there, change it here too. Used by build_og.py and build_banner.py:
//   node render_moleson.mjs '{"width":1200,"height":630,"x":640,"y":290,"zoom":1700}' > out.png
// x, y: where the summit goes. zoom: the mountain is about 0.38 × zoom wide.
// line: thickness of the lines (1 = as on the website).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import sharp from 'sharp';
import {
  COLS,
  LEFT,
  RIGHT,
  ROWS,
  SUMMIT,
  UNIT,
  VIEW,
  ahead,
  slant,
} from '../src/components/islands/fx/moleson-grid.ts';

const { width, height, x, y, zoom, line = 1.3 } = JSON.parse(process.argv[2]);
const SCALE = 2; // drawn twice as large, then reduced: smooth edges
const STRETCH = 1.2;
const W = width * SCALE;
const H = height * SCALE;
const ratio = line * SCALE;

const css = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');
const token = (name) => {
  const hex = css.match(new RegExp(`--color-${name}:\\s*#([0-9a-f]{6})`, 'i'))[1];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
};
const ink = token('ink');
const accent = token('accent');

const bytes = gunzipSync(
  readFileSync(new URL('../src/components/islands/fx/moleson.bin', import.meta.url)),
);
const total = COLS * ROWS;
const land = new Float32Array(total);
for (let r = 0, start = 0; r < ROWS; r++) {
  let h = start;
  for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c;
    h = (h + bytes[i] + (bytes[total + i] << 8)) & 0xffff;
    if (!c) start = h;
    land[i] = h * UNIT;
  }
}
const slopeX = new Float32Array(total);
const slopeY = new Float32Array(total);
for (let r = 0; r < ROWS; r++)
  for (let c = 0; c < COLS; c++) {
    const [r0, r1] = [Math.max(r - 1, 0), Math.min(r + 1, ROWS - 1)];
    const [c0, c1] = [Math.max(c - 1, 0), Math.min(c + 1, COLS - 1)];
    const i = r * COLS + c;
    slopeX[i] =
      (land[r * COLS + c1] - land[r * COLS + c0]) / ((slant(c1) - slant(c0)) * ahead(r));
    slopeY[i] =
      (land[r1 * COLS + c] - land[r0 * COLS + c]) / (ahead(r1) - ahead(r0)) - slopeX[i] * slant(c);
  }

// Each pixel column looks along one direction: walk away from the viewer and
// keep what rises above everything nearer.
const top = ((SUMMIT.height - VIEW.height) * STRETCH) / SUMMIT.ahead;
const centre = SUMMIT.side / SUMMIT.ahead;
const far = new Float32Array(W * H).fill(Infinity);
const high = new Float32Array(W * H);
const light = new Float32Array(W * H);
const SUN = [-0.8, -0.34, 0.5].map((v) => v / Math.hypot(0.8, 0.34, 0.5));
for (let px = 0; px < W; px++) {
  const direction = centre + (px / SCALE - x) / zoom;
  const col = ((direction - LEFT) / (RIGHT - LEFT)) * (COLS - 1);
  if (col < 0 || col >= COLS - 1) continue;
  const c = Math.floor(col);
  const u = col - c;
  const mix = (grid, r) => grid[r * COLS + c] * (1 - u) + grid[r * COLS + c + 1] * u;
  let reached = H; // everything from here down is already covered
  let before;
  for (let r = 0; r < ROWS; r++) {
    const now = { d: ahead(r), h: mix(land, r), sx: mix(slopeX, r), sy: mix(slopeY, r) };
    now.y = (y + (top - ((now.h - VIEW.height) * STRETCH) / now.d) * zoom) * SCALE;
    if (before && now.y < reached) {
      const from = Math.min(reached, Math.ceil(before.y));
      for (let py = Math.max(0, Math.ceil(now.y)); py < from; py++) {
        const k = (before.y - py) / (before.y - now.y);
        const i = py * W + px;
        far[i] = before.d + (now.d - before.d) * k;
        high[i] = before.h + (now.h - before.h) * k;
        const sx = before.sx + (now.sx - before.sx) * k;
        const sy = before.sy + (now.sy - before.sy) * k;
        light[i] = (-sx * SUN[0] - sy * SUN[1] + SUN[2]) / Math.hypot(sx, sy, 1);
      }
      reached = Math.max(0, Math.min(reached, Math.ceil(now.y)));
    }
    before = now;
  }
}

const clamp = (v) => Math.min(Math.max(v, 0), 1);
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, k) => a + (b - a) * k;
const out = Buffer.alloc(W * H * 4);
const lift = Math.round(1.5 * ratio);
const place = (i, px) => {
  const side = (centre + (px / SCALE - x) / zoom) * far[i];
  const away = Math.hypot(side + 90, far[i] - 2740);
  return {
    mountain: Math.exp(-((away / 1150) ** 2)),
    peak: smooth(1640, 1960, high[i]) * Math.exp(-((away / 620) ** 2)),
    distant: 1 - smooth(3300, 6400, far[i]),
    near: smooth(500, 1700, far[i]),
  };
};
for (let py = 0; py < H; py++)
  for (let px = 0; px < W; px++) {
    const i = py * W + px;
    const below = i + lift * W;
    let a = 0;
    let warm = 0;
    if (py + lift < H && far[below] + 45 < far[i]) {
      // Just above a ridge: its outline.
      const { mountain, peak, distant, near } = place(below, px);
      a = lerp(0.1 + 0.25 * mountain, 1, peak) * lerp(0.4, 1, distant) * lerp(0.2, 1, near);
      warm = peak * 1.6;
    } else if (far[i] < Infinity) {
      const { mountain, peak, distant, near } = place(i, px);
      const change = (a_, b_) =>
        Math.min(
          ...[a_, b_].map((n) =>
            n >= 0 && n < W * H && far[n] < Infinity ? Math.abs(high[n] - high[i]) : Infinity,
          ),
        );
      const slope = change(i - 1, i + 1) + change(i - W, i + W);
      const contour = (step, thick) => {
        const g = Math.max(slope / step, 1e-5);
        const f = high[i] / step;
        const d = Math.abs(f - Math.round(f)) / g;
        return (1 - smooth(thick - 0.5, thick + 0.5, d)) * (1 - smooth(0.35, 0.8, g));
      };
      const lines = Math.max(contour(20, 0.5 * ratio) * 0.55, contour(100, 0.8 * ratio) * 0.85);
      const sun = smooth(0.12, 0.95, light[i]) ** 1.5;
      a = lines * lerp(0.1, 1.25, sun) * lerp(0.3, 1, mountain);
      a = a * lerp(0.4, 1, distant) * lerp(0.2, 1, near);
      a += sun * (0.035 + 0.36 * mountain) * distant * near;
      warm = peak * 0.38;
    }
    for (let n = 0; n < 3; n++) out[i * 4 + n] = Math.round(lerp(ink[n], accent[n], clamp(warm)));
    out[i * 4 + 3] = Math.round(clamp(a) * 255);
  }

process.stdout.write(
  await sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .resize(width, height)
    .png()
    .toBuffer(),
);

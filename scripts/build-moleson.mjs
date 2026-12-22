// Fetches the heights around Le Moléson from swisstopo's public profile service
// and writes src/components/islands/fx/moleson.bin (gzip), the relief behind the
// homepage's hero. Run it only after changing moleson-grid.ts:
//   node scripts/build-moleson.mjs
// The data is © swisstopo (open data, credit required: see Footer.astro).
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import {
  COLS,
  LEFT,
  RIGHT,
  ROWS,
  UNIT,
  VIEW,
  ahead,
} from '../src/components/islands/fx/moleson-grid.ts';

const bearing = (VIEW.bearing * Math.PI) / 180;
const [sin, cos] = [Math.sin(bearing), Math.cos(bearing)];

async function fetchRow(row) {
  const distance = ahead(row);
  const point = (slant) => [
    Math.round(VIEW.east + sin * distance + cos * slant * distance),
    Math.round(VIEW.north + cos * distance - sin * slant * distance),
  ];
  const query = new URLSearchParams({
    sr: '2056',
    offset: '0',
    nb_points: String(COLS),
    geom: JSON.stringify({ type: 'LineString', coordinates: [point(LEFT), point(RIGHT)] }),
  });
  const res = await fetch(`https://api3.geo.admin.ch/rest/services/profile.json?${query}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`swisstopo answered ${res.status} for row ${row}`);
  const points = await res.json();
  if (points.length !== COLS) throw new Error(`Row ${row}: ${points.length} points`);
  return points.map((p) => Math.round(p.alts.COMB / UNIT));
}

const rows = [];
let next = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (next < ROWS) {
      const row = next++;
      rows[row] = await fetchRow(row);
    }
  }),
);

// Each height as its difference from the one on its left (the first from the row
// before), low bytes then high bytes: that is what gzip packs best.
const total = COLS * ROWS;
const bytes = Buffer.alloc(total * 2);
rows.forEach((row, r) =>
  row.forEach((height, c) => {
    const delta = (height - (c ? row[c - 1] : r ? rows[r - 1][0] : 0)) & 0xffff;
    bytes[r * COLS + c] = delta & 0xff;
    bytes[total + r * COLS + c] = delta >> 8;
  }),
);
const packed = gzipSync(bytes, { level: 9 });
writeFileSync(new URL('../src/components/islands/fx/moleson.bin', import.meta.url), packed);
console.log(`moleson.bin: ${total} heights, ${(packed.length / 1024).toFixed(0)} KB`);

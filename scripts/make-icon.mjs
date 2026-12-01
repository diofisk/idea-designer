// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Generates build/icon.png (512x512): a dark rounded tile with an amber spark.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SIZE = 512;
const SS = 3; // supersampling per axis

function crcTable() {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
}
const T = crcTable();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = T[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function sample(x, y) {
  // returns [r,g,b,a] for a point in 0..SIZE space
  const cx = SIZE / 2, cy = SIZE / 2;
  const half = SIZE * 0.46, radius = SIZE * 0.11;
  const dx = Math.max(Math.abs(x - cx) - (half - radius), 0);
  const dy = Math.max(Math.abs(y - cy) - (half - radius), 0);
  const inTile = Math.sqrt(dx * dx + dy * dy) <= radius;
  if (!inTile) return [0, 0, 0, 0];
  const t = (x + y) / (2 * SIZE);
  let r = Math.round(38 + (20 - 38) * t), g = Math.round(41 + (22 - 41) * t), b = Math.round(52 + (28 - 52) * t);
  // four-point spark: |x|^(2/3) + |y|^(2/3) <= R^(2/3)
  const sx = (x - cx) / (SIZE * 0.34), sy = (y - cy) / (SIZE * 0.34);
  const spark = Math.pow(Math.abs(sx), 2 / 3) + Math.pow(Math.abs(sy), 2 / 3) <= 1;
  // small secondary spark top-right
  const ox = (x - SIZE * 0.72) / (SIZE * 0.09), oy = (y - SIZE * 0.3) / (SIZE * 0.09);
  const spark2 = Math.pow(Math.abs(ox), 2 / 3) + Math.pow(Math.abs(oy), 2 / 3) <= 1;
  if (spark || spark2) { r = 245; g = 183; b = 60; }
  return [r, g, b, 255];
}

const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0; // filter: none
  for (let x = 0; x < SIZE; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let i = 0; i < SS; i++) for (let j = 0; j < SS; j++) {
      const s = sample(x + (i + 0.5) / SS, y + (j + 0.5) / SS);
      r += s[0] * s[3]; g += s[1] * s[3]; b += s[2] * s[3]; a += s[3];
    }
    const n = SS * SS;
    const o = y * (SIZE * 4 + 1) + 1 + x * 4;
    if (a > 0) { raw[o] = Math.round(r / a); raw[o + 1] = Math.round(g / a); raw[o + 2] = Math.round(b / a); }
    raw[o + 3] = Math.round(a / n);
  }
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0); ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
mkdirSync(resolve(root, 'build'), { recursive: true });
writeFileSync(resolve(root, 'build/icon.png'), png);
console.log('wrote build/icon.png');

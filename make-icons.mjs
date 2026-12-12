/* Generates www/icon-{180,192,512}.png for the PWA from the pixel deer logo.
   No dependencies: decodes the source PNG (RGBA, 8-bit, any filters) and
   re-encodes with zlib. Pixel-art safe: nearest-neighbour scaling.
   The logo is embedded as base64 (binaries can't be pushed through the
   GitHub API safely), written to logo.png, then used as the icon source. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)));
const OUT_DIRS = [root, path.join(root, 'www')]; /* root serves GitHub Pages, www/ is the Capacitor webDir */

/* the pixel deer (112x112 RGBA) */
const LOGO_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAHAAAABwCAYAAADG4PRLAAAAAXNSR0IB2cksfwAAAARnQU1BAACxjwv8YQUAAAAgY0hSTQAAeiYA' +
  'AICEAAD6AAAAgOgAAHUwAADqYAAAOpgAABdwnLpRPAAAAAZiS0dEABUAUACBp0A+iwAAAAlwSFlzAAAOwwAADsMBx2+oZAAAAAd0' +
  'SU1FB+oMCxYPDYh4R/QAAAFhSURBVHja7d3BjcIwEEDRgKiB6qiAgqiA6mgC7lYO1mA7Hue942rZA1+OJ3Gk3TYAAAAgjYuvoM79' +
  '8fqWP/u8n4d/f1dpchNQQAQk7LbSYFE7VEQ/ZwUiIAIKyDxSP4nZezpSo2ZomfXJixXoEoqACEiyISY6sERleTpjBbqEIiBr7YG1' +
  '+13mUwQrEAEFZK09cPS9mj3RChQQARFQQEyhfSdTT12sQAERkGx7YKs90R5oBQqIgAiIgAIiIAIioIAIiIACklSa04gsRp+aWIEu' +
  'oQiIgIYYQ0zKocYKdAlFQAQUEAEREAEFREAEREABERABEVBAJjXtP4AsT7JrTvKjp98t3xLwWiECCoiAnHyIOXJgaj3YWIEIKCD2' +
  'wFlufns9SNj7Pa/WI6CACMjJb+RH32xHTz/Kz+39nZaDjRXoEoqArL8H9hTdS2d44C3gH4NUz9c8XELtgQiIgAAAAADL+AG0uGDC' +
  'dF44nAAAAABJRU5ErkJggg==';

/* write the logo into the repo (root + www) so it is versioned like the icons */
const logoBytes = Buffer.from(LOGO_B64, 'base64');
for (const dir of OUT_DIRS) fs.writeFileSync(path.join(dir, 'logo.png'), logoBytes);
const SRC = path.join(root, 'logo.png');

/* default accent green: launcher/PWA icons always match the app's default look */
const ACCENT = [0x3d, 0x7a, 0x4f];

/* ---- decode PNG ---- */
function decodePng(file) {
  const buf = fs.readFileSync(file);
  let pos = 8, width = 0, height = 0, bitDepth = 0, colorType = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    pos += 12 + len;
  }
  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) throw new Error('vector.png must be 8-bit RGB/RGBA');
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const rowIn = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0;
      const b = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = (x >= bpp && y > 0) ? px[(y - 1) * stride + x - bpp] : 0;
      let v = rowIn[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) v += paeth(a, b, c);
      px[y * stride + x] = v & 255;
    }
  }
  return { width, height, bpp, px };
}

/* ---- encode PNG (RGBA) ---- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

/* ---- build icons ---- */
const img = decodePng(SRC);
const inkAt = (x, y) => {
  if (x < 0 || y < 0 || x >= img.width || y >= img.height) return false;
  const i = (y * img.width + x) * img.bpp;
  if (img.bpp === 4 && img.px[i + 3] < 128) return false;
  return !(img.px[i] > 240 && img.px[i + 1] > 240 && img.px[i + 2] > 240);
};
let minX = img.width, minY = img.height, maxX = 0, maxY = 0;
for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
  if (inkAt(x, y)) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
}
const bw = maxX - minX + 1, bh = maxY - minY + 1;
const BG = [0xf2, 0xee, 0xe4, 0xff]; // paper cream

for (const n of [180, 192, 512]) {
  const out = Buffer.alloc(n * n * 4);
  for (let i = 0; i < n * n; i++) { out[i * 4] = BG[0]; out[i * 4 + 1] = BG[1]; out[i * 4 + 2] = BG[2]; out[i * 4 + 3] = 255; }
  const target = Math.floor(n * 0.66);
  const scale = Math.min(target / bw, target / bh);
  const dw = Math.floor(bw * scale), dh = Math.floor(bh * scale);
  const dx = Math.floor((n - dw) / 2), dy = Math.floor((n - dh) / 2);
  for (let y = 0; y < dh; y++) {
    const sy = minY + Math.min(img.height - 1, Math.floor((y + 0.5) / scale));
    for (let x = 0; x < dw; x++) {
      const sx = minX + Math.min(img.width - 1, Math.floor((x + 0.5) / scale));
      const si = (sy * img.width + sx) * img.bpp;
      const di = ((dy + y) * n + (dx + x)) * 4;
      out[di] = ACCENT[0]; out[di + 1] = ACCENT[1]; out[di + 2] = ACCENT[2];
      out[di + 3] = img.bpp === 4 ? img.px[si + 3] : 255;
    }
  }
  for (const dir of OUT_DIRS) {
    const file = path.join(dir, `icon-${n}.png`);
    fs.writeFileSync(file, encodePng(n, n, out));
    console.log(`wrote ${path.relative(root, file)} (${n}x${n})`);
  }
}

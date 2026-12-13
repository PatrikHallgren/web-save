import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/icons');

function crc32(buffer) {
  let crc = ~0;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuffer = Buffer.from(type);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(size, pixels) {
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function blend(pixels, size, x, y, red, green, blue, alpha) {
  if (x < 0 || y < 0 || x >= size || y >= size || alpha <= 0) return;
  const index = (y * size + x) * 4;
  const src = Math.min(1, alpha);
  const dst = pixels[index + 3] / 255;
  const out = src + dst * (1 - src);
  pixels[index] = Math.round((red * src + pixels[index] * dst * (1 - src)) / out);
  pixels[index + 1] = Math.round((green * src + pixels[index + 1] * dst * (1 - src)) / out);
  pixels[index + 2] = Math.round((blue * src + pixels[index + 2] * dst * (1 - src)) / out);
  pixels[index + 3] = Math.round(out * 255);
}

function roundRectCoverage(x, y, left, top, right, bottom, radius) {
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  const halfWidth = (right - left) / 2;
  const halfHeight = (bottom - top) / 2;
  const dx = Math.abs(x - cx) - (halfWidth - radius);
  const dy = Math.abs(y - cy) - (halfHeight - radius);
  const distance = Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - radius;
  return Math.max(0, Math.min(1, 0.5 - distance));
}

function paint(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const pad = size * 0.06;
  const radius = size * 0.22;
  const paper = {
    left: size * 0.24,
    top: size * 0.16,
    right: size * 0.76,
    bottom: size * 0.84,
    radius: Math.max(1.5, size * 0.06),
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const coverage = roundRectCoverage(x + 0.5, y + 0.5, pad, pad, size - pad, size - pad, radius);
      if (coverage > 0) blend(pixels, size, x, y, 20, 58, 74, coverage * 255);
    }
  }
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const coverage = roundRectCoverage(px, py, paper.left, paper.top, paper.right, paper.bottom, paper.radius);
      if (coverage > 0) blend(pixels, size, x, y, 247, 244, 236, coverage * 255);
      const fold = size * 0.14;
      if (px > paper.right - fold && py < paper.top + fold && px < paper.right && py > paper.top) {
        const localX = px - (paper.right - fold);
        const localY = py - paper.top;
        if (localX + localY > fold) blend(pixels, size, x, y, 217, 208, 192, 255);
      }
    }
  }
  const lineLeft = size * 0.32;
  const lines = [
    [0.36, 0.34],
    [0.46, 0.28],
    [0.56, 0.22],
  ];
  for (const [yFactor, widthFactor] of lines) {
    const top = size * yFactor;
    const height = Math.max(1.4, size * 0.045);
    const right = lineLeft + size * widthFactor;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const coverage = roundRectCoverage(x + 0.5, y + 0.5, lineLeft, top, right, top + height, height / 2);
        if (coverage > 0) blend(pixels, size, x, y, 27, 58, 74, coverage * 220);
      }
    }
  }
  const markX = size * 0.7;
  const markY = size * 0.72;
  const markRadius = size < 32 ? size * 0.24 : size * 0.145;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const distance = Math.hypot(x + 0.5 - markX, y + 0.5 - markY) - markRadius;
      const coverage = Math.max(0, Math.min(1, 0.5 - distance));
      if (coverage > 0) blend(pixels, size, x, y, 31, 138, 112, coverage * 255);
    }
  }
  const stroke = Math.max(size < 32 ? 1.6 : 1.35, size * 0.045);
  const arm = markRadius * (size < 32 ? 0.62 : 0.5);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const horizontal = Math.abs(py - markY) <= stroke / 2 && Math.abs(px - markX) <= arm;
      const vertical = Math.abs(px - markX) <= stroke / 2 && Math.abs(py - markY) <= arm;
      if (horizontal || vertical) blend(pixels, size, x, y, 255, 255, 255, 255);
    }
  }
  return pixels;
}

mkdirSync(outDir, { recursive: true });
for (const size of [16, 48, 128]) {
  const file = resolve(outDir, `icon${size}.png`);
  writeFileSync(file, encodePng(size, paint(size)));
}

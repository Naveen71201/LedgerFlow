import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, pixelFn) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter none
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelFn(x, y, width, height);
      const idx = y * stride + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function drawLedgerIcon(size, maskable = false) {
  const pad = maskable ? 0.2 : 0.12;
  const inner = 1 - pad * 2;
  return encodePNG(size, size, (x, y, w, h) => {
    const nx = x / w;
    const ny = y / h;

    // Background slate #090D16
    let r = 9;
    let g = 13;
    let b = 22;
    const a = 255;

    // Inner subtle card #0F172A
    if (
      nx >= pad &&
      nx <= 1 - pad &&
      ny >= pad &&
      ny <= 1 - pad
    ) {
      r = 15;
      g = 23;
      b = 42;
    }

    // Normalize inside safe zone
    const lx = (nx - pad) / inner;
    const ly = (ny - pad) / inner;

    // Baseline at ly in [0.76, 0.80]
    if (lx >= 0.14 && lx <= 0.86 && ly >= 0.77 && ly <= 0.81) {
      return [51, 65, 85, 255];
    }

    // 4 crisp ascending ledger bars
    const bars = [
      { x0: 0.18, x1: 0.28, y0: 0.48, y1: 0.72, color: [20, 184, 166] },
      { x0: 0.35, x1: 0.45, y0: 0.34, y1: 0.72, color: [45, 212, 191] },
      { x0: 0.52, x1: 0.62, y0: 0.54, y1: 0.72, color: [20, 184, 166] },
      { x0: 0.69, x1: 0.79, y0: 0.22, y1: 0.72, color: [248, 250, 252] },
    ];

    for (const bar of bars) {
      if (lx >= bar.x0 && lx <= bar.x1 && ly >= bar.y0 && ly <= bar.y1) {
        return [bar.color[0], bar.color[1], bar.color[2], 255];
      }
    }

    return [r, g, b, a];
  });
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), drawLedgerIcon(192, false));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), drawLedgerIcon(512, false));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), drawLedgerIcon(512, true));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), drawLedgerIcon(180, false));
console.log('Generated PWA PNG icons in public/');

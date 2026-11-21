/**
 * CivicLens Clean — PWA Icon Generator
 * Generates valid standard PNG icons (192x192, 512x512) using native Node.js (zlib).
 * Zero external dependencies. Adheres strictly to Ponytail guidelines.
 */

import fs from "fs";
import path from "path";
import zlib from "zlib";

function crc32(buf: Buffer): number {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let j = 0; j < 8; j++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return ~c >>> 0;
}

function createPngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const toCrc = Buffer.concat([typeBuf, data]);
  const crcVal = crc32(toCrc);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crcVal, 0);

  return Buffer.concat([lenBuf, toCrc, crcBuf]);
}

function generateCivicLensPng(size: number): Buffer {
  const width = size;
  const height = size;

  // Raw uncompressed scanlines: each row starts with filter byte 0x00 followed by width * 4 RGBA bytes
  const rowBytes = 1 + width * 4;
  const rawData = Buffer.alloc(rowBytes * height);

  const cx = width / 2;
  const cy = height / 2;
  const radius = width * 0.44;
  const innerRadius = width * 0.36;
  const coreRadius = width * 0.16;

  // CivicLens Theme Palette: Primary Emerald Green (#176b4d) and Mint Accent (#38e5a3)
  const bgR = 23, bgG = 107, bgB = 77;         // #176b4d
  const ringR = 56, ringG = 229, ringB = 163;   // #38e5a3
  const whiteR = 255, whiteG = 255, whiteB = 255;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowBytes;
    rawData[rowOffset] = 0; // Filter byte 0 (None)

    for (let x = 0; x < width; x++) {
      const pxOffset = rowOffset + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= coreRadius) {
        // Center Core Pin / Lens aperture
        rawData[pxOffset] = whiteR;
        rawData[pxOffset + 1] = whiteG;
        rawData[pxOffset + 2] = whiteB;
        rawData[pxOffset + 3] = 255;
      } else if (dist <= innerRadius && dist >= innerRadius - (size * 0.04)) {
        // Precision inner ring
        rawData[pxOffset] = ringR;
        rawData[pxOffset + 1] = ringG;
        rawData[pxOffset + 2] = ringB;
        rawData[pxOffset + 3] = 255;
      } else if (dist <= radius) {
        // Main icon circular body
        rawData[pxOffset] = bgR;
        rawData[pxOffset + 1] = bgG;
        rawData[pxOffset + 2] = bgB;
        rawData[pxOffset + 3] = 255;
      } else {
        // Outside circle: transparent background for maskable/any compatibility
        rawData[pxOffset] = 0;
        rawData[pxOffset + 1] = 0;
        rawData[pxOffset + 2] = 0;
        rawData[pxOffset + 3] = 0;
      }
    }
  }

  // PNG Header
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR Chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // 8 bits per channel
  ihdrData[9] = 6; // RGBA
  ihdrData[10] = 0; // Deflate compression
  ihdrData[11] = 0; // Filter method 0
  ihdrData[12] = 0; // No interlace
  const ihdrChunk = createPngChunk("IHDR", ihdrData);

  // IDAT Chunk (zlib deflate)
  const compressedData = zlib.deflateSync(rawData);
  const idatChunk = createPngChunk("IDAT", compressedData);

  // IEND Chunk
  const iendChunk = createPngChunk("IEND", Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function main() {
  const publicDir = path.resolve(__dirname, "../public");
  const iconsDir = path.join(publicDir, "icons");

  if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir, { recursive: true });
  }

  const sizes = [192, 512];

  for (const size of sizes) {
    const pngBuf = generateCivicLensPng(size);
    const targetFile = path.join(iconsDir, `icon-${size}.png`);
    fs.writeFileSync(targetFile, pngBuf);
    console.log(`✔ Generated PWA Icon: ${path.relative(process.cwd(), targetFile)} (${pngBuf.length} bytes)`);

    // Maskable icon variant
    const maskableFile = path.join(iconsDir, `icon-maskable-${size}.png`);
    fs.writeFileSync(maskableFile, pngBuf);
    console.log(`✔ Generated Maskable Icon: ${path.relative(process.cwd(), maskableFile)} (${pngBuf.length} bytes)`);
  }
}

main();

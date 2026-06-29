import crypto from "node:crypto";
import fs from "node:fs/promises";
import { deflateSync, inflateSync } from "node:zlib";

export interface PngImage {
  width: number;
  height: number;
  data: Buffer;
}

interface ParsedPngHeader {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  interlaceMethod: number;
}

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const crcTable = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = (value & 1) === 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

function assertPngSignature(buffer: Buffer) {
  if (!buffer.subarray(0, 8).equals(pngSignature)) {
    throw new Error("Invalid PNG signature");
  }
}

function parsePngHeader(buffer: Buffer): ParsedPngHeader {
  assertPngSignature(buffer);

  const chunkLength = buffer.readUInt32BE(8);
  const chunkType = buffer.subarray(12, 16).toString("ascii");

  if (chunkType !== "IHDR" || chunkLength !== 13) {
    throw new Error("Invalid PNG header");
  }

  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    bitDepth: buffer[24],
    colorType: buffer[25],
    interlaceMethod: buffer[28]
  };
}

function chunk(type: string, data: Buffer) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function crc32(buffer: Buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) {
    value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  }
  return (value ^ 0xffffffff) >>> 0;
}

function bytesPerPixel(colorType: number) {
  if (colorType === 2) {
    return 3;
  }

  if (colorType === 6) {
    return 4;
  }

  throw new Error(`Unsupported PNG color type: ${colorType}`);
}

function unfilterScanlines(
  inflated: Buffer,
  width: number,
  height: number,
  pixelBytes: number
) {
  const stride = width * pixelBytes;
  const rowLength = stride + 1;

  if (inflated.length !== rowLength * height) {
    throw new Error("Unexpected PNG data length");
  }

  const raw = Buffer.alloc(stride * height);

  for (let row = 0; row < height; row += 1) {
    const filter = inflated[row * rowLength];
    const source = inflated.subarray(
      row * rowLength + 1,
      (row + 1) * rowLength
    );
    const target = raw.subarray(row * stride, (row + 1) * stride);
    const previous =
      row === 0
        ? Buffer.alloc(stride)
        : raw.subarray((row - 1) * stride, row * stride);

    for (let column = 0; column < stride; column += 1) {
      const left = column >= pixelBytes ? target[column - pixelBytes] : 0;
      const up = previous[column];
      const upLeft = column >= pixelBytes ? previous[column - pixelBytes] : 0;

      if (filter === 0) {
        target[column] = source[column];
      } else if (filter === 1) {
        target[column] = (source[column] + left) & 0xff;
      } else if (filter === 2) {
        target[column] = (source[column] + up) & 0xff;
      } else if (filter === 3) {
        target[column] = (source[column] + Math.floor((left + up) / 2)) & 0xff;
      } else if (filter === 4) {
        target[column] =
          (source[column] + paethPredictor(left, up, upLeft)) & 0xff;
      } else {
        throw new Error(`Unsupported PNG filter type: ${filter}`);
      }
    }
  }

  return raw;
}

function paethPredictor(left: number, up: number, upLeft: number) {
  const prediction = left + up - upLeft;
  const leftDistance = Math.abs(prediction - left);
  const upDistance = Math.abs(prediction - up);
  const upLeftDistance = Math.abs(prediction - upLeft);

  if (leftDistance <= upDistance && leftDistance <= upLeftDistance) {
    return left;
  }

  if (upDistance <= upLeftDistance) {
    return up;
  }

  return upLeft;
}

function collectIdat(buffer: Buffer) {
  const idatChunks: Buffer[] = [];
  let offset = 8;

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;

    if (type === "IDAT") {
      idatChunks.push(buffer.subarray(dataStart, dataEnd));
    }

    if (type === "IEND") {
      break;
    }

    offset = dataEnd + 4;
  }

  if (idatChunks.length === 0) {
    throw new Error("PNG is missing IDAT data");
  }

  return Buffer.concat(idatChunks);
}

function toRgba(raw: Buffer, width: number, height: number, colorType: number) {
  if (colorType === 6) {
    return raw;
  }

  const rgba = Buffer.alloc(width * height * 4);

  for (
    let source = 0, target = 0;
    source < raw.length;
    source += 3, target += 4
  ) {
    rgba[target] = raw[source];
    rgba[target + 1] = raw[source + 1];
    rgba[target + 2] = raw[source + 2];
    rgba[target + 3] = 255;
  }

  return rgba;
}

export async function sha256File(filePath: string) {
  const buffer = await fs.readFile(filePath);
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export async function inspectPng(filePath: string) {
  const buffer = await fs.readFile(filePath);
  const { width, height } = parsePngHeader(buffer);
  return { width, height };
}

export async function readPng(filePath: string): Promise<PngImage> {
  const buffer = await fs.readFile(filePath);
  const header = parsePngHeader(buffer);

  if (header.bitDepth !== 8) {
    throw new Error(`Unsupported PNG bit depth: ${header.bitDepth}`);
  }

  if (header.interlaceMethod !== 0) {
    throw new Error("Unsupported interlaced PNG");
  }

  const pixelBytes = bytesPerPixel(header.colorType);
  const inflated = inflateSync(collectIdat(buffer));
  const raw = unfilterScanlines(
    inflated,
    header.width,
    header.height,
    pixelBytes
  );

  return {
    width: header.width,
    height: header.height,
    data: toRgba(raw, header.width, header.height, header.colorType)
  };
}

export async function writePng(filePath: string, image: PngImage) {
  if (image.data.length !== image.width * image.height * 4) {
    throw new Error("PNG data length must be width * height * 4");
  }

  const rows: Buffer[] = [];
  for (let row = 0; row < image.height; row += 1) {
    const start = row * image.width * 4;
    const end = start + image.width * 4;
    rows.push(
      Buffer.concat([Buffer.from([0]), image.data.subarray(start, end)])
    );
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(image.width, 0);
  ihdr.writeUInt32BE(image.height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const output = Buffer.concat([
    pngSignature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0))
  ]);

  await fs.writeFile(filePath, output);
}

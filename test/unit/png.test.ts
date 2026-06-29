import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  inspectPng,
  readPng,
  sha256File,
  writePng
} from "../../src/core/png.js";
import { pngFixtures } from "../fixtures/png/index.js";

describe("png utilities", () => {
  it("hashes identical files to the same sha256", async () => {
    const baseHash = await sha256File(pngFixtures.identicalBase.path);
    const copyHash = await sha256File(pngFixtures.identicalCopy.path);
    const mismatchHash = await sha256File(pngFixtures.mismatchVariant.path);

    expect(baseHash).toBe(copyHash);
    expect(baseHash).not.toBe(mismatchHash);
  });

  it("inspects fixture dimensions from png headers", async () => {
    await expect(inspectPng(pngFixtures.identicalBase.path)).resolves.toEqual({
      width: 2,
      height: 2
    });

    await expect(inspectPng(pngFixtures.sizeLarge.path)).resolves.toEqual({
      width: 3,
      height: 2
    });
  });

  it("reads rgba pixel data from fixtures", async () => {
    const image = await readPng(pngFixtures.alphaBase.path);

    expect(image.width).toBe(2);
    expect(image.height).toBe(2);
    expect(image.data.length).toBe(16);
    expect(Array.from(image.data.subarray(4, 8))).toEqual([0, 0, 0, 0]);
  });

  it("writes png files that can be read back", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "mimicry-png-"));
    const targetPath = path.join(tempDir, "roundtrip.png");
    const source = await readPng(pngFixtures.mismatchBase.path);

    await writePng(targetPath, source);

    await expect(readPng(targetPath)).resolves.toEqual(source);
    await expect(inspectPng(targetPath)).resolves.toEqual({
      width: source.width,
      height: source.height
    });
  });
});
